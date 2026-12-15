import { useEffect, useRef, useState } from 'react';
import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { DRAWERS_PER_CABINET, PROJECTS, getCabinetLayout } from '../data/projects';

interface FilingCabinetModalProps {
  open: boolean;
  initialProjectId?: string | null;
  onClose: () => void;
}

type FolderTab = 'overview' | 'stack' | 'evidence' | 'links';
type LifecycleFilter = 'ALL' | 'ACTIVE' | 'ARCHIVED';

export function FilingCabinetModal({
  open,
  initialProjectId,
  onClose,
}: FilingCabinetModalProps) {
  const { requestExternalNavigation } = useExternalLink();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<FolderTab>('overview');
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleFilter>('ALL');
  const [highlightTech, setHighlightTech] = useState<string | null>(null);
  const [emptyToast, setEmptyToast] = useState<string | null>(null);
  const folderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !initialProjectId) return;
    const found = PROJECTS.findIndex((p) => p.id === initialProjectId);
    if (found >= 0) {
      setSelectedIdx(found);
      setActiveTab('overview');
    }
  }, [open, initialProjectId]);

  const { cabinetCount, emptySlots } = getCabinetLayout(PROJECTS.length);
  const activeCount = PROJECTS.filter((p) => p.lifecycle === 'ACTIVE').length;
  const archivedCount = PROJECTS.length - activeCount;
  const project = PROJECTS[selectedIdx] ?? PROJECTS[0];

  useEffect(() => {
    if (!emptyToast) return;
    const t = window.setTimeout(() => setEmptyToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [emptyToast]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Do not intercept arrow keys while a stacked confirm dialog is open or while navigating folder tabs.
      if (document.querySelectorAll('dialog[open]').length > 1) return;
      if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        e.target instanceof HTMLElement &&
        e.target.closest('.manila-tabs')
      ) {
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => (i + 1) % PROJECTS.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => (i - 1 + PROJECTS.length) % PROJECTS.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedIdx((i) => {
          const nextCab = (Math.floor(i / DRAWERS_PER_CABINET) + 1) % cabinetCount;
          const row = i % DRAWERS_PER_CABINET;
          const candidate = nextCab * DRAWERS_PER_CABINET + row;
          return Math.min(candidate, PROJECTS.length - 1);
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedIdx((i) => {
          const prevCab = (Math.floor(i / DRAWERS_PER_CABINET) - 1 + cabinetCount) % cabinetCount;
          const row = i % DRAWERS_PER_CABINET;
          const candidate = prevCab * DRAWERS_PER_CABINET + row;
          return Math.min(candidate, PROJECTS.length - 1);
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, cabinetCount]);

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="PROJECT FILING CABINETS"
      subtitle={`${PROJECTS.length} Projects (${activeCount} Active, ${archivedCount} Archived) • ${cabinetCount} Cabinets (${emptySlots} Empty) • ↑/↓/←/→ or Click`}
      wide
    >
      <div className="cabinet-filter-bar">
        {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((lf) => (
          <button
            key={lf}
            type="button"
            className={`shelf-pill ${lifecycleFilter === lf ? 'shelf-pill--active' : ''}`}
            onClick={() => {
              setLifecycleFilter(lf);
              setHighlightTech(null);
              if (lf !== 'ALL') {
                const firstIdx = PROJECTS.findIndex((p) => p.lifecycle === lf);
                if (firstIdx >= 0) setSelectedIdx(firstIdx);
              }
            }}
          >
            {lf === 'ALL'
              ? `ALL (${PROJECTS.length})`
              : lf === 'ACTIVE'
                ? `ACTIVE (${activeCount})`
                : `ARCHIVED (${archivedCount})`}
          </button>
        ))}
        {highlightTech && (
          <button
            type="button"
            className="shelf-pill shelf-pill--active"
            onClick={() => setHighlightTech(null)}
            title="Clear technology filter"
          >
            Stack: {highlightTech} ✕
          </button>
        )}
      </div>

      <div className="cabinet-layout cabinet-layout--multi">
        {/* Top/Left: Dynamic Side-by-Side 3-Drawer Steel Cabinet Bank */}
        <div className="cabinet-bank-wrap">
          <div className="cabinet-bank" role="listbox" aria-label="Dynamic project filing cabinets">
            {Array.from({ length: cabinetCount }, (_, cabIdx) => (
              <div key={cabIdx} className="cabinet-unit">
                <div className="cabinet-stack__top-trim">
                  CABINET 0{cabIdx + 1} // {DRAWERS_PER_CABINET} DRAWERS
                </div>
                {Array.from({ length: DRAWERS_PER_CABINET }, (_, rowIdx) => {
                  const slotIdx = cabIdx * DRAWERS_PER_CABINET + rowIdx;
                  const item = PROJECTS[slotIdx];

                  if (!item) {
                    return (
                      <button
                        key={`empty-${slotIdx}`}
                        type="button"
                        role="option"
                        aria-selected={false}
                        aria-disabled="true"
                        tabIndex={-1}
                        className="cabinet-drawer cabinet-drawer--empty"
                        aria-label={`Empty drawer slot ${slotIdx + 1}, reserved for future projects`}
                        title="Empty slot — reserved for future projects"
                        onClick={() =>
                          setEmptyToast(
                            `Cabinet 0${cabIdx + 1} · Drawer ${rowIdx + 1} is EMPTY — reserved for future projects!`
                          )
                        }
                      >
                        <div className="cabinet-drawer__plate cabinet-drawer__plate--empty">
                          <span className="cabinet-drawer__code">SLOT-{String(slotIdx + 1).padStart(2, '0')}</span>
                          <span className="cabinet-drawer__date">UNASSIGNED</span>
                        </div>
                        <div className="empty-tape" aria-hidden="true">
                          <span>EMPTY</span>
                        </div>
                        <div className="cabinet-drawer__handle cabinet-drawer__handle--muted" aria-hidden="true" />
                      </button>
                    );
                  }

                  const isOpen = slotIdx === selectedIdx;
                  const dimmed =
                    (lifecycleFilter !== 'ALL' && item.lifecycle !== lifecycleFilter) ||
                    (highlightTech !== null && !item.stack.includes(highlightTech));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isOpen}
                      tabIndex={isOpen ? 0 : -1}
                      className={`cabinet-drawer ${isOpen ? 'cabinet-drawer--open' : ''} ${
                        item.lifecycle === 'ARCHIVED' ? 'cabinet-drawer--archived' : ''
                      } ${dimmed ? 'cabinet-drawer--dimmed' : ''}`}
                      onClick={() => {
                        setSelectedIdx(slotIdx);
                        setEmptyToast(null);
                        if (window.innerWidth <= 720) {
                          const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                          folderRef.current?.scrollIntoView({
                            behavior: reduce ? 'auto' : 'smooth',
                            block: 'start',
                          });
                        }
                      }}
                    >
                      <div className="cabinet-drawer__plate">
                        <span
                          className="cabinet-drawer__stripe"
                          style={{ backgroundColor: item.accentColor }}
                        />
                        <span className="cabinet-drawer__code">{item.drawerCode}</span>
                        <span
                          className={`drawer-status ${
                            item.lifecycle === 'ARCHIVED'
                              ? 'drawer-status--archived'
                              : 'drawer-status--active'
                          }`}
                        >
                          {item.lifecycle}
                        </span>
                        {item.statusLabel && item.lifecycle === 'ACTIVE' && (
                          <span
                            className={`drawer-status drawer-status--${item.statusLabel.toLowerCase().replace('_', '-')}`}
                          >
                            {item.statusLabel.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                      <div className="cabinet-drawer__title">{item.title}</div>
                      <div className="cabinet-drawer__handle" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {emptyToast && (
            <div className="cabinet-empty-toast" role="status">
              🚧 {emptyToast}
            </div>
          )}
        </div>

        {/* Manila Folder Dossier for Selected Project */}
        <div className="manila-folder" ref={folderRef} key={project.id}>
          <div className="manila-tabs" role="tablist" aria-label="Project document tabs">
            {(
              [
                ['overview', 'Overview'],
                ['stack', 'Tech Stack'],
                ['evidence', 'Preview & Notes'],
                ['links', 'Links & Repo'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                className={`manila-tab ${activeTab === id ? 'manila-tab--active' : ''}`}
                onClick={() => setActiveTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <article className="manila-paper">
            <div className="manila-paper__stamp">
              <span>
                {project.drawerCode} • {project.role}
              </span>
              <span className="manila-stamp-badges">
                <span
                  className={`paper-lifecycle ${
                    project.lifecycle === 'ARCHIVED'
                      ? 'paper-lifecycle--archived'
                      : 'paper-lifecycle--active'
                  }`}
                >
                  {project.lifecycle}
                </span>
                {project.statusLabel && project.lifecycle === 'ACTIVE' && (
                  <span
                    className={`paper-lifecycle paper-lifecycle--${project.statusLabel.toLowerCase().replace('_', '-')}`}
                  >
                    {project.statusLabel.replace('_', ' ')}
                  </span>
                )}
                <span>{project.date}</span>
              </span>
            </div>
            <h2 className="manila-paper__title">{project.title}</h2>
            <p className="manila-paper__tagline">{project.tagline}</p>

            {activeTab === 'overview' && (
              <div className="manila-section">
                <p className="manila-body">{project.overview}</p>
                <h3 className="manila-subheading">Key Highlights</h3>
                <ul className="manila-list">
                  {project.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'stack' && (
              <div className="manila-section">
                <h3 className="manila-subheading">Project Category</h3>
                <p className="manila-body">{project.type}</p>
                <h3 className="manila-subheading">Technologies &amp; Tooling (click to highlight matching drawers)</h3>
                <div className="tag-grid">
                  {project.stack.map((tech) => (
                    <button
                      key={tech}
                      type="button"
                      className={`paper-tag paper-tag--clickable ${highlightTech === tech ? 'paper-tag--active' : ''}`}
                      onClick={() => setHighlightTech((cur) => (cur === tech ? null : tech))}
                    >
                      {tech}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'evidence' && (
              <div className="manila-section">
                {project.previewImage && (
                  <div className="manila-preview-wrap">
                    <img
                      src={project.previewImage}
                      alt={project.previewAlt ?? `${project.title} preview`}
                      className="manila-preview-img"
                    />
                  </div>
                )}
                <h3 className="manila-subheading">Engineering &amp; Architecture Notes</h3>
                <ul className="manila-list">
                  {project.architectureNotes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'links' && (
              <div className="manila-section">
                <h3 className="manila-subheading">Source Repository &amp; Live Deployments</h3>
                <p className="manila-body">
                  Inspect the full source code, documentation, or live deployment for{' '}
                  <strong>{project.title}</strong>.
                </p>
                <div className="manila-actions">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--accent"
                    onClick={() =>
                      requestExternalNavigation(project.repoUrl, `${project.title} — GitHub Repo`)
                    }
                  >
                    GitHub Repository ↗
                  </button>
                  {project.liveUrl && (
                    <button
                      type="button"
                      className="pixel-btn"
                      onClick={() =>
                        requestExternalNavigation(
                          project.liveUrl!,
                          `${project.title} — Live Deployment`
                        )
                      }
                    >
                      Live Deployment ↗
                    </button>
                  )}
                  {project.downloadUrl && (
                    <button
                      type="button"
                      className="pixel-btn"
                      onClick={() =>
                        requestExternalNavigation(
                          project.downloadUrl!,
                          `${project.title} — Release Download`
                        )
                      }
                    >
                      {project.downloadLabel ?? 'Download Release ↓'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </article>
        </div>
      </div>
    </PixelDialog>
  );
}
