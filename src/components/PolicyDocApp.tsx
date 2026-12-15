import { useState } from 'react';
import { dbClearGames } from '../storage/pixelDb';

type PolicyTab = 'privacy' | 'terms' | 'cookies';

/**
 * Readable desktop document viewer (POLICIES.TXT) inside YATO-OS covering
 * Privacy Policy, Terms of Use, and Cookie / Local Storage Policy.
 */
export function PolicyDocApp() {
  const [tab, setTab] = useState<PolicyTab>('privacy');
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);

  const handleClearData = async () => {
    await dbClearGames();
    setClearedMsg('Cleared saved mini-game scores & stage progress from IndexedDB.');
    window.setTimeout(() => setClearedMsg(null), 3500);
  };

  return (
    <div className="pc-doc">
      <div className="pc-doc__tabs" role="tablist" aria-label="Policy documents">
        {(
          [
            ['privacy', 'Privacy Policy'],
            ['terms', 'Terms of Use'],
            ['cookies', 'Cookies & Storage'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`pc-doc__tab ${tab === id ? 'pc-doc__tab--active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <article className="pc-doc__body">
        {tab === 'privacy' && (
          <>
            <h2 className="pc-doc__heading">PRIVACY POLICY — PIXELWORLD</h2>
            <p className="pc-doc__meta">Last updated: December 2026 · Static GitHub Pages Portfolio</p>
            <p>
              PixelWorld is a personal interactive developer portfolio designed with privacy by
              default. This site does <strong>not</strong> run advertising trackers, behavioral
              analytics scripts, fingerprinting, or third-party ad pixels.
            </p>
            <h3>1. Information You Voluntarily Provide</h3>
            <p>
              If you request Dwight&apos;s CV via the email delivery form in the About modal, your
              email address is sent over HTTPS directly to a Cloudflare Worker (<code>cv-mailer</code>)
              solely to attach and dispatch <code>Dwight_CV.pdf</code> via Resend. Your email address
              is not sold, shared with marketers, or kept in a mailing list. A short-lived, one-way
              SHA-256 hash is held in KV for 10 minutes strictly to prevent duplicate spam bursts.
            </p>
            <h3>2. External Links &amp; Embedded Previews</h3>
            <p>
              Clicking external links (GitHub, LinkedIn, project demos, or the Portfolio Terminal)
              prompts a confirmation dialog before leaving PixelWorld. Once you open an external
              site or load the optional in-OS Browser view, that destination&apos;s own privacy
              policy applies.
            </p>
          </>
        )}

        {tab === 'terms' && (
          <>
            <h2 className="pc-doc__heading">TERMS OF USE — PIXELWORLD</h2>
            <p className="pc-doc__meta">Applies to https://yatoyataro.github.io/PixelWorld/</p>
            <p>
              Welcome to PixelWorld! By browsing or playing the built-in mini-games, you agree to
              these straightforward terms:
            </p>
            <ul>
              <li>
                <strong>Portfolio Content:</strong> Project write-ups, original code, custom pixel
                sprites, and interactive demos are shared for portfolio evaluation and personal
                enjoyment. Source code is licensed under the repository&apos;s MIT License unless
                noted otherwise.
              </li>
              <li>
                <strong>Third-Party Artwork:</strong> Book, manhwa, manga, and video-game cover
                thumbnails shown inside the personal Hobby Bookshelf belong to their respective
                publishers and copyright holders and are displayed purely for non-commercial
                personal commentary.
              </li>
              <li>
                <strong>Fair Use of CV Delivery:</strong> Automated abuse, scraping, or spam
                requests against the CV email delivery endpoint are rate-limited and prohibited.
              </li>
              <li>
                <strong>As-Is Availability:</strong> PixelWorld and its mini-games are provided
                &ldquo;as is&rdquo; without warranties of uninterrupted uptime.
              </li>
            </ul>
          </>
        )}

        {tab === 'cookies' && (
          <>
            <h2 className="pc-doc__heading">COOKIE &amp; LOCAL STORAGE POLICY</h2>
            <p className="pc-doc__meta">Zero tracking cookies · On-device IndexedDB saves only</p>
            <p>
              PixelWorld sets <strong>zero tracking or advertising cookies</strong>.
            </p>
            <h3>What Is Stored Locally on Your Device</h3>
            <ul>
              <li>
                <strong>IndexedDB (<code>pixelworld_db</code>):</strong> Strictly functional,
                on-device browser storage used to save your high scores in <em>Minchu Snake</em>,
                unlocked biomes &amp; scores in <em>Minchu Run</em>, unlocked stages in{' '}
                <em>Logic Gates Lab</em>, and whether you have dismissed the first-visit policy
                notice.
              </li>
              <li>
                <strong>Session-Only State:</strong> Placed wall stickers and your 4 random session
                stickers live strictly in memory and reset cleanly when you start a new session.
              </li>
            </ul>
            <p>
              This local storage never leaves your browser. You can wipe saved mini-game progress at
              any time below:
            </p>
            <div className="pc-doc__actions">
              <button type="button" className="pixel-btn pixel-btn--danger" onClick={handleClearData}>
                Clear Saved Game Progress
              </button>
              {clearedMsg && <span className="pc-doc__status">{clearedMsg}</span>}
            </div>
          </>
        )}
      </article>
    </div>
  );
}
