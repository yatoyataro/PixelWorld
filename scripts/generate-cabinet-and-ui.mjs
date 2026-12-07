import path from 'node:path';
import { PixelCanvas } from './pixel-canvas.mjs';

const outDir = path.join(process.cwd(), 'public', 'assets', 'sprites');
const OUT = '#181322';
const OUT_WARM = '#2d2138';

/**
 * Generates crisp 20x42 pixel steel 3-drawer filing cabinet variants:
 * emptyCount = 0 -> all 3 drawers filled with colored index tabs
 * emptyCount = 1 -> bottom drawer sealed with red EMPTY pixel tape
 * emptyCount = 2 -> bottom 2 drawers sealed with red EMPTY pixel tape
 *
 * Strictly does NOT touch characters/ or minchu/ sprites.
 */
function makeFilingCabinetVariant(emptyCount, fileName) {
  const c = new PixelCanvas(20, 42);
  // Cool slate-steel cabinet housing
  c.shadedRect(2, 4, 16, 36, ['#677894', '#52617a', '#3f4b63', '#313a4f']);
  // Top metallic bevel
  c.fillRect(2, 3, 16, 2, '#899cb8');
  c.fillRect(3, 3, 14, 1, '#a9bcd6');
  // Small manila folder resting on top of full cabinets
  if (emptyCount === 0) {
    c.fillRect(4, 1, 8, 2, '#e3be74');
  }

  const tabColors = ['#5ce1e6', '#7cf29c', '#f5c84c'];
  const filledCount = 3 - emptyCount;

  for (let i = 0; i < 3; i++) {
    const dy = 7 + i * 11;
    const isEmpty = i >= filledCount;

    c.fillRect(4, dy, 12, 9, isEmpty ? '#475369' : '#5a6b87');
    c.fillRect(4, dy, 12, 1, isEmpty ? '#63718a' : '#7d90ad');
    c.fillRect(4, dy + 8, 12, 1, '#262e40');

    if (isEmpty) {
      // Prominent crimson-red EMPTY tape strip sealed across the drawer face!
      c.fillRect(3, dy + 2, 14, 5, '#c91e2e');
      c.fillRect(3, dy + 3, 14, 3, '#eb3446');
      c.fillRect(3, dy + 2, 14, 1, '#ff707d');
      // Crisp white pixel lettering bars mimicking "EMPTY"
      c.fillRect(5, dy + 4, 2, 1, '#fff5f5');
      c.fillRect(8, dy + 4, 2, 1, '#fff5f5');
      c.fillRect(11, dy + 4, 2, 1, '#fff5f5');
      c.fillRect(14, dy + 4, 1, 1, '#fff5f5');
    } else {
      // Brass label plate + colored index strip + chrome handle
      c.fillRect(6, dy + 1, 8, 3, '#d9b566');
      c.fillRect(7, dy + 2, 6, 1, tabColors[i]);
      c.fillRect(7, dy + 5, 6, 2, '#242b3b');
      c.fillRect(8, dy + 5, 4, 1, '#d1dce8');
    }
  }

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(outDir, 'props', fileName));
}

// Compact crisp 15x14 [E] keycap badge
function makeCompactInteractBadge() {
  const b = new PixelCanvas(15, 14);
  b.fillRect(2, 1, 11, 10, '#07224d');
  b.strokeRect(2, 1, 11, 10, '#5ce1e6');
  const letterE = [
    'www',
    'w..',
    'ww.',
    'w..',
    'www',
  ];
  b.drawPattern(6, 3, letterE, { w: '#ffffff' });
  b.fillRect(6, 11, 3, 1, '#5ce1e6');
  b.set(7, 12, '#5ce1e6');
  b.applyOutline(OUT, '#1a2a47');
  b.save(path.join(outDir, 'ui/interact-badge.png'));
}

// Crisp grounded pixel oval contact shadow (24x8)
function makeGroundedShadow() {
  const s = new PixelCanvas(24, 8);
  s.fillEllipse(12, 4, 10, 3.2, '#140f214a');
  s.fillEllipse(12, 4, 7, 2.2, '#140f2185');
  s.save(path.join(outDir, 'ui/shadow-ellipse.png'));
}

makeFilingCabinetVariant(0, 'filing-cabinet.png');
makeFilingCabinetVariant(1, 'filing-cabinet-empty1.png');
makeFilingCabinetVariant(2, 'filing-cabinet-empty2.png');
makeCompactInteractBadge();
makeGroundedShadow();

console.log('[generate-cabinet-and-ui] Updated cabinet variants & compact [E] badge (characters & Minchu untouched).');
