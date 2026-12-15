import { useEffect, useRef, useState } from 'react';
import { getAchievementBadgeUrl, type AchievementDef } from '../data/achievements';
import { achievementStore } from '../achievements/achievementStore';

const SHOW_DURATION_MS = 3000;
const EXIT_DURATION_MS = 380;

const TIER_HEADER: Record<AchievementDef['tier'], string> = {
  standard: 'ACHIEVEMENT UNLOCKED',
  secret: 'SECRET ACHIEVEMENT UNLOCKED',
  hard: 'RARE ACHIEVEMENT UNLOCKED',
  legendary: 'LEGENDARY ACHIEVEMENT UNLOCKED',
};

/**
 * Top drop-down achievement banner.
 * Uses native `popover="manual"` so it floats cleanly in the browser Top Layer
 * ABOVE open `<dialog>` modals (games, terminal, bookshelf) as well as the 3D room,
 * dropping smoothly from the top, holding for 3 seconds with theme-specific pixel
 * sparkle/glow effects, and sliding cleanly back up.
 */
export function AchievementToast() {
  const [active, setActive] = useState<AchievementDef | null>(() => achievementStore.peekToast());
  const [phase, setPhase] = useState<'enter' | 'exit'>('enter');
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      setActive((cur) => cur ?? achievementStore.peekToast());
    };
    return achievementStore.subscribe(sync);
  }, []);

  useEffect(() => {
    const el = hostRef.current as (HTMLDivElement & {
      showPopover?: () => void;
      hidePopover?: () => void;
    }) | null;

    if (!active) {
      try {
        el?.hidePopover?.();
      } catch {
        // already hidden
      }
      return;
    }

    setPhase('enter');
    try {
      el?.showPopover?.();
    } catch {
      // Fallback to fixed z-index positioning if popover is unsupported
    }

    const exitTimer = window.setTimeout(() => {
      setPhase('exit');
    }, SHOW_DURATION_MS);

    const doneTimer = window.setTimeout(() => {
      achievementStore.shiftToast();
      const next = achievementStore.peekToast();
      setActive(next);
    }, SHOW_DURATION_MS + EXIT_DURATION_MS);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [active]);

  return (
    <div
      ref={hostRef}
      popover="manual"
      className="ach-toast-layer"
      role="status"
      aria-live="polite"
    >
      {active && (
        <div
          key={active.id}
          data-ach-toast={active.id}
          className={`ach-banner ach-banner--${active.theme} ach-banner--${active.tier} ${phase === 'exit' ? 'ach-banner--exit' : 'ach-banner--enter'}`}
        >
          {(active.tier === 'hard' || active.tier === 'secret' || active.tier === 'legendary') && (
            <div className="ach-banner__sparks" aria-hidden="true">
              <span className="ach-spark ach-spark--1" />
              <span className="ach-spark ach-spark--2" />
              <span className="ach-spark ach-spark--3" />
              <span className="ach-spark ach-spark--4" />
              <span className="ach-spark ach-spark--5" />
              <span className="ach-spark ach-spark--6" />
            </div>
          )}

          <div className="ach-banner__icon-frame">
            <img
              src={getAchievementBadgeUrl(active.badgeKey)}
              alt=""
              className="pixel-art ach-banner__icon"
              draggable={false}
            />
          </div>

          <div className="ach-banner__copy">
            <span className="ach-banner__kicker">{TIER_HEADER[active.tier]}</span>
            <strong className="ach-banner__title">{active.title}</strong>
            <span className="ach-banner__subtitle">{active.subtitle}</span>
          </div>
        </div>
      )}
    </div>
  );
}
