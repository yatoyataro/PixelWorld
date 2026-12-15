import type { ModalType } from '../data/zones';
import type { DayPhaseLabel } from '../world/timeOfDay';

interface HudBarProps {
  activeModal: ModalType | null;
  onSelectNav: (modal: ModalType | null) => void;
  zoneName: string;
  timePhase: DayPhaseLabel;
  onCycleTime: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  achievementCount: number;
  onOpenAchievements: () => void;
}

const NAV_ITEMS: Array<{ label: string; modal: ModalType | null }> = [
  { label: 'Room', modal: null },
  { label: 'Terminal', modal: 'terminal' },
  { label: 'Projects', modal: 'projects' },
  { label: 'Hobbies', modal: 'hobbies' },
  { label: 'Certs', modal: 'certifications' },
  { label: 'About', modal: 'about' },
];

const PHASE_ICON: Record<DayPhaseLabel, string> = {
  Dawn: '🌅',
  Day: '☀️',
  Dusk: '🌆',
  Night: '🌙',
};

export function HudBar({
  activeModal,
  onSelectNav,
  zoneName,
  timePhase,
  onCycleTime,
  soundEnabled,
  onToggleSound,
  achievementCount,
  onOpenAchievements,
}: HudBarProps) {
  return (
    <header className="hud-bar" role="banner">
      <div className="hud-bar__brand">
        <span className="hud-bar__dot" aria-hidden="true" />
        <span className="hud-bar__title">PIXELWORLD</span>
        <span className="hud-bar__zone">{zoneName}</span>
        <div className="hud-bar__utils">
          <button
            type="button"
            className="hud-bar__util-btn"
            onClick={onCycleTime}
            title={`Time of day: ${timePhase} (auto-cycles smoothly; click to jump)`}
            aria-label={`Time of day ${timePhase}, click to switch`}
          >
            {PHASE_ICON[timePhase]} <span className="hud-bar__util-text">{timePhase}</span>
          </button>
          <button
            type="button"
            className="hud-bar__util-btn"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Mute 16-bit SFX' : 'Enable 16-bit SFX'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className={`hud-bar__trophy-btn ${activeModal === 'achievements' ? 'hud-bar__trophy-btn--active' : ''}`}
            data-hud="achievements"
            onClick={onOpenAchievements}
            title="Open Trophy Case"
            aria-label={`Trophy Case, ${achievementCount} badges acquired`}
          >
            🏆 <span>{achievementCount}</span>
          </button>
        </div>
      </div>

      <nav className="hud-bar__nav" aria-label="Quick jump sections">
        {NAV_ITEMS.map((item) => {
          const isActive = activeModal === item.modal;
          return (
            <button
              key={item.label}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              className={`hud-bar__btn ${isActive ? 'hud-bar__btn--active' : ''}`}
              onClick={() => onSelectNav(item.modal)}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
