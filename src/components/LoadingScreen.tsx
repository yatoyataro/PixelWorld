import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PreloadHandle, PreloadSnapshot } from '../world/assetPreloader';

interface BootGlobals {
  startTime: number;
  skipRequested: boolean;
}

declare global {
  interface Window {
    __PIXEL_BOOT__?: BootGlobals;
  }
}

export interface LoadingScreenProps {
  preloader: PreloadHandle;
  /** Called right when the shutter exit starts so the 3D camera intro begins in sync. */
  onBeginIntro: (opts: { fast: boolean; reducedMotion: boolean }) => void;
  /** Called once the overlay exit transition finishes and can be unmounted. */
  onOverlayGone: () => void;
}

const MIN_LOADING_MS = 1500;
const CELEBRATE_BEAT_MS = 220;
const SHUTTER_EXIT_MS = 380;
const FAST_EXIT_MS = 260;
const REDUCED_EXIT_MS = 180;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

export function LoadingScreen({
  preloader,
  onBeginIntro,
  onOverlayGone,
}: LoadingScreenProps) {
  const [snap, setSnap] = useState<PreloadSnapshot>(() => preloader.getSnapshot());
  const [stage, setStage] = useState<'loading' | 'celebrating' | 'exiting' | 'gone'>('loading');
  const [skipRequested, setSkipRequested] = useState<boolean>(
    () => Boolean(window.__PIXEL_BOOT__?.skipRequested)
  );
  const [fastExit, setFastExit] = useState(false);
  const [dotCount, setDotCount] = useState(1);
  const [announcedPct, setAnnouncedPct] = useState(0);

  const reducedMotionRef = useRef(
    typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const startTimeRef = useRef<number>(
    window.__PIXEL_BOOT__?.startTime ?? performance.now()
  );
  const snapRef = useRef<PreloadSnapshot>(snap);
  snapRef.current = snap;
  const skipRef = useRef(skipRequested);
  skipRef.current = skipRequested;
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const yatoRef = useRef<HTMLDivElement>(null);
  const minchuRef = useRef<HTMLDivElement>(null);
  const pctTextRef = useRef<HTMLSpanElement>(null);

  const visualRef = useRef(0.04);
  const timersRef = useRef<number[]>([]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Remove the inline HTML #boot-splash seamlessly on first React layout commit (0-frame gap).
  useLayoutEffect(() => {
    const splash = document.getElementById('boot-splash');
    if (splash) splash.remove();
    const splashCss = document.getElementById('boot-splash-css');
    if (splashCss) splashCss.remove();
  }, []);

  // Subscribe to live preloader snapshots
  useEffect(() => {
    return preloader.subscribe((next) => {
      snapRef.current = next;
      setSnap(next);
    });
  }, [preloader]);

  // Stepped ellipsis loop for "Assets loading." -> ".." -> "..."
  useEffect(() => {
    if (stage !== 'loading' || reducedMotionRef.current) return;
    const id = window.setInterval(() => {
      setDotCount((d) => (d % 3) + 1);
    }, 320);
    return () => window.clearInterval(id);
  }, [stage]);

  const startExitSequence = useCallback(
    (isFast: boolean) => {
      if (stageRef.current === 'exiting' || stageRef.current === 'gone') return;
      stageRef.current = 'exiting';
      setFastExit(isFast);
      setStage('exiting');

      const reduced = reducedMotionRef.current;
      onBeginIntro({ fast: isFast, reducedMotion: reduced });

      const exitMs = reduced ? REDUCED_EXIT_MS : isFast ? FAST_EXIT_MS : SHUTTER_EXIT_MS;
      scheduleTimer(() => {
        stageRef.current = 'gone';
        setStage('gone');
        onOverlayGone();
      }, exitMs);
    },
    [onBeginIntro, onOverlayGone, scheduleTimer]
  );

  const triggerCompleteSequence = useCallback(() => {
    if (stageRef.current !== 'loading') return;
    const reduced = reducedMotionRef.current;
    if (reduced) {
      startExitSequence(false);
      return;
    }
    stageRef.current = 'celebrating';
    setStage('celebrating');
    scheduleTimer(() => {
      startExitSequence(false);
    }, CELEBRATE_BEAT_MS);
  }, [scheduleTimer, startExitSequence]);

  const handleSkip = useCallback(() => {
    if (stageRef.current !== 'loading') return;
    skipRef.current = true;
    setSkipRequested(true);
    if (snapRef.current.engineReady) {
      startExitSequence(true);
    }
  }, [startExitSequence]);

  // If user requested skip before Three.js engine module finished importing, exit the instant engineReady resolves.
  useEffect(() => {
    if (skipRequested && snap.engineReady && stageRef.current === 'loading') {
      startExitSequence(true);
    }
  }, [skipRequested, snap.engineReady, startExitSequence]);

  // Keyboard shortcut: Space / Escape skips cleanly without leaking into DialogueBox or PixelWorldEngine.
  useEffect(() => {
    if (stage !== 'loading') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [stage, handleSkip]);

  // Smooth 60fps progress easing & chase track placement (direct DOM transform updates, zero React churn).
  useEffect(() => {
    if (stage === 'gone') return;
    let rafId = 0;
    let lastTime = performance.now();
    let lastAnnouncedBucket = 0;

    const applyVisuals = (p: number, celebrating: boolean) => {
      const width = trackRef.current?.clientWidth || 440;
      const pct = Math.round(p * 100);
      if (fillRef.current) {
        fillRef.current.style.width = `${Math.max(4, p * 100).toFixed(2)}%`;
      }
      if (pctTextRef.current) {
        pctTextRef.current.textContent = `${pct}%`;
      }

      // Position Minchu ahead of the bar tip and Yato sprinting in pursuit behind her.
      const minchuCenter = clamp(p * width + 16, 78, width - 26);
      const yatoBaseCenter = clamp(p * width - 34, 28, width - 82);
      const yatoCenter = celebrating ? Math.min(minchuCenter - 36, yatoBaseCenter + 14) : yatoBaseCenter;

      if (minchuRef.current) {
        minchuRef.current.style.transform = `translate3d(${Math.round(minchuCenter - 32)}px, 0, 0)`;
      }
      if (yatoRef.current) {
        yatoRef.current.style.transform = `translate3d(${Math.round(yatoCenter - 32)}px, 0, 0)`;
      }

      const bucket = Math.floor(pct / 20) * 20;
      if (bucket > lastAnnouncedBucket) {
        lastAnnouncedBucket = bucket;
        setAnnouncedPct(bucket);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const elapsedMs = now - startTimeRef.current;
      const minGate = clamp(elapsedMs / MIN_LOADING_MS, 0, 1);
      const currentSnap = snapRef.current;

      if (stageRef.current === 'celebrating' || stageRef.current === 'exiting') {
        visualRef.current = 1;
        applyVisuals(1, true);
        return;
      }

      let target: number;
      if (currentSnap.allDone) {
        // Fast network / warm cache: glide smoothly to 100% across the 1.5s minimum window.
        target = easeOutQuad(minGate);
      } else {
        // Slow network: track real byte-weighted progress (smoothed), capped at 99% until done.
        const pacedReal = Math.min(currentSnap.weightedProgress, 0.99);
        target = Math.max(0.04, Math.min(pacedReal, easeOutQuad(Math.min(1, minGate + 0.15))));
      }

      visualRef.current += (target - visualRef.current) * (1 - Math.exp(-10 * dt));
      if (currentSnap.allDone && minGate >= 1) {
        visualRef.current = 1;
        applyVisuals(1, true);
        triggerCompleteSequence();
        return;
      }

      applyVisuals(visualRef.current, false);
      rafId = requestAnimationFrame(tick);
    };

    applyVisuals(visualRef.current, false);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, triggerCompleteSequence]);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  // After Skip on a slow connection, show a tiny non-blocking streaming pill until remaining assets land.
  if (stage === 'gone') {
    if (snap.allDone) return null;
    return (
      <div className="pw-stream-pill" role="status" aria-live="polite">
        <span className="pw-stream-pill__dot" aria-hidden="true" />
        <span>
          Streaming assets {snap.loadedCount}/{snap.totalCount}…
        </span>
      </div>
    );
  }

  const dots = reducedMotionRef.current ? '...' : '.'.repeat(dotCount);
  const isCelebrating = stage === 'celebrating';
  const isExiting = stage === 'exiting';
  const statusLine =
    skipRequested && !snap.engineReady
      ? 'Starting room...'
      : isCelebrating || (isExiting && !fastExit)
        ? "Entering Yato's Room!"
        : `Assets loading${dots}`;

  return (
    <div
      className={`pw-loading ${isExiting ? (fastExit || reducedMotionRef.current ? 'pw-loading--fade-out' : 'pw-loading--shutter-out') : ''}`}
      data-loading-stage={stage}
      role="status"
      aria-label="Loading PixelWorld"
    >
      <div className="pw-shutter pw-shutter--top" aria-hidden="true" />
      <div className="pw-shutter pw-shutter--bottom" aria-hidden="true" />

      <div className="pw-loading__card">
        <h1 className="pw-loading__title">PIXELWORLD</h1>
        <p className="pw-loading__sub">Yato's Room · Pampanga</p>

        <div className="pw-loading__stage" aria-hidden="true">
          <div
            ref={yatoRef}
            className={`pw-loading__sprite pw-loading__yato ${isCelebrating ? 'pw-loading__yato--hop' : ''}`}
          />
          <div
            ref={minchuRef}
            className={`pw-loading__sprite pw-loading__minchu ${isCelebrating ? 'pw-loading__minchu--happy' : ''}`}
          >
            {isCelebrating && <span className="pw-loading__heart">♥</span>}
          </div>
        </div>

        <div ref={trackRef} className="pw-loading__track">
          <div
            ref={fillRef}
            className={`pw-loading__fill ${isCelebrating || isExiting ? 'pw-loading__fill--done' : ''}`}
          />
        </div>

        <p className="pw-loading__status">{statusLine}</p>
        <p className="pw-loading__meta">
          {snap.loadedCount} / {snap.totalCount} assets loaded ·{' '}
          <span ref={pctTextRef}>4%</span>
        </p>

        <span className="sr-only" aria-live="polite">
          {announcedPct > 0 ? `Loading ${announcedPct} percent complete` : ''}
        </span>

        <button
          type="button"
          className="pw-loading__skip"
          onClick={handleSkip}
          disabled={skipRequested && !snap.engineReady}
        >
          {skipRequested && !snap.engineReady ? 'Starting room...' : 'Skip Loading →'}
        </button>
      </div>
    </div>
  );
}
