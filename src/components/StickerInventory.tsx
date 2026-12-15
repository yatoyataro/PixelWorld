import { getStickerDataUrl, type PixelStickerDef } from '../data/stickers';

interface StickerInventoryProps {
  stickers: PixelStickerDef[];
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
}

/**
 * Compact 4-slot consumable Sticker Inventory docked cleanly on the right edge.
 * Appears only when the player grabs their session's 4 random stickers from the left wall outlet,
 * and hides automatically once all 4 are placed on the left or right walls.
 */
export function StickerInventory({
  stickers,
  selectedIndex,
  onSelect,
}: StickerInventoryProps) {
  if (stickers.length === 0) return null;

  const activeSticker = selectedIndex !== null ? stickers[selectedIndex] : null;

  return (
    <aside className="sticker-inv" aria-label="Wall sticker inventory">
      <div className="sticker-inv__header">
        <span className="sticker-inv__title">STICKERS</span>
        <span className="sticker-inv__count">{stickers.length}/4</span>
      </div>

      <div className="sticker-inv__slots" role="listbox" aria-label="Choose a sticker to place on left or right wall">
        {stickers.map((st, idx) => {
          const isSelected = selectedIndex === idx;
          return (
            <button
              key={`${st.id}-${idx}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`sticker-inv__slot ${isSelected ? 'sticker-inv__slot--active' : ''}`}
              onClick={() => onSelect(isSelected ? null : idx)}
              title={`Select ${st.name} sticker`}
            >
              <img
                src={getStickerDataUrl(st)}
                alt={st.name}
                className="pixel-art sticker-inv__img"
                draggable={false}
              />
            </button>
          );
        })}
      </div>

      <div className="sticker-inv__hint">
        {activeSticker
          ? `Click left or right wall to stick ${activeSticker.name}!`
          : 'Pick a sticker, then click left/right wall'}
      </div>
    </aside>
  );
}
