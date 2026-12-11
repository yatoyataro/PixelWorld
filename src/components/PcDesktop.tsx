import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveClock } from '../hooks/useLiveClock';

export type PcView = 'desktop' | 'terminal';

interface PcDesktopProps {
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

/**
 * YATO-OS desktop shell living on the CRT screen. The desktop (app icons),
 * the terminal view and the taskbar are all mounted at once — views only
 * toggle the `hidden` attribute so terminal scrollback and focus state
 * survive every switch. The taskbar (power + clock) is a sibling of the
 * views, so it stays reachable from anywhere in the OS.
 */
export function PcDesktop({ onClose, renderTerminal }: PcDesktopProps) {
  const [view, setView] = useState<PcView>('desktop');
  const [scanlines, setScanlines] = useState(true);
  const clock = useLiveClock();
  const terminalViewRef = useRef<HTMLDivElement>(null);

  // Keyboard users land straight on the CLI input when the terminal view opens.
  useEffect(() => {
    if (view === 'terminal') {
      terminalViewRef.current?.querySelector<HTMLInputElement>('.crt-cli__input')?.focus();
    }
  }, [view]);

  return (
    <div className="crt-shell">
      <div className="crt-bezel">
        <div className={`crt-screen ${scanlines ? '' : 'crt-screen--clean'}`}>
          <div className="pc-view pc-view--desktop" data-pc="desktop" hidden={view !== 'desktop'}>
            <div className="pc-icons">
              <button type="button" className="pc-icon" data-pc-icon="terminal" onClick={() => setView('terminal')}>
                <TerminalGlyph />
                <span>Terminal</span>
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
                onClick={() => setView('desktop')}
                aria-label="Back to desktop"
              >
                ✕
              </button>
            </div>
            <div className="pc-view__body">{renderTerminal()}</div>
          </div>

          <div className="pc-taskbar">
            <button type="button" className="pc-power" data-pc="power" onClick={onClose} aria-label="Power off workstation">
              <PowerGlyph />
            </button>
            <span className="pc-clock" data-pc="clock">{clock}</span>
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
