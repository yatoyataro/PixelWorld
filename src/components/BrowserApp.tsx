import { useState } from 'react';
import { PROFILE } from '../data/profile';

/**
 * The YATO-OS browser app: a chrome-less viewport onto the portfolio site.
 * No address bar and no handoff out — the only control is the floating,
 * transparent close button PcDesktop positions above the frame. The pixel
 * loading overlay covers the frame until its first load event; it never
 * comes back afterwards, because the app stays mounted across
 * back-and-reopen (views toggle `hidden` only).
 */
export function BrowserApp() {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="pc-browser">
      {!loaded && (
        <div className="pc-browser__loading" data-pc="browser-loading" aria-hidden="true">
          <span className="pc-browser__loading-text">LOADING…</span>
          <span className="pc-browser__loading-track">
            <span className="pc-browser__loading-bar" />
          </span>
        </div>
      )}
      <iframe
        className="pc-browser__frame"
        data-pc-browser-frame=""
        src={PROFILE.browserHomeUrl}
        title="Portfolio site"
        sandbox="allow-scripts allow-same-origin allow-forms"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}
