import { useState } from 'react';
import { PROFILE } from '../data/profile';

/**
 * The YATO-OS browser app: a chrome-less viewport onto the portfolio site.
 * No address bar — the only chrome is the view's own title bar (handled by
 * PcDesktop), which carries the external handoff (↗) through the global
 * external-link confirm dialog. The pixel loading overlay covers the frame
 * until its first load event; it never comes back afterwards, because the
 * app stays mounted across back-and-reopen (views toggle `hidden` only).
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
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}
