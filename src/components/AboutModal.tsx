import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { PROFILE } from '../data/profile';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

type CvStatus = 'idle' | 'sending' | 'success' | 'ratelimited' | 'error';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Public base URL of the cv-mailer Cloudflare Worker (see workers/cv-mailer/).
const CV_API_URL = import.meta.env.VITE_CV_API_URL;

export function AboutModal({ open, onClose }: AboutModalProps) {
  const { requestExternalNavigation } = useExternalLink();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<CvStatus>('idle');
  const [statusMsg, setStatusMsg] = useState('');
  // Honeypot: real visitors never see or fill this field; bots do.
  const websiteRef = useRef<HTMLInputElement>(null);

  const configured = Boolean(CV_API_URL);
  const sending = status === 'sending';

  useEffect(() => {
    if (!open && status !== 'idle') {
      setStatus('idle');
      setStatusMsg('');
    }
  }, [open, status]);

  const resetStatus = () => {
    if (status !== 'idle') {
      setStatus('idle');
      setStatusMsg('');
    }
  };

  const handleCvSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || !configured || !CV_API_URL) return;
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setStatus('error');
      setStatusMsg('ENTER A VALID EMAIL ADDRESS.');
      return;
    }
    setStatus('sending');
    setStatusMsg('SENDING…');
    try {
      const res = await fetch(CV_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, website: websiteRef.current?.value ?? '' }),
        signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(12_000) : undefined,
      });
      let serverError = '';
      if (!res.ok) {
        try {
          const data = (await res.json()) as { error?: unknown };
          if (typeof data?.error === 'string') serverError = data.error.toUpperCase();
        } catch {
          // ignore non-JSON error body
        }
      }
      if (res.status === 429) {
        setStatus('ratelimited');
        setStatusMsg(serverError || 'TOO MANY REQUESTS — TRY AGAIN IN ABOUT AN HOUR.');
        return;
      }
      if (!res.ok) {
        setStatus('error');
        setStatusMsg(serverError || 'SOMETHING WENT WRONG — PLEASE TRY AGAIN.');
        return;
      }
      setStatus('success');
      setStatusMsg('CV SENT! CHECK YOUR INBOX (AND SPAM FOLDER).');
      setEmail('');
    } catch {
      setStatus('error');
      setStatusMsg('REQUEST TIMED OUT OR FAILED — PLEASE TRY AGAIN.');
    }
  };

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="DEVELOPER ID CARD // ABOUT ME"
      subtitle={PROFILE.role}
      wide
    >
      <div className="id-card">
        <div className="id-card__hero">
          <div className="id-card__photo-frame">
            <img src={PROFILE.portraitUrl} alt={PROFILE.fullName} className="id-card__photo" />
            <span className="id-card__handle">@{PROFILE.handle}</span>
          </div>

          <div className="id-card__bio">
            <div className="id-card__name-row">
              <h2 className="id-card__name">{PROFILE.fullName}</h2>
              <span className="pixel-badge pixel-badge--gold">MAGNA CUM LAUDE</span>
            </div>
            <p className="id-card__location">📍 {PROFILE.location}</p>
            <p className="id-card__summary">{PROFILE.summary}</p>

            <div className="id-card__links">
              <button
                type="button"
                className="pixel-btn"
                onClick={() => requestExternalNavigation(PROFILE.githubUrl, 'GitHub Profile')}
              >
                GitHub ↗
              </button>
              <button
                type="button"
                className="pixel-btn"
                onClick={() => requestExternalNavigation(PROFILE.linkedinUrl, 'LinkedIn Profile')}
              >
                LinkedIn ↗
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn--accent"
                onClick={() =>
                  requestExternalNavigation(PROFILE.terminalUrl, 'Portfolio Terminal')
                }
              >
                Portfolio Terminal ↗
              </button>
            </div>
          </div>
        </div>

        <div className="id-card__grid">
          <section className="id-panel">
            <h3 className="id-panel__title">EDUCATION</h3>
            {PROFILE.education.map((ed) => (
              <div key={ed.school} className="id-entry">
                <strong>{ed.degree}</strong>
                <div className="id-entry__sub">
                  {ed.school} • {ed.period}
                </div>
                <div className="id-entry__accent">{ed.honors}</div>
              </div>
            ))}
          </section>

          <section className="id-panel">
            <h3 className="id-panel__title">WORK EXPERIENCE</h3>
            {PROFILE.experience.map((ex) => (
              <div key={ex.organization} className="id-entry">
                <strong>{ex.role}</strong>
                <div className="id-entry__sub">
                  {ex.organization} ({ex.location}) • {ex.period}
                </div>
                <ul className="id-list">
                  {ex.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </div>

        <section className="id-panel">
          <h3 className="id-panel__title">TECHNICAL SKILLS</h3>
          <div className="skills-grid">
            {PROFILE.skills.map((group) => (
              <div key={group.category} className="skill-group">
                <div className="skill-group__label">{group.category}</div>
                <div className="tag-grid">
                  {group.items.map((item) => (
                    <span key={item} className="pixel-tag">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="id-panel cv-request">
          <h3 className="id-panel__title">REQUEST CV // EMAIL DELIVERY</h3>
          <p className="cv-request__blurb">
            The CV isn&apos;t downloadable. Enter your email and it arrives as an attachment
            (Dwight_CV.pdf) — nothing is stored on this site.
          </p>
          {configured ? (
            <form className="cv-request__form" onSubmit={handleCvSubmit}>
              <label className="cv-request__label" htmlFor="cv-email">
                EMAIL
              </label>
              <input
                id="cv-email"
                type="email"
                className="cv-request__input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  resetStatus();
                }}
                disabled={sending}
                maxLength={254}
                autoComplete="email"
              />
              <button
                type="submit"
                className="pixel-btn pixel-btn--accent"
                disabled={sending || email.trim() === ''}
              >
                {sending ? 'SENDING…' : 'SEND CV ⏎'}
              </button>
              {/* Honeypot — hidden from humans, autofilled by bots. The Worker
                  silently accepts but never sends when this is non-empty. */}
              <input
                ref={websiteRef}
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="cv-request__honeypot"
              />
            </form>
          ) : (
            <p className="cv-request__note cv-request__note--idle">
              CV DELIVERY ISN&apos;T CONFIGURED — REACH OUT VIA LINKEDIN OR GITHUB ABOVE.
            </p>
          )}
          {statusMsg && (
            <p role="status" className={`cv-request__note cv-request__note--${status}`}>
              {statusMsg}
            </p>
          )}
        </section>
      </div>
    </PixelDialog>
  );
}
