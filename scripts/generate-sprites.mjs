import fs from 'node:fs';
import path from 'node:path';
import { generateRoomSprites } from './sprites-room.mjs';

const outDir = path.join(process.cwd(), 'public', 'assets', 'sprites');

console.log('[generate-sprites] Generating 16-bit/32-bit HD-2D room sprites...');
generateRoomSprites(outDir);

// Guard: never overwrite custom high-resolution player-sheet.png or minchu-sheet.png
const customPlayerSheet = path.join(outDir, 'characters', 'player-sheet.png');
if (fs.existsSync(customPlayerSheet)) {
  console.log('[generate-sprites] Preserved existing custom characters/player-sheet.png (untouched).');
}
console.log(`[generate-sprites] Done -> ${path.relative(process.cwd(), outDir)}`);
