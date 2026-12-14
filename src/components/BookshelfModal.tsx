import { useEffect, useMemo, useRef, useState } from 'react';
import { PixelDialog } from './PixelDialog';
import { GAMES_PLAYED, MANHWA_COLLECTION } from '../data/hobbies';

interface BookshelfModalProps {
  open: boolean;
  onClose: () => void;
}

const pixelSpineCache = new Map<string, ImageData>();

/**
 * Renders a chunky, retro-quantized pixel-art version of a cover image onto a
 * tiny canvas (e.g. 14x30 px) scaled up with nearest-neighbor crispness.
 */
function PixelSpineArt({
  src,
  cols,
  rows,
}: {
  src: string;
  cols: number;
  rows: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const cacheKey = `${src}|${cols}x${rows}`;
    const cached = pixelSpineCache.get(cacheKey);
    if (cached) {
      ctx.putImageData(cached, 0, 0);
      setReady(true);
      return;
    }

    let cancelled = false;
    setReady(false);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (cancelled || !img.naturalWidth || !img.naturalHeight) return;
      // Cover-crop biased slightly upward so faces & main artwork sit cleanly on the spine.
      const targetAspect = cols / rows;
      const srcAspect = img.naturalWidth / img.naturalHeight;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (srcAspect > targetAspect) {
        sw = img.naturalHeight * targetAspect;
        sx = (img.naturalWidth - sw) * 0.5;
      } else {
        sh = img.naturalWidth / targetAspect;
        sy = (img.naturalHeight - sh) * 0.16;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.clearRect(0, 0, cols, rows);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);

      // Quantize + subtly boost saturation/contrast so it reads as authentic 16-bit pixel art.
      const imgData = ctx.getImageData(0, 0, cols, rows);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        // Saturation + contrast punch
        r = (lum + (r - lum) * 1.22 - 128) * 1.1 + 128;
        g = (lum + (g - lum) * 1.22 - 128) * 1.1 + 128;
        b = (lum + (b - lum) * 1.22 - 128) * 1.1 + 128;
        // 16-bit stepped palette quantization (step 24)
        d[i] = Math.max(0, Math.min(255, Math.round(r / 24) * 24));
        d[i + 1] = Math.max(0, Math.min(255, Math.round(g / 24) * 24));
        d[i + 2] = Math.max(0, Math.min(255, Math.round(b / 24) * 24));
        d[i + 3] = 255;
      }
      ctx.putImageData(imgData, 0, 0);
      pixelSpineCache.set(cacheKey, imgData);
      setReady(true);
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src, cols, rows]);

  return (
    <canvas
      ref={canvasRef}
      width={cols}
      height={rows}
      aria-hidden="true"
      className={`spine-pixel-art ${ready ? 'spine-pixel-art--ready' : ''}`}
    />
  );
}

// Deterministic subtle height variation (-6..+6 px) so book rows look like real volumes on a shelf.
const BOOK_HEIGHT_OFFSETS = [0, 5, -3, 4, -5, 2, -2, 6, -4, 1];

function getItemsPerRow(width: number): number {
  if (width >= 980) return 10;
  if (width >= 760) return 8;
  if (width >= 560) return 6;
  if (width >= 420) return 5;
  return 4;
}

export function BookshelfModal({ open, onClose }: BookshelfModalProps) {
  const [section, setSection] = useState<'manhwa' | 'games'>('manhwa');
  const [manhwaIdx, setManhwaIdx] = useState(0);
  const [gameIdx, setGameIdx] = useState(0);
  const [hoveredTitle, setHoveredTitle] = useState<string | null>(null);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [itemsPerRow, setItemsPerRow] = useState(() =>
    typeof window !== 'undefined' ? getItemsPerRow(window.innerWidth) : 10
  );

  const activeSpineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onResize = () => setItemsPerRow(getItemsPerRow(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const itemsLength = section === 'manhwa' ? MANHWA_COLLECTION.length : GAMES_PLAYED.length;
  const activeIdx = section === 'manhwa' ? manhwaIdx : gameIdx;
  const setActiveIdx = section === 'manhwa' ? setManhwaIdx : setGameIdx;

  // Auto-scroll active spine cleanly into view inside the vertical shelf
  useEffect(() => {
    if (!open) return;
    activeSpineRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeIdx, section, open]);

  // ArrowLeft/Right move prev/next; ArrowUp/Down jump across shelf rows!
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Do not intercept arrow keys while a stacked confirm dialog is open on top.
      if (document.querySelectorAll('dialog[open]').length > 1) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % itemsLength);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + itemsLength) % itemsLength);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(itemsLength - 1, i + itemsPerRow));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - itemsPerRow));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, itemsLength, itemsPerRow, setActiveIdx]);

  const rows = useMemo(() => {
    const list = section === 'manhwa' ? MANHWA_COLLECTION : GAMES_PLAYED;
    const result: Array<{ startIdx: number; items: typeof list }> = [];
    for (let i = 0; i < list.length; i += itemsPerRow) {
      result.push({ startIdx: i, items: list.slice(i, i + itemsPerRow) });
    }
    return result;
  }, [section, itemsPerRow]);

  const selectedManhwa = MANHWA_COLLECTION[manhwaIdx];
  const selectedGame = GAMES_PLAYED[gameIdx];

  const markCoverFailed = (key: string) => {
    setFailedCovers((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="HOBBY BOOKSHELF"
      subtitle={`↑/↓ jump rows · ←/→ browse · ${itemsPerRow} per shelf row`}
      wide
    >
      <div className="shelf-top-bar">
        <div className="shelf-tabs" role="tablist" aria-label="Hobby shelf section">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'manhwa'}
            className={`pixel-tab ${section === 'manhwa' ? 'pixel-tab--active' : ''}`}
            onClick={() => {
              setSection('manhwa');
              setHoveredTitle(null);
            }}
          >
            Manhwa &amp; Manga ({MANHWA_COLLECTION.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'games'}
            className={`pixel-tab ${section === 'games' ? 'pixel-tab--active' : ''}`}
            onClick={() => {
              setSection('games');
              setHoveredTitle(null);
            }}
          >
            Games Played ({GAMES_PLAYED.length})
          </button>
        </div>

        <div className="shelf-hover-readout" aria-live="polite">
          {hoveredTitle
            ? `Hovering: ${hoveredTitle}`
            : `Selected: ${section === 'manhwa' ? selectedManhwa.title : selectedGame.title}`}
        </div>
      </div>

      <div className="shelf-layout">
        {/* Multi-Row Vertical Wooden Bookshelf (zero horizontal scroll!) */}
        <div
          className="shelf-wall"
          role="listbox"
          aria-label={section === 'manhwa' ? 'Manhwa bookshelf' : 'Games bookshelf'}
          onMouseLeave={() => setHoveredTitle(null)}
        >
          {rows.map((row, rowIdx) => (
            <div key={`${section}-row-${rowIdx}`} className="shelf-row-unit">
              <div
                className="shelf-row-grid"
                style={{
                  gridTemplateColumns: `repeat(${itemsPerRow}, minmax(0, ${section === 'manhwa' ? 68 : 70}px))`,
                }}
              >
                {row.items.map((item, localIdx) => {
                  const globalIdx = row.startIdx + localIdx;
                  const pulled = globalIdx === activeIdx;
                  const isManhwa = section === 'manhwa';
                  const bg = isManhwa
                    ? (item as (typeof MANHWA_COLLECTION)[number]).spineColor
                    : (item as (typeof GAMES_PLAYED)[number]).caseColor;
                  const heightOffset = isManhwa
                    ? BOOK_HEIGHT_OFFSETS[globalIdx % BOOK_HEIGHT_OFFSETS.length]
                    : 0;
                  const volNum = String(globalIdx + 1).padStart(2, '0');

                  return (
                    <button
                      key={item.id}
                      ref={pulled ? activeSpineRef : null}
                      type="button"
                      role="option"
                      aria-selected={pulled}
                      className={`${isManhwa ? 'book-spine' : 'game-case'} ${
                        pulled ? (isManhwa ? 'book-spine--pulled' : 'game-case--pulled') : ''
                      }`}
                      style={{
                        backgroundColor: bg,
                        borderTopColor: item.accentColor,
                        height: isManhwa ? `${142 + heightOffset}px` : undefined,
                      }}
                      onClick={() => setActiveIdx(globalIdx)}
                      onMouseEnter={() => setHoveredTitle(item.title)}
                      onFocus={() => setHoveredTitle(item.title)}
                      onBlur={() => setHoveredTitle(null)}
                      title={item.title}
                    >
                      {isManhwa ? (
                        <span className="book-spine__pages" aria-hidden="true" />
                      ) : (
                        <span className="game-case__cap" aria-hidden="true" />
                      )}
                      <span className="spine-art-frame" aria-hidden="true">
                        <PixelSpineArt
                          src={item.coverUrl}
                          cols={isManhwa ? 14 : 16}
                          rows={isManhwa ? 30 : 28}
                        />
                        <span className="spine-art-shade" />
                      </span>
                      <span
                        className={isManhwa ? 'book-spine__band' : 'game-case__strip'}
                        style={{ backgroundColor: item.accentColor }}
                        aria-hidden="true"
                      />
                      <span className={isManhwa ? 'book-spine__label' : 'game-case__label'}>
                        {item.title}
                      </span>
                      <span
                        className={isManhwa ? 'book-spine__vol' : 'game-case__mark'}
                        style={{ borderColor: item.accentColor }}
                        aria-hidden="true"
                      >
                        {isManhwa
                          ? volNum
                          : ((item as (typeof GAMES_PLAYED)[number]).shelfBadge ?? 'PC')}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="shelf-plank" aria-hidden="true" />
            </div>
          ))}
        </div>

        {/* Pulled Item Inspection Card */}
        <div className="shelf-inspect">
          {section === 'manhwa' ? (
            <div className="shelf-card">
              <div className="shelf-card__cover-col">
                {!failedCovers[`m-${selectedManhwa.id}`] ? (
                  <img
                    key={selectedManhwa.id}
                    src={selectedManhwa.coverUrl}
                    alt={`${selectedManhwa.title} cover`}
                    className="shelf-card__cover"
                    onError={() => markCoverFailed(`m-${selectedManhwa.id}`)}
                  />
                ) : (
                  <div
                    className="shelf-card__cover-fallback"
                    style={{
                      backgroundColor: selectedManhwa.spineColor,
                      borderColor: selectedManhwa.accentColor,
                    }}
                  >
                    <span className="shelf-card__fallback-type">{selectedManhwa.type}</span>
                    <strong>{selectedManhwa.title}</strong>
                  </div>
                )}
              </div>
              <div className="shelf-card__info">
                <div className="shelf-card__meta-row">
                  <span className="pixel-badge">{selectedManhwa.type}</span>
                  <span className="pixel-badge pixel-badge--gold">{selectedManhwa.status}</span>
                  {selectedManhwa.chapters && (
                    <span className="pixel-badge pixel-badge--cyan">{selectedManhwa.chapters}</span>
                  )}
                </div>
                <h2 className="shelf-card__title">{selectedManhwa.title}</h2>
                {selectedManhwa.rating && (
                  <div className="shelf-card__rating">★ {selectedManhwa.rating}</div>
                )}
                <p className="shelf-card__note">{selectedManhwa.note}</p>
                <div className="tag-grid">
                  {selectedManhwa.tags.map((t) => (
                    <span key={t} className="pixel-tag">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="shelf-card__pager">
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() =>
                      setManhwaIdx(
                        (i) => (i - 1 + MANHWA_COLLECTION.length) % MANHWA_COLLECTION.length
                      )
                    }
                  >
                    ◀ Prev
                  </button>
                  <span>
                    {activeIdx + 1} / {itemsLength}
                  </span>
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => setManhwaIdx((i) => (i + 1) % MANHWA_COLLECTION.length)}
                  >
                    Next ▶
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="shelf-card">
              <div className="shelf-card__cover-col">
                {!failedCovers[`g-${selectedGame.id}`] ? (
                  <img
                    key={selectedGame.id}
                    src={selectedGame.coverUrl}
                    alt={`${selectedGame.title} cover art`}
                    className="shelf-card__cover"
                    onError={() => markCoverFailed(`g-${selectedGame.id}`)}
                  />
                ) : (
                  <div
                    className="shelf-card__game-box"
                    style={{
                      backgroundColor: selectedGame.caseColor,
                      borderColor: selectedGame.accentColor,
                    }}
                  >
                    <span
                      className="shelf-card__game-banner"
                      style={{ backgroundColor: selectedGame.accentColor }}
                    >
                      PC // STEAM
                    </span>
                    <strong className="shelf-card__game-box-title">{selectedGame.title}</strong>
                    <span className="shelf-card__game-box-genre">{selectedGame.genre}</span>
                  </div>
                )}
              </div>
              <div className="shelf-card__info">
                <div className="shelf-card__meta-row">
                  <span className="pixel-badge pixel-badge--cyan">{selectedGame.genre}</span>
                  {selectedGame.platform && (
                    <span className="pixel-badge">{selectedGame.platform}</span>
                  )}
                  {selectedGame.hoursPlayed && (
                    <span className="pixel-badge pixel-badge--gold">
                      ⏱ {selectedGame.hoursPlayed}
                    </span>
                  )}
                  {selectedGame.status && (
                    <span className="pixel-badge pixel-badge--gold">
                      ★ {selectedGame.status}
                    </span>
                  )}
                </div>
                <h2 className="shelf-card__title">{selectedGame.title}</h2>
                <p className="shelf-card__vibe">{selectedGame.vibe}</p>
                {(selectedGame.achievements || selectedGame.lastPlayed) && (
                  <div className="shelf-card__steam-stats">
                    {selectedGame.achievements && (() => {
                      const { unlocked, total } = selectedGame.achievements;
                      const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;
                      const perfect = total > 0 && unlocked >= total;
                      return (
                        <div className="steam-ach">
                          <div className="steam-ach__head">
                            <span>
                              🏆 Achievements: <strong>{unlocked} / {total}</strong> ({pct}%)
                            </span>
                            {perfect && <span className="steam-ach__perfect">★ PERFECT</span>}
                          </div>
                          <div className="steam-ach__track" aria-hidden="true">
                            <div
                              className={`steam-ach__fill ${perfect ? 'steam-ach__fill--perfect' : ''}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}
                    {selectedGame.lastPlayed && (
                      <div className="steam-last-played">
                        Last played on Steam: <span>{selectedGame.lastPlayed}</span>
                      </div>
                    )}
                  </div>
                )}
                <p className="shelf-card__note">{selectedGame.note}</p>
                <div className="tag-grid">
                  {selectedGame.tags.map((t) => (
                    <span key={t} className="pixel-tag">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="shelf-card__pager">
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() =>
                      setGameIdx((i) => (i - 1 + GAMES_PLAYED.length) % GAMES_PLAYED.length)
                    }
                  >
                    ◀ Prev
                  </button>
                  <span>
                    {activeIdx + 1} / {itemsLength}
                  </span>
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => setGameIdx((i) => (i + 1) % GAMES_PLAYED.length)}
                  >
                    Next ▶
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </PixelDialog>
  );
}
