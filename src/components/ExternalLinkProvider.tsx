import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface PendingExternalLink {
  url: string;
  label?: string;
}

interface ExternalLinkContextValue {
  requestExternalNavigation: (url: string, label?: string) => void;
}

const ExternalLinkContext = createContext<ExternalLinkContextValue>({
  requestExternalNavigation: (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  },
});

export function useExternalLink() {
  return useContext(ExternalLinkContext);
}

/**
 * Global provider & native <dialog> top-layer confirmation popup
 * guarding every external handoff across PixelWorld (http/https links open in a
 * new tab).
 */
export function ExternalLinkProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingExternalLink | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const requestExternalNavigation = useCallback((url: string, label?: string) => {
    setPending({ url, label });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pending && !dialog.open) {
      dialog.showModal();
    } else if (!pending && dialog.open) {
      dialog.close();
    }
  }, [pending]);

  // Progressive fallback for light-dismiss outside click on browsers without closedby
  useEffect(() => {
    const dialog = dialogRef.current;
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
    if (dialogRef.current) dialogRef.current.returnValue = '';
    setPending(null);
  };

  const handleConfirm = () => {
    if (!pending) return;
    const { url } = pending;
    setPending(null);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <ExternalLinkContext.Provider value={{ requestExternalNavigation }}>
      {children}

      <dialog
        ref={dialogRef}
        className="pixel-dialog pixel-dialog--confirm"
        aria-labelledby={titleId}
        onClose={handleClose}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className="pixel-dialog__header">
          <div className="pixel-dialog__title-group">
            <h1 id={titleId} className="pixel-dialog__title ext-warn__title">
              ⚠ LEAVING PIXELWORLD
            </h1>
            {pending?.label && (
              <span className="pixel-dialog__subtitle">{pending.label}</span>
            )}
          </div>
        </div>
        <div className="pixel-dialog__body ext-warn__body">
          <p className="ext-warn__text">
            Leaving PixelWorld — This link will open{' '}
            <strong className="ext-warn__url">{pending?.url}</strong> in a new browser tab. Do
            you want to continue?
          </p>
          <div className="ext-warn__actions">
            <form method="dialog">
              <button type="submit" className="pixel-btn" autoFocus>
                Cancel
              </button>
            </form>
            <button
              type="button"
              className="pixel-btn pixel-btn--accent"
              onClick={handleConfirm}
            >
              Open New Tab ↗
            </button>
          </div>
        </div>
      </dialog>
    </ExternalLinkContext.Provider>
  );
}
