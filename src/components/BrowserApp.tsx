import { useEffect, useState } from 'react';
import { PROFILE } from '../data/profile';
import { useExternalLink } from './ExternalLinkProvider';

const SLOW_LOAD_MS = 7000;

/**
 * The YATO-OS browser app: a chrome-less viewport onto the portfolio site.
 * The pixel loading overlay covers the frame until its first load event, and
 * surfaces a slow-load external-link fallback after 7s in case an extension
 * or network rule blocks the embedded iframe.
 */
export function BrowserApp() {
  const { requestExternalNavigation } = useExternalLink();
  const [loaded, setLoaded] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);

  useEffect(() => {
    if (loaded) return;
    const id = window.setTimeout(() => setSlowLoad(true), SLOW_LOAD_MS);
    return () => window.clearTimeout(id);
  }, [loaded]);

  return (
    <div className="pc-browser">
      {!loaded && (
        <div
          className="pc-browser__loading"
          data-pc="browser-loading"
          role="status"
          aria-live="polite"
        >
          <span className="pc-browser__loading-text">
            {slowLoad ? 'TAKING A WHILE TO LOAD…' : 'LOADING…'}
          </span>
          <span className="pc-browser__loading-track" aria-hidden="true">
            <span className="pc-browser__loading-bar" />
          </span>
          {slowLoad && (
            <button
              type="button"
              className="pixel-btn pixel-btn--accent pc-browser__fallback-btn"
              onClick={() =>
                requestExternalNavigation(PROFILE.browserHomeUrl, 'Portfolio Site (New Tab)')
              }
            >
              Open in New Tab ↗
            </button>
          )}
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
