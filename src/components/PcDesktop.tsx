import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveClock } from '../hooks/useLiveClock';
import { BrowserApp } from './BrowserApp';
import { PolicyDocApp } from './PolicyDocApp';
import { GamesFolderApp } from './games/GamesFolderApp';
import { achievementStore } from '../achievements/achievementStore';

export type PcView = 'desktop' | 'terminal' | 'browser' | 'games' | 'policies';
export const PC_APPS = ['Terminal', 'Browser', 'Games', 'POLICIES.TXT'] as const;

interface PcDesktopProps {
  /** Whether the host dialog is open. False mounts (the closing remount) stay dark. */
  active: boolean;
  initialView?: PcView;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onClose: () => void;
  onViewChange?: (view: PcView) => void;
  registerEscapeBack?: (fn: (() => boolean) | null) => void;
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

function GamesFolderGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h6l2 2h10v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6z" />
      <path d="M8 14h4M10 12v4" />
      <circle cx="15.5" cy="13.5" r="0.8" fill="currentColor" />
      <circle cx="17.5" cy="15.5" r="0.8" fill="currentColor" />
    </svg>
  );
}

function PolicyFileGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h9l4 4v14H6V3z" />
      <path d="M15 3v4h4" />
      <path d="M9 12h6M9 16h6M9 8h3" />
    </svg>
  );
}

/**
 * Clock leaf: the 1 s tick updates state HERE and only re-renders this node.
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
 * YATO-OS desktop shell living on the CRT screen.
 * Supports Terminal, Browser, Games folder (3 playable mini-games), and POLICIES.TXT
 * with a live taskbar app switcher and layered Esc (App -> Desktop -> Close).
 */
export function PcDesktop({
  active,
  initialView = 'desktop',
  isFullscreen = false,
  onToggleFullscreen,
  onClose,
  onViewChange,
  registerEscapeBack,
  renderTerminal,
}: PcDesktopProps) {
  const [view, setView] = useState<PcView>(initialView);
  const [browserLaunched, setBrowserLaunched] = useState(initialView === 'browser');
  const [gamesLaunched, setGamesLaunched] = useState(initialView === 'games');
  const [gameActive, setGameActive] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [landscapeHintDismissed, setLandscapeHintDismissed] = useState(false);
  const [extControlsHost, setExtControlsHost] = useState<HTMLDivElement | null>(null);
  const [scanlines, setScanlines] = useState(true);
  const [poweringDown, setPoweringDown] = useState(false);
  const [booted, setBooted] = useState(false);
  const screenLive = active && booted;

  const terminalIconRef = useRef<HTMLButtonElement>(null);
  const browserIconRef = useRef<HTMLButtonElement>(null);
  const gamesIconRef = useRef<HTMLButtonElement>(null);
  const policiesIconRef = useRef<HTMLButtonElement>(null);
  const focusReturnRef = useRef<Exclude<PcView, 'desktop'> | null>(null);
  const terminalViewRef = useRef<HTMLDivElement>(null);
  const browserViewRef = useRef<HTMLDivElement>(null);
  const offGuardRef = useRef<number | null>(null);
  const viewRef = useRef<PcView>(view);
  viewRef.current = view;

  useEffect(() => {
    if (active) setBooted(true);
    return () => {
      if (offGuardRef.current !== null) window.clearTimeout(offGuardRef.current);
    };
  }, [active]);

  // Advise portrait phone/tablet players that arcade games shine in landscape orientation
  useEffect(() => {
    const syncOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth <= 768;
      setIsPortraitMobile(portrait);
      if (!portrait) setLandscapeHintDismissed(false);
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  useEffect(() => {
    onViewChange?.(view);
    if (view === 'policies') {
      achievementStore.unlock('fine-print-reader');
    }
  }, [view, onViewChange]);

  // Layered Escape: if an app is open inside YATO-OS, Esc returns to Desktop first
  useEffect(() => {
    if (!registerEscapeBack) return;
    registerEscapeBack(() => {
      if (viewRef.current !== 'desktop') {
        focusReturnRef.current = viewRef.current;
        setView('desktop');
        return true;
      }
      return false;
    });
    return () => registerEscapeBack(null);
  }, [registerEscapeBack]);

  useEffect(() => {
    if (view === 'desktop' && focusReturnRef.current) {
      const origin = focusReturnRef.current;
      focusReturnRef.current = null;
      const map: Record<Exclude<PcView, 'desktop'>, HTMLButtonElement | null> = {
        terminal: terminalIconRef.current,
        browser: browserIconRef.current,
        games: gamesIconRef.current,
        policies: policiesIconRef.current,
      };
      map[origin]?.focus();
    }
  }, [view]);

  const handlePower = () => {
    if (poweringDown) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      onClose();
      return;
    }
    setPoweringDown(true);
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

  const openView = (next: PcView) => {
    if (next === 'browser') setBrowserLaunched(true);
    if (next === 'games') setGamesLaunched(true);
    setView(next);
  };

  useEffect(() => {
    if (view === 'terminal') {
      terminalViewRef.current?.querySelector<HTMLInputElement>('.crt-cli__input')?.focus();
    } else if (view === 'browser') {
      browserViewRef.current?.querySelector<HTMLIFrameElement>('[data-pc-browser-frame]')?.focus();
    }
  }, [view]);

  const showLandscapeAdvice =
    view === 'games' && gameActive && isPortraitMobile && !landscapeHintDismissed;

  return (
    <div
      className={`crt-shell ${view === 'games' && gameActive ? 'crt-shell--game-focus' : ''} ${isFullscreen ? 'crt-shell--fullscreen' : ''}`}
    >
      {showLandscapeAdvice && (
        <div className="crt-landscape-tip" role="status" data-pc="landscape-tip">
          <span className="crt-landscape-tip__text">
            ↻ Best played in <strong>Landscape</strong> — rotate your screen for a wider arcade view!
          </span>
          <div className="crt-landscape-tip__actions">
            {onToggleFullscreen && !isFullscreen && (
              <button
                type="button"
                className="crt-landscape-tip__btn"
                onClick={onToggleFullscreen}
              >
                ⛶ Fullscreen
              </button>
            )}
            <button
              type="button"
              className="crt-landscape-tip__close"
              onClick={() => setLandscapeHintDismissed(true)}
              aria-label="Dismiss landscape tip"
            >
              ✕
            </button>
          </div>
        </div>
      )}
      <div className="crt-bezel">
        <div
          className={`crt-screen ${scanlines ? '' : 'crt-screen--clean'} ${poweringDown ? 'crt-screen--off' : ''} ${screenLive ? '' : 'crt-screen--dark'}`}
          onAnimationEnd={handleScreenAnimationEnd}
        >
          {/* DESKTOP */}
          <div className="pc-view pc-view--desktop" data-pc="desktop" hidden={view !== 'desktop'}>
            <img
              className="pc-wallpaper"
              src="./assets/ui/desktop-wallpaper.png"
              alt=""
              aria-hidden="true"
              draggable={false}
            />
            <div className="pc-wallpaper-scrim" aria-hidden="true" />
            <div className="pc-icons">
              <button
                type="button"
                className="pc-icon"
                data-pc-icon="terminal"
                ref={terminalIconRef}
                onClick={() => openView('terminal')}
              >
                <TerminalGlyph />
                <span>Terminal</span>
              </button>
              <button
                type="button"
                className="pc-icon"
                data-pc-icon="browser"
                ref={browserIconRef}
                onClick={() => openView('browser')}
              >
                <GlobeGlyph />
                <span>Browser</span>
              </button>
              <button
                type="button"
                className="pc-icon"
                data-pc-icon="games"
                ref={gamesIconRef}
                onClick={() => openView('games')}
              >
                <GamesFolderGlyph />
                <span>Games</span>
              </button>
              <button
                type="button"
                className="pc-icon pc-icon--file"
                data-pc-icon="policies"
                ref={policiesIconRef}
                onClick={() => openView('policies')}
              >
                <PolicyFileGlyph />
                <span>POLICIES.TXT</span>
              </button>
            </div>
            <span className="pc-wordmark" aria-hidden="true">YATO-OS v3.1</span>
          </div>

          {/* TERMINAL APP */}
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

          {/* BROWSER APP */}
          <div className="pc-view pc-view--app" data-pc="browser-view" hidden={view !== 'browser'} ref={browserViewRef}>
            <div className="pc-view__body pc-view__body--frame">
              {browserLaunched && <BrowserApp />}
            </div>
            <button
              type="button"
              className="pc-browser__close"
              data-pc="back"
              onClick={() => {
                focusReturnRef.current = 'browser';
                setView('desktop');
              }}
              aria-label="Back to desktop"
            >
              ✕
            </button>
          </div>

          {/* GAMES FOLDER APP */}
          <div className="pc-view pc-view--app" data-pc="games-view" hidden={view !== 'games'}>
            {!gameActive && (
              <div className="pc-titlebar">
                <span className="pc-titlebar__label">GAMES FOLDER</span>
                <button
                  type="button"
                  className="pc-titlebar__close"
                  data-pc="back"
                  onClick={() => {
                    focusReturnRef.current = 'games';
                    setView('desktop');
                  }}
                  aria-label="Back to desktop"
                >
                  ✕
                </button>
              </div>
            )}
            <div className={`pc-view__body pc-view__body--scroll ${gameActive ? 'pc-view__body--game-focus' : ''}`}>
              {gamesLaunched && (
                <GamesFolderApp
                  controlsHost={extControlsHost}
                  onActiveGameChange={setGameActive}
                />
              )}
            </div>
          </div>

          {/* POLICIES.TXT DOCUMENT VIEWER */}
          <div className="pc-view pc-view--app" data-pc="policies-view" hidden={view !== 'policies'}>
            <div className="pc-titlebar">
              <span className="pc-titlebar__label">POLICIES.TXT — NOTEPAD</span>
              <button
                type="button"
                className="pc-titlebar__close"
                data-pc="back"
                onClick={() => {
                  focusReturnRef.current = 'policies';
                  setView('desktop');
                }}
                aria-label="Back to desktop"
              >
                ✕
              </button>
            </div>
            <div className="pc-view__body pc-view__body--scroll">
              <PolicyDocApp />
            </div>
          </div>

          {/* TASKBAR WITH APP SWITCHER */}
          <div className="pc-taskbar">
            <div className="pc-taskbar__left">
              <button type="button" className="pc-power" data-pc="power" onClick={handlePower} aria-label="Power off workstation">
                <PowerGlyph />
              </button>
              <div className="pc-taskbar__apps" role="navigation" aria-label="YATO-OS quick switcher">
                {(
                  [
                    ['desktop', 'Desktop'],
                    ['terminal', 'CLI'],
                    ['games', 'Games'],
                    ['policies', 'Policies'],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    className={`pc-taskbar__chip ${view === v ? 'pc-taskbar__chip--active' : ''}`}
                    onClick={() => openView(v)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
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

      {/* Dedicated external game controls host OUTSIDE the CRT computer screen */}
      <div
        className="crt-ext-controls"
        ref={setExtControlsHost}
        hidden={!(view === 'games' && gameActive)}
      />
    </div>
  );
}
