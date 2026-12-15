import { useEffect, useRef } from 'react';
import { loadMinchuSheetImage, type PortraitMood } from '../world/playerAtlas';

interface MinchuPortraitProps {
  mood?: PortraitMood;
  className?: string;
}

const CELL_W = 192;
const CELL_H = 224;

function cellForCatMood(mood: PortraitMood): { row: number; col: number } {
  switch (mood) {
    case 'sparkle':
    case 'smile':
      return { row: 0, col: 6 }; // happy closed-eye purring smile
    case 'wave':
      return { row: 5, col: 3 }; // cute raised-paw greeting
    case 'sleepy':
      return { row: 4, col: 2 }; // peaceful curled nap
    default:
      return { row: 0, col: 1 }; // bright amber eyes alert
  }
}

/**
 * Renders a crisp bust portrait of Minchu directly from the preloaded
 * minchu-sheet.png (replacing the OS paw emoji in DialogueBox).
 */
export function MinchuPortrait({ mood = 'sparkle', className = '' }: MinchuPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadMinchuSheetImage()
      .then((img) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const { row, col } = cellForCatMood(mood);
        // Crop tightly around Minchu's head/upper body inside the 192x224 Cairo cell
        const sx = col * CELL_W + 18;
        const sy = row * CELL_H + (row === 4 ? 70 : 28);
        const sw = 156;
        const sh = 156;

        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, 64, 64);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 64, 64);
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
      aria-label={`Minchu portrait (${mood})`}
      className={className}
    />
  );
}
