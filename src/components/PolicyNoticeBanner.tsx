interface PolicyNoticeBannerProps {
  visible: boolean;
  onReadPolicies: () => void;
  onDismiss: () => void;
}

/**
 * Compact, non-distracting first-visit policy toast.
 * Dismisses cleanly to IndexedDB; full policies remain accessible anytime via
 * POLICIES.TXT on the YATO-OS computer desktop.
 */
export function PolicyNoticeBanner({
  visible,
  onReadPolicies,
  onDismiss,
}: PolicyNoticeBannerProps) {
  if (!visible) return null;

  return (
    <div className="policy-toast" role="region" aria-label="Privacy and storage notice">
      <div className="policy-toast__body">
        <span className="policy-toast__badge">📄 NOTICE</span>
        <p className="policy-toast__text">
          PixelWorld uses local browser storage (IndexedDB) only for mini-game saves — zero
          tracking cookies. View policies anytime on the PC desktop (<code>POLICIES.TXT</code>).
        </p>
      </div>
      <div className="policy-toast__actions">
        <button type="button" className="policy-toast__btn" onClick={onReadPolicies}>
          Read Policies
        </button>
        <button
          type="button"
          className="policy-toast__btn policy-toast__btn--ok"
          onClick={onDismiss}
        >
          Got it
        </button>
      </div>
    </div>
  );
}
