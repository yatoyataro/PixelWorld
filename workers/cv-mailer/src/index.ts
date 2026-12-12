/// <reference types="@cloudflare/workers-types" />

/**
 * cv-mailer — emails the plain CV PDF as an attachment on request.
 *
 * POST /            { email, website } → sends Dwight_CV.pdf via Resend
 * OPTIONS /         CORS preflight
 *
 * Secrets (never committed):
 *   RESEND_API_KEY      — `npx wrangler secret put RESEND_API_KEY` (or .dev.vars locally)
 *   NOTIFICATION_EMAIL  — optional, see wrangler.toml [vars]
 *
 * The CV PDF itself lives only in Workers KV under key "cv.pdf" (binding
 * CV_STORAGE) and in the owner's gitignored ./private/ folder.
 */

export interface Env {
  CV_STORAGE: KVNamespace;
  RESEND_API_KEY: string;
  NOTIFICATION_EMAIL?: string;
}

const ALLOWED_ORIGINS = new Set([
  'https://yatoyataro.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const SENDER = 'Dwight <cv@dwight-yato.cv>';
const ATTACHMENT_FILENAME = 'Dwight_CV.pdf';
const RATELIMIT_MAX = 3;
const RATELIMIT_TTL = 3600;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) },
  });
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

/** Base64 for arbitrary binary, built in explicit chunks so even large PDFs
 * never hit the call-stack limit of a spread String.fromCharCode(...bytes). */
function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, bytes.length);
    let chunk = '';
    for (let j = i; j < end; j++) {
      chunk += String.fromCharCode(bytes[j]);
    }
    parts.push(chunk);
  }
  return btoa(parts.join(''));
}

async function sendViaResend(env: Env, payload: unknown): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (res.ok) return true;
  // Keep the detail in logs only — never echo API internals to the client.
  const detail = await res.text().catch(() => '');
  console.error(`[cv-mailer] Resend ${res.status}: ${detail.slice(0, 500)}`);
  return false;
}

export default {
  async fetch(request, env): Promise<Response> {
    const origin = request.headers.get('Origin');

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed.' }, 405, origin);
    }

    // Browser clients must come from an allow-listed origin.
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return json({ error: 'Origin not allowed.' }, 403, origin);
    }

    let body: { email?: unknown; website?: unknown };
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid JSON body.' }, 400, origin);
    }

    // Honeypot: pretend success so bots move on, but send nothing.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return json({ ok: true }, 200, origin);
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      return json({ error: 'Please provide a valid email address.' }, 400, origin);
    }

    // Coarse per-IP rate limit in KV: 3 requests per rolling hour.
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const ratelimitKey = `ratelimit:${ip}`;
    const previous = parseInt((await env.CV_STORAGE.get(ratelimitKey)) ?? '0', 10);
    if (previous >= RATELIMIT_MAX) {
      return json({ error: 'Too many requests. Try again in about an hour.' }, 429, origin);
    }
    await env.CV_STORAGE.put(ratelimitKey, String(previous + 1), {
      expirationTtl: RATELIMIT_TTL,
    });

    const pdfBuffer = await env.CV_STORAGE.get('cv.pdf', { type: 'arrayBuffer' });
    if (!pdfBuffer) {
      console.error('[cv-mailer] KV key "cv.pdf" not found — upload it with npm run upload-cv');
      return json({ error: 'The CV is temporarily unavailable. Try again later.' }, 500, origin);
    }

    const sent = await sendViaResend(env, {
      from: SENDER,
      to: [email],
      subject: 'Dwight Jairo Pingul — CV (Dwight_CV.pdf)',
      html:
        '<p>Hi there,</p>' +
        '<p>Thanks for your interest! Attached is my CV as <strong>Dwight_CV.pdf</strong>.</p>' +
        '<p>If it doesn\'t show up within a few minutes, please check your spam folder.</p>' +
        '<p>Best regards,<br />Dwight</p>',
      text:
        'Hi there,\n\n' +
        'Thanks for your interest! Attached is my CV as Dwight_CV.pdf.\n' +
        "If it doesn't show up within a few minutes, please check your spam folder.\n\n" +
        'Best regards,\nDwight',
      attachments: [{ filename: ATTACHMENT_FILENAME, content: toBase64(pdfBuffer) }],
    });
    if (!sent) {
      return json({ error: 'Failed to send the CV. Try again later.' }, 500, origin);
    }

    // Optional owner notification — a failure here must not fail the request.
    const notify = env.NOTIFICATION_EMAIL?.trim();
    if (notify) {
      try {
        await sendViaResend(env, {
          from: SENDER,
          to: [notify],
          subject: `CV request from ${email}`,
          text: `A visitor requested the CV.\n\nRequester: ${email}\nTime (UTC): ${new Date().toISOString()}`,
        });
      } catch (err) {
        console.error('[cv-mailer] notification failed:', err);
      }
    }

    return json({ ok: true }, 200, origin);
  },
} satisfies ExportedHandler<Env>;
