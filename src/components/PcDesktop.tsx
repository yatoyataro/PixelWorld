import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveClock } from '../hooks/useLiveClock';
import { useExternalLink } from './ExternalLinkProvider';
import { PROFILE } from '../data/profile';
import { BrowserApp } from './BrowserApp';

export type PcView = 'desktop' | 'terminal' | 'browser';

interface PcDesktopProps {
  /** Whether the host dialog is open. False mounts (the closing remount) stay dark. */
  active: boolean;
  onClose: () => void;
  renderTerminal: () => ReactNode;
}

function TerminalGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="14" rx="1" />
      <path d="M6 9l3 3-3 3" />
      <path d="M11 15h7" />
      <path d="M9 21h6" />
    </svg>
  );
}

function PowerGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 3v8" />
      <path d="M6.3 6.5a8 8 0 1 0 11.4 0" />
    </svg>
  );
}

function GlobeGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="11" r="8" />
      <path d="M4 11h16" />
      <path d="M12 3c2.6 2.3 4 5 4 8s-1.4 5.7-4 8c-2.6-2.3-4-5-4-8s1.4-5.7 4-8z" />
      <path d="M9 21h6" />
    </svg>
  );
}

function ExternalGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 5h10v10" />
      <path d="M19 5L7 17" />
    </svg>
  );
}

/**
 * Clock leaf: the 1 s tick updates state HERE and only re-renders this node.
 * Owning the hook in PcDesktop re-rendered the whole shell every second
 * (review Y3) — the tick must not touch the desktop, views or taskbar.
 */
function PcClock() {
  const clock = useLiveClock();
  return (
    <span className="pc-clock" data-pc="clock">
      {clock}
    </span>
  );
}

/**
 * YATO-OS desktop shell living on the CRT screen. The desktop (app icons),
 * the terminal view and the taskbar are all mounted at once — views only
 * toggle the `hidden` attribute so terminal scrollback and focus state
 * survive every switch. The taskbar (power + clock) is a sibling of the
 * views, so it stays reachable from anywhere in the OS.
 */
export function PcDesktop({ active, onClose, renderTerminal }: PcDesktopProps) {
  const [view, setView] = useState<PcView>('desktop');
  const [scanlines, setScanlines] = useState(true);
  const [poweringDown, setPoweringDown] = useState(false);
  // Screen visibility is prop-derived, not effect-timed, so it can never race
  // the dialog close: after a power-off, the closing remount (active=false)
  // paints the dark CRT while the dialog is still open for one effect cycle —
  // a bright first frame there would flash between the CRT-off animation and
  // dialog.close(). A live mount (active=true) reveals right after its mount
  // effect, which reads as the monitor warming up.
  const [booted, setBooted] = useState(false);
  const screenLive = active && booted;
  const terminalIconRef = useRef<HTMLButtonElement>(null);
  const browserIconRef = useRef<HTMLButtonElement>(null);
  const focusReturnRef = useRef<'terminal' | 'browser' | null>(null);
  const terminalViewRef = useRef<HTMLDivElement>(null);
  const browserViewRef = useRef<HTMLDivElement>(null);
  const offGuardRef = useRef<number | null>(null);
  const { requestExternalNavigation } = useExternalLink();

  useEffect(() => {
    if (active) setBooted(true);
    return () => {
      if (offGuardRef.current !== null) window.clearTimeout(offGuardRef.current);
    };
  }, [active]);

  // Keyboard users get focus handed back to the app's icon when they close it
  // (review Y6) — otherwise it strands on the now-hidden back button. Which
  // app they came from decides the icon (Y6 extension, plan Task 5).
  useEffect(() => {
    if (view === 'desktop' && focusReturnRef.current) {
      const origin = focusReturnRef.current;
      focusReturnRef.current = null;
      (origin === 'browser' ? browserIconRef : terminalIconRef).current?.focus();
    }
  }, [view]);

  // Power off: play the CRT collapse, then unmount the dialog. Reduced-motion
  // users skip straight to the close (all PC animations render instantly there).
  const handlePower = () => {
    if (poweringDown) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      onClose();
      return;
    }
    setPoweringDown(true);
    // Guard: if animationend never fires (background tab, GPU hiccup) close anyway.
    offGuardRef.current = window.setTimeout(() => onClose(), 800);
  };

  const handleScreenAnimationEnd = (e: React.AnimationEvent<HTMLDivElement>) => {
    if (!poweringDown || e.animationName !== 'crt-off') return;
    if (offGuardRef.current !== null) {
      window.clearTimeout(offGuardRef.current);
      offGuardRef.current = null;
    }
    onClose();
  };

  // Keyboard users land straight on the CLI input when the terminal view opens,
  // and on the browser frame itself when the browser view opens (focusable
  // cross-origin frame → the embedded site scrolls from the keyboard).
  useEffect(() => {
    if (view === 'terminal') {
      terminalViewRef.current?.querySelector<HTMLInputElement>('.crt-cli__input')?.focus();
    } else if (view === 'browser') {
      browserViewRef.current?.querySelector<HTMLIFrameElement>('[data-pc-browser-frame]')?.focus();
    }
  }, [view]);

  return (
    <div className="crt-shell">
      <div className="crt-bezel">
        <div
          className={`crt-screen ${scanlines ? '' : 'crt-screen--clean'} ${poweringDown ? 'crt-screen--off' : ''} ${screenLive ? '' : 'crt-screen--dark'}`}
          onAnimationEnd={handleScreenAnimationEnd}
        >
          <div className="pc-view pc-view--desktop" data-pc="desktop" hidden={view !== 'desktop'}>
            <div className="pc-icons">
              <button
                type="button"
                className="pc-icon"
                data-pc-icon="terminal"
                ref={terminalIconRef}
                onClick={() => setView('terminal')}
              >
                <TerminalGlyph />
                <span>Terminal</span>
              </button>
              <button
                type="button"
                className="pc-icon"
                data-pc-icon="browser"
                ref={browserIconRef}
                onClick={() => setView('browser')}
              >
                <GlobeGlyph />
                <span>Browser</span>
              </button>
            </div>
            <span className="pc-wordmark" aria-hidden="true">YATO-OS v3.0</span>
          </div>

          <div className="pc-view pc-view--app" data-pc="terminal-view" hidden={view !== 'terminal'} ref={terminalViewRef}>
            <div className="pc-titlebar">
              <span className="pc-titlebar__label">TERMINAL</span>
              <button
                type="button"
                className="pc-titlebar__close"
                data-pc="back"
                onClick={() => {
                  focusReturnRef.current = 'terminal';
                  setView('desktop');
                }}
                aria-label="Back to desktop"
              >
                ✕
              </button>
            </div>
            <div className="pc-view__body">{renderTerminal()}</div>
          </div>

          <div className="pc-view pc-view--app" data-pc="browser-view" hidden={view !== 'browser'} ref={browserViewRef}>
            <div className="pc-titlebar">
              <button
                type="button"
                className="pc-titlebar__close"
                data-pc="back"
                onClick={() => {
                  focusReturnRef.current = 'browser';
                  setView('desktop');
                }}
                aria-label="Back to desktop"
              >
                ✕
              </button>
              <span className="pc-titlebar__label">BROWSER</span>
              <button
                type="button"
                className="pc-titlebar__ext"
                data-pc="browser-external"
                onClick={() => requestExternalNavigation(PROFILE.browserHomeUrl, 'Portfolio Site')}
                aria-label="Open the portfolio site in a new tab"
              >
                <ExternalGlyph />
              </button>
            </div>
            <div className="pc-view__body pc-view__body--frame">
              <BrowserApp />
            </div>
          </div>

          <div className="pc-taskbar">
            <button type="button" className="pc-power" data-pc="power" onClick={handlePower} aria-label="Power off workstation">
              <PowerGlyph />
            </button>
            <PcClock />
          </div>
        </div>

        <div className="crt-bezel__footer">
          <span className="crt-bezel__brand">YATO-OS</span>
          <div className="crt-bezel__right">
            <button
              type="button"
              className="crt-footer-link"
              onClick={() => setScanlines((s) => !s)}
              aria-pressed={scanlines}
            >
              CRT SCANLINES: {scanlines ? 'ON' : 'OFF'}
            </button>
            <span className="crt-bezel__led" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
