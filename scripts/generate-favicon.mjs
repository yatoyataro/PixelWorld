import fs from 'node:fs';
import path from 'node:path';
import { PixelCanvas } from './pixel-canvas.mjs';

const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public');

// Hand-crafted 32x32 PixelWorld emblem:
// Cyan-bordered JRPG pixel badge with Minchu (silver tabby, pink collar + gold bell)
// peeking happily over the glowing cyan >_ KOORUI CRT workstation monitor.
const PALETTE = {
  '.': null,
  // Badge outer & inner JRPG frame
  K: '#0c0914', // deep plum-black outline
  C: '#3cd4e8', // PixelWorld JRPG cyan border
  c: '#1f7fa6', // deeper cyan bevel
  B: '#081b3d', // midnight navy upper bg
  b: '#0c2754', // deeper navy mid bg
  D: '#061229', // dark navy floor shadow
  // Twinkling stars
  S: '#ffd95e', // gold star / bell
  s: '#9cf5ff', // pale cyan star sparkle
  // Minchu (silver-grey tabby + pink collar & gold bell)
  O: '#282330', // soft dark outline for cat
  G: '#c8c6ce', // light silver fur
  g: '#a6a4b0', // mid silver fur
  d: '#767482', // dark tabby stripes / shadow
  w: '#eceaf2', // cream-white muzzle / highlight
  P: '#f29cb8', // pastel pink inner ear & collar
  p: '#d46c90', // deeper pink collar shade
  n: '#e8829e', // tiny pink nose
  E: '#141a18', // dark cat eye
  e: '#ffffff', // eye specular
  // Retro CRT monitor & stand
  M: '#161824', // monitor dark outline
  m: '#2b3045', // monitor bezel body
  H: '#47506e', // monitor top bevel highlight
  T: '#0a2236', // CRT screen deep teal
  t: '#123b56', // CRT screen mid glow
  Q: '#6cf5ff', // bright cyan >_ prompt
  q: '#2cb8cc', // CRT scanline accent
  L: '#57e68b', // green power LED
};

const ART = [
  '....KKKKKKKKKKKKKKKKKKKKKKKK....',
  '..KKCCCCCCCCCCCCCCCCCCCCCCCCKK..',
  '.KCCccccccccccccccccccccccccCCK.',
  '.KCcBBBBBBBBBBBBBBBBBBBBBBBBcCK.',
  'KCcBBBSBBBBBBBBBBBBBBBBBBBBBBcCK',
  'KCcBBBBBBBOOBBBBBBBBOOBBBBBBBcCK',
  'KCcBBBBBBOGPOOBBBBOOPGOBBBsBBcCK',
  'KCcBBBBBBOGPGOOOOOOGPGOBBBBBBcCK',
  'KCcBBBBBBOGGGdGGGGdGGGOBBBBBBcCK',
  'KCcBBBBBBOGGGGdGGdGGGGOBBBBBBcCK',
  'KCcBBBsBBOGeEGGGGGGeEGOBBBBBBcCK',
  'KCcBBBBBBOGEEGGwwGGEEGOBBBBBBcCK',
  'KCcBBBBBBOGGGGwnnwGGGGOBBBBBBcCK',
  'KCcBBBBBBBOGGGGwwGGGGOBBBBBBBcCK',
  'KCcbbbbMMMMOOPPSSPPOOMMMMbbbbcCK',
  'KCcbbbMHHHHOGGOSSOGGOHHHHMbbbcCK',
  'KCcbbbMHmmmOOOGGGOOOmmmHHMbbbcCK',
  'KCcbbbMHmTTTTTTTTTTTTTTmHMbbbcCK',
  'KCcbbbMHmTttttttttttttTmHMbbbcCK',
  'KCcbbbMHmTtQttttttttttTmHMbbbcCK',
  'KCcbbbMHmTttQtttttttttTmHMbbbcCK',
  'KCcbbbMHmTtttQttQQQQttTmHMbbbcCK',
  'KCcbbbMHmTttQtttttttttTmHMbbbcCK',
  'KCcbbbMHmTtQttqqqqqqqqTmHMbbbcCK',
  'KCcbbbMHmTTTTTTTTTTTTTTmHMbbbcCK',
  'KCcbbbMmmmmmmmmmmmmmmmLmmMbbbcCK',
  'KCcDDDDMMMMMMMMMMMMMMMMMMDDDDcCK',
  'KCcDDDDDDDDDMmmmmMMDDDDDDDDDDcCK',
  '.KCcDDDDDDMMHHHHHHMMDDDDDDDDcCK.',
  '.KCCcccccccMMMMMMMMcccccccccCCK.',
  '..KKCCCCCCCCCCCCCCCCCCCCCCCCKK..',
  '....KKKKKKKKKKKKKKKKKKKKKKKK....',
];

// Verify exact 32x32 art rows cleanly
if (ART.length !== 32) throw new Error(`Expected 32 rows, got ${ART.length}`);
const normalizedRows = ART.map((row, idx) => {
  if (row.length === 32) return row;
  throw new Error(`Row ${idx} length is ${row.length}, expected 32: "${row}"`);
});

const c32 = new PixelCanvas(32, 32);
c32.drawPattern(0, 0, normalizedRows, PALETTE);
c32.save(path.join(PUB, 'favicon.png'));

// Generate crisp SVG pixel grid (scales infinitely sharp on any DPI tab!)
const rects = [];
for (let y = 0; y < 32; y++) {
  let x = 0;
  while (x < 32) {
    const ch = normalizedRows[y][x];
    const fill = PALETTE[ch];
    if (!fill) {
      x++;
      continue;
    }
    let run = 1;
    while (x + run < 32 && normalizedRows[y][x + run] === ch) run++;
    rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`);
    x += run;
  }
}
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">',
  ...rects,
  '</svg>',
  '',
].join('\n');
fs.writeFileSync(path.join(PUB, 'favicon.svg'), svg, 'utf8');

// Generate 180x180 apple-touch-icon.png (5x nearest-neighbor upscale centered on #081b3d)
const apple = new PixelCanvas(180, 180);
apple.fillRect(0, 0, 180, 180, '#081b3d');
const ox = 10;
const oy = 10;
for (let y = 0; y < 32; y++) {
  for (let x = 0; x < 32; x++) {
    const col = PALETTE[normalizedRows[y][x]];
    if (col) apple.fillRect(ox + x * 5, oy + y * 5, 5, 5, col);
  }
}
apple.save(path.join(PUB, 'apple-touch-icon.png'));

console.log('[generate-favicon] Wrote public/favicon.png (32x32), public/favicon.svg, and public/apple-touch-icon.png (180x180)');
