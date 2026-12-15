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
const MAX_BODY_BYTES = 4096;
const RATELIMIT_MAX = 3;
const RATELIMIT_TTL = 3600;
const EMAIL_COOLDOWN_TTL = 600;
const RESEND_TIMEOUT_MS = 10_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function json(
  body: unknown,
  status: number,
  origin: string | null,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin),
      ...extraHeaders,
    },
  });
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

/** Hashes recipient emails before writing KV cooldown keys so raw addresses are never persisted. */
async function hashEmailKey(email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 12; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `rl:email:${hex}`;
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
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });
    if (res.ok) return true;
    // Keep the detail in logs only — never echo API internals to the client.
    const detail = await res.text().catch(() => '');
    console.error(`[cv-mailer] Resend ${res.status}: ${detail.slice(0, 500)}`);
    return false;
  } catch (err) {
    console.error('[cv-mailer] Resend request failed:', err);
    return false;
  }
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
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

    // Reject oversized bodies before reading/parsing JSON.
    const declaredLen = Number(request.headers.get('Content-Length') || 0);
    if (declaredLen > MAX_BODY_BYTES) {
      return json({ error: 'Request payload too large.' }, 413, origin);
    }

    let rawText: string;
    try {
      rawText = await request.text();
    } catch {
      return json({ error: 'Unable to read request body.' }, 400, origin);
    }
    if (rawText.length > MAX_BODY_BYTES) {
      return json({ error: 'Request payload too large.' }, 413, origin);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return json({ error: 'Invalid JSON body.' }, 400, origin);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ error: 'Invalid JSON body.' }, 400, origin);
    }
    const body = parsed as { email?: unknown; website?: unknown };

    // Honeypot: pretend success so bots move on, but send nothing.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      return json({ ok: true }, 200, origin);
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) {
      return json({ error: 'Please provide a valid email address.' }, 400, origin);
    }

    if (!env.RESEND_API_KEY?.trim()) {
      console.error('[cv-mailer] RESEND_API_KEY secret is not configured.');
      return json({ error: 'CV delivery is temporarily unavailable.' }, 503, origin);
    }

    // Coarse per-IP hourly limit + per-recipient 10-minute cooldown in KV.
    // shortcut: KV get/put is eventually consistent across PoPs (~60s); upgrade to a Durable Object or Cloudflare Rate Limiting rule if abuse scales.
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const ratelimitKey = `ratelimit:${ip}`;
    const emailCooldownKey = await hashEmailKey(email);

    const [prevRaw, emailRecent] = await Promise.all([
      env.CV_STORAGE.get(ratelimitKey),
      env.CV_STORAGE.get(emailCooldownKey),
    ]);
    const previous = Number.parseInt(prevRaw ?? '0', 10) || 0;
    if (previous >= RATELIMIT_MAX) {
      return json(
        { error: 'Too many requests. Try again in about an hour.' },
        429,
        origin,
        { 'Retry-After': String(RATELIMIT_TTL) }
      );
    }
    if (emailRecent !== null) {
      return json(
        { error: 'A CV was just sent to that address. Please wait 10 minutes before requesting again.' },
        429,
        origin,
        { 'Retry-After': String(EMAIL_COOLDOWN_TTL) }
      );
    }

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
        "<p>If it doesn't show up within a few minutes, please check your spam folder.</p>" +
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

    // Record rate limits & send optional owner notification in background via waitUntil
    // so visitors get a snappy response and upstream 500s never burn KV writes or quota.
    const bgWork: Array<Promise<unknown>> = [
      env.CV_STORAGE.put(ratelimitKey, String(previous + 1), {
        expirationTtl: RATELIMIT_TTL,
      }),
      env.CV_STORAGE.put(emailCooldownKey, '1', {
        expirationTtl: EMAIL_COOLDOWN_TTL,
      }),
    ];

    const notify = env.NOTIFICATION_EMAIL?.trim();
    if (notify) {
      bgWork.push(
        sendViaResend(env, {
          from: SENDER,
          to: [notify],
          subject: `CV request from ${email}`,
          text: `A visitor requested the CV.\n\nRequester: ${email}\nTime (UTC): ${new Date().toISOString()}`,
        }).catch((err) => {
          console.error('[cv-mailer] notification failed:', err);
        })
      );
    }
    ctx.waitUntil(Promise.allSettled(bgWork));

    return json({ ok: true }, 200, origin);
  },
} satisfies ExportedHandler<Env>;
