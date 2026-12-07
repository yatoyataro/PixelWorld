import { useState } from 'react';
import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { CERTIFICATIONS, type CertificationItem } from '../data/certifications';

interface CertificationsModalProps {
  open: boolean;
  onClose: () => void;
}

export function CertificationsModal({ open, onClose }: CertificationsModalProps) {
  const { requestExternalNavigation } = useExternalLink();
  const [zoomed, setZoomed] = useState<CertificationItem | null>(null);

  return (
    <PixelDialog
      open={open}
      onClose={() => {
        setZoomed(null);
        onClose();
      }}
      title="CERTIFICATIONS GALLERY"
      subtitle="Click any framed certificate for full-resolution inspection"
      wide
    >
      {zoomed ? (
        <div className="cert-zoom">
          <div className="cert-zoom__bar">
            <div>
              <strong className="cert-zoom__title">{zoomed.title}</strong>
              <span className="cert-zoom__meta">
                {zoomed.issuer} • {zoomed.date}
              </span>
            </div>
            <div className="cert-zoom__actions">
              {zoomed.verifyUrl && (
                <button
                  type="button"
                  className="pixel-btn pixel-btn--accent"
                  onClick={() =>
                    requestExternalNavigation(zoomed.verifyUrl!, `${zoomed.title} — Verification`)
                  }
                >
                  Verify Online ↗
                </button>
              )}
              <button type="button" className="pixel-btn" onClick={() => setZoomed(null)}>
                ← Back to Gallery
              </button>
            </div>
          </div>
          <div className="cert-zoom__stage">
            <img src={zoomed.imageUrl} alt={zoomed.title} className="cert-zoom__img" />
          </div>
          {zoomed.credentialId && (
            <div className="cert-zoom__cred">Credential ID: {zoomed.credentialId}</div>
          )}
        </div>
      ) : (
        <div className="cert-grid">
          {CERTIFICATIONS.map((cert) => (
            <article key={cert.id} className="cert-card">
              <button
                type="button"
                className="cert-card__thumb-btn"
                onClick={() => setZoomed(cert)}
                aria-label={`Inspect ${cert.title} full resolution`}
              >
                <img src={cert.imageUrl} alt={cert.title} className="cert-card__thumb" />
                <span className="cert-card__zoom-hint">Click to Zoom 🔍</span>
              </button>
              <div className="cert-card__body">
                <div className="cert-card__date" style={{ color: cert.accentColor }}>
                  {cert.date}
                </div>
                <h2 className="cert-card__title">{cert.title}</h2>
                <div className="cert-card__issuer">{cert.issuer}</div>
                <p className="cert-card__summary">{cert.summary}</p>
                {cert.credentialId && <div className="cert-card__id">ID: {cert.credentialId}</div>}
                <div className="cert-card__footer">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--accent"
                    onClick={() => setZoomed(cert)}
                  >
                    Full Resolution
                  </button>
                  {cert.verifyUrl && (
                    <button
                      type="button"
                      className="pixel-btn"
                      onClick={() =>
                        requestExternalNavigation(cert.verifyUrl!, `${cert.title} — Verification`)
                      }
                    >
                      Verify ↗
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </PixelDialog>
  );
}
