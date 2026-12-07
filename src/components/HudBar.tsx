import type { ModalType } from '../data/zones';

interface HudBarProps {
  activeModal: ModalType | null;
  onSelectNav: (modal: ModalType | null) => void;
  zoneName: string;
}

const NAV_ITEMS: Array<{ label: string; modal: ModalType | null }> = [
  { label: 'Room', modal: null },
  { label: 'Terminal', modal: 'terminal' },
  { label: 'Projects', modal: 'projects' },
  { label: 'Hobbies', modal: 'hobbies' },
  { label: 'Certs', modal: 'certifications' },
  { label: 'About', modal: 'about' },
];

export function HudBar({ activeModal, onSelectNav, zoneName }: HudBarProps) {
  return (
    <header className="hud-bar" aria-label="Portfolio Quick Navigation">
      <div className="hud-bar__brand">
        <span className="hud-bar__dot" aria-hidden="true" />
        <span className="hud-bar__title">PIXELWORLD</span>
        <span className="hud-bar__zone">{zoneName}</span>
      </div>

      <nav className="hud-bar__nav" aria-label="Quick jump sections">
        {NAV_ITEMS.map((item) => {
          const isActive = activeModal === item.modal;
          return (
            <button
              key={item.label}
              type="button"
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
