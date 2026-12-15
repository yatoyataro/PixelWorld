import { useEffect, useRef } from 'react';
import {
  PORTRAIT_MOOD_SPEC,
  loadPlayerAtlas,
  loadPlayerSheetImage,
  type PortraitMood,
} from '../world/playerAtlas';

interface PlayerPortraitProps {
  mood?: PortraitMood;
  className?: string;
}

/**
 * Renders dialogue-only bust/resting portraits (0-indexed rows 6 & 7) directly
 * from the untouched full-resolution player-sheet.png using exact bounding boxes
 * from player-atlas.json.
 */
export function PlayerPortrait({ mood = 'neutral', className = '' }: PlayerPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadPlayerAtlas(), loadPlayerSheetImage()])
      .then(([atlas, img]) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const spec = PORTRAIT_MOOD_SPEC[mood] ?? PORTRAIT_MOOD_SPEC.neutral;
        const rowArr = atlas.rows[spec.row];
        if (!rowArr || rowArr.length === 0) return;
        const col = Math.min(spec.col, rowArr.length - 1);
        const fr = rowArr[col];

        const size = Math.max(fr.w, fr.h);
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, size, size);
        const dx = Math.floor((size - fr.w) / 2);
        const dy = size - fr.h;
        ctx.drawImage(img, fr.x, fr.y, fr.w, fr.h, dx, dy, fr.w, fr.h);
      })
      .catch(() => {
        // Silent fallback while loading
      });
    return () => {
      cancelled = true;
    };
  }, [mood]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`Yato portrait (${mood})`}
      className={`pixel-art ${className}`}
    />
  );
}
