import fs from 'node:fs';
import path from 'node:path';
import { generateRoomSprites } from './sprites-room.mjs';

const outDir = path.join(process.cwd(), 'public', 'assets', 'sprites');

console.log('[generate-sprites] Generating 16-bit/32-bit HD-2D room sprites...');
generateRoomSprites(outDir);

// Guard: never overwrite the hand-authored character sheets.
// characters/player-sheet.png is custom 1240x1268 8-row art (analyzed into
// player-atlas.json by analyze-player-sheet.mjs). minchu/minchu-sheet.png is
// 192x168 Cairo art, regenerated separately by convert-minchu-cairo.mjs
// (npm run assets:minchu). Both stay untouched by room generation.
const preservedSheets = ['characters/player-sheet.png', 'minchu/minchu-sheet.png'];
for (const rel of preservedSheets) {
  const sheetPath = path.join(outDir, ...rel.split('/'));
  if (fs.existsSync(sheetPath)) {
    console.log(`[generate-sprites] Preserved existing custom ${rel} (untouched).`);
  }
}
console.log(`[generate-sprites] Done -> ${path.relative(process.cwd(), outDir)}`);
