import { useEffect, useMemo, useState } from 'react';
import { PixelDialog } from './PixelDialog';
import {
  ACHIEVEMENTS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  getAchievementBadgeUrl,
  type AchievementDef,
} from '../data/achievements';
import { achievementStore } from '../achievements/achievementStore';
import { playClickSfx } from '../audio/pixelAudio';

interface AchievementsModalProps {
  open: boolean;
  onClose: () => void;
}

const TIER_LABEL: Record<AchievementDef['tier'], string> = {
  standard: 'BADGE',
  secret: 'SECRET',
  hard: 'RARE',
  legendary: 'LEGENDARY',
};

function formatDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Unlocked';
  }
}

/**
 * Organized Trophy Case displaying ONLY acquired achievement badges.
 * Never reveals total counts or unfound secrets. Each category displays a clean
 * grid of unique pixel badges; clicking a badge opens its full story plaque below.
 */
export function AchievementsModal({ open, onClose }: AchievementsModalProps) {
  const [unlockedMap, setUnlockedMap] = useState<Record<string, number>>(() => ({
    ...achievementStore.getUnlockedMap(),
  }));
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setUnlockedMap({ ...achievementStore.getUnlockedMap() });
    sync();
    return achievementStore.subscribe(sync);
  }, []);

  const acquired = useMemo(
    () => ACHIEVEMENTS.filter((a) => Boolean(unlockedMap[a.id])),
    [unlockedMap]
  );

  const grouped = useMemo(() => {
    return CATEGORY_ORDER.map((cat) => ({
      cat,
      label: CATEGORY_LABELS[cat],
      items: acquired.filter((a) => a.category === cat),
    })).filter((g) => g.items.length > 0);
  }, [acquired]);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    return acquired.find((a) => a.id === selectedId) ?? null;
  }, [acquired, selectedId]);

  useEffect(() => {
    if (!open) setSelectedId(null);
  }, [open]);

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="TROPHY CASE"
      subtitle={
        acquired.length > 0
          ? `${acquired.length} Badge${acquired.length === 1 ? '' : 's'} Acquired · Click any badge to inspect`
          : 'Explore the room, YATO-OS, and mini-games to earn badges'
      }
      wide
    >
      {acquired.length === 0 ? (
        <div className="ach-empty">
          <div className="ach-empty__crest" aria-hidden="true">
            🏆
          </div>
          <h2 className="ach-empty__title">NO BADGES CLAIMED YET</h2>
          <p className="ach-empty__text">
            Every corner of Yato&apos;s room, YATO-OS CLI, and the 3 built-in mini-games hides
            collectible achievements. Poke around, experiment, and see what drops from the top!
          </p>
        </div>
      ) : (
        <div className="ach-vault">
          <div className="ach-vault__shelf">
            {grouped.map((group) => (
              <section key={group.cat} className="ach-group">
                <h2 className="ach-group__heading">{group.label}</h2>
                <div className="ach-badge-grid" role="listbox" aria-label={group.label}>
                  {group.items.map((ach) => {
                    const isSelected = selected?.id === ach.id;
                    return (
                      <button
                        key={ach.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-ach-badge={ach.id}
                        className={`ach-badge-tile ach-badge-tile--${ach.theme} ach-badge-tile--${ach.tier} ${isSelected ? 'ach-badge-tile--selected' : ''}`}
                        onClick={() => {
                          playClickSfx();
                          setSelectedId(isSelected ? null : ach.id);
                        }}
                        aria-label={ach.title}
                        title={ach.title}
                      >
                        <img
                          src={getAchievementBadgeUrl(ach.badgeKey)}
                          alt={ach.title}
                          className="pixel-art ach-badge-tile__img"
                          draggable={false}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <div className="ach-inspector" aria-live="polite">
            {selected ? (
              <div className={`ach-plaque ach-plaque--${selected.theme}`}>
                <div className="ach-plaque__icon-wrap">
                  <img
                    src={getAchievementBadgeUrl(selected.badgeKey)}
                    alt={selected.title}
                    className="pixel-art ach-plaque__icon"
                    draggable={false}
                  />
                </div>
                <div className="ach-plaque__content">
                  <div className="ach-plaque__meta">
                    <span className={`ach-tier-pill ach-tier-pill--${selected.tier}`}>
                      {TIER_LABEL[selected.tier]}
                    </span>
                    <span className="ach-plaque__cat">{CATEGORY_LABELS[selected.category]}</span>
                    {unlockedMap[selected.id] && (
                      <span className="ach-plaque__date">
                        Unlocked {formatDate(unlockedMap[selected.id])}
                      </span>
                    )}
                  </div>
                  <h3 className="ach-plaque__title">{selected.title}</h3>
                  <p className="ach-plaque__subtitle">{selected.subtitle}</p>
                  <p className="ach-plaque__desc">{selected.description}</p>
                </div>
              </div>
            ) : (
              <div className="ach-inspector__placeholder">
                Click any badge above to inspect its title, story, and how you earned it.
              </div>
            )}
          </div>
        </div>
      )}
    </PixelDialog>
  );
}
