import { useEffect, useId, useRef, type ReactNode } from 'react';

interface PixelDialogProps {
  open: boolean;
  title: string;
  subtitle?: string;
  wide?: boolean;
  fullscreen?: boolean;
  onClose: () => void;
  /** Optional Escape-key interceptor. Return true to consume Esc without closing the dialog. */
  onEscapeIntercept?: () => boolean;
  headerExtra?: ReactNode;
  children: ReactNode;
}

/**
 * Accessible native <dialog> modal following Modern Web Guidance:
 * uses showModal(), closedby="any" with Safari pointer fallback,
 * native Esc dismissal, focus containment, and scroll isolation.
 */
export function PixelDialog({
  open,
  title,
  subtitle,
  wide = false,
  fullscreen = false,
  onClose,
  onEscapeIntercept,
  headerExtra,
  children,
}: PixelDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const closingFromPropRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      closingFromPropRef.current = false;
      dialog.showModal();
    } else if (!open && dialog.open) {
      // Programmatic close driven by `open={false}` (e.g., switching directly from
      // Terminal to Filing Cabinet) must not fire onClose back into the parent.
      closingFromPropRef.current = true;
      dialog.close();
    }
  }, [open]);

  // Progressive enhancement fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      if (e.button === 0) pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (e.button === 0 && pressedOutside && outside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleClose = () => {
    const dialog = ref.current;
    if (dialog) dialog.returnValue = '';
    if (closingFromPropRef.current) {
      closingFromPropRef.current = false;
      return;
    }
    onClose();
  };

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (onEscapeIntercept && onEscapeIntercept()) {
      e.preventDefault();
    }
  };

  return (
    <dialog
      ref={ref}
      className={`pixel-dialog ${wide ? 'pixel-dialog--wide' : ''} ${fullscreen ? 'pixel-dialog--fullscreen' : ''}`}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClose={handleClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="pixel-dialog__header">
        <div className="pixel-dialog__title-group">
          <h1 id={titleId} className="pixel-dialog__title">
            {title}
          </h1>
          {subtitle && <span className="pixel-dialog__subtitle">{subtitle}</span>}
        </div>
        <div className="pixel-dialog__header-actions">
          {headerExtra}
          <form method="dialog">
            <button
              type="submit"
              className="pixel-btn pixel-btn--danger"
              aria-label={`Close ${title}`}
            >
              [ESC] ✕
            </button>
          </form>
        </div>
      </div>
      <div className="pixel-dialog__body">{open ? children : null}</div>
    </dialog>
  );
}
