import { useEffect, useRef, useState, type PointerEvent } from 'react';

interface TouchControlsProps {
  visible: boolean;
  nearbyHint: string | null;
  onStickChange: (x: number, y: number) => void;
  onInteract: () => void;
}

const MAX_RADIUS = 32;

/**
 * Lightweight virtual analog thumbstick + compact [E] interact button.
 * Renders strictly on coarse-pointer (touch/mobile) devices and stays unmounted on desktop.
 */
export function TouchControls({
  visible,
  nearbyHint,
  onStickChange,
  onInteract,
}: TouchControlsProps) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);

  useEffect(() => {
    const mqCoarse = window.matchMedia('(pointer: coarse)');
    const mqNoHover = window.matchMedia('(hover: none)');
    const update = () =>
      setIsTouchDevice(mqCoarse.matches || (mqNoHover.matches && navigator.maxTouchPoints > 0));
    update();
    mqCoarse.addEventListener('change', update);
    mqNoHover.addEventListener('change', update);
    return () => {
      mqCoarse.removeEventListener('change', update);
      mqNoHover.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      activePointerId.current = null;
      setKnob({ x: 0, y: 0 });
      onStickChange(0, 0);
    }
  }, [visible, onStickChange]);

  if (!isTouchDevice || !visible) return null;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxRadius = Math.max(22, Math.min(MAX_RADIUS, rect.width * 0.34));
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnob({ x: kx, y: ky });
    onStickChange(kx / maxRadius, ky / maxRadius);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onStickChange(0, 0);
  };

  return (
    <div className="touch-controls" aria-label="Touch movement controls">
      <div
        ref={baseRef}
        className="touch-stick"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="application"
        aria-label="Virtual movement stick"
      >
        <div
          className="touch-stick__knob"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      <button
        type="button"
        className={`touch-interact-btn ${nearbyHint ? 'touch-interact-btn--ready' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          onInteract();
        }}
        disabled={!nearbyHint}
        aria-label={nearbyHint ?? 'No nearby interactable'}
      >
        <span className="touch-interact-btn__key">E</span>
        {nearbyHint && <span className="touch-interact-btn__label">{nearbyHint}</span>}
      </button>
    </div>
  );
}
