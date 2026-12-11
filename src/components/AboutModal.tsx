import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { PROFILE } from '../data/profile';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  const { requestExternalNavigation } = useExternalLink();

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="DEVELOPER ID CARD // ABOUT ME"
      subtitle={PROFILE.role}
      wide
      headerExtra={
        /* Deliberate gate exception (audit M5): the CV is a same-origin bundled
         * asset downloaded via the `download` attribute — no navigation or
         * external handoff occurs, so "leaving PixelWorld" doesn't apply.
         * The PDF is AES-256 password-locked; the key travels by direct
         * message, so the public file is unreadable to scrapers. */
        <a
          href={PROFILE.cvUrl}
          download={PROFILE.cvUrl.split('/').pop()}
          className="pixel-btn pixel-btn--accent"
          title="Password-protected PDF — message me on LinkedIn for the key"
        >
          CV (PDF) 🔒 ↓
        </a>
      }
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
      </div>
    </PixelDialog>
  );
}
