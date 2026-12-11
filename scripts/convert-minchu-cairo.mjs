import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// =============================================================================
// Minchu (Cairo) sprite import — native-quality copy + verification.
//
// Source: references/cairo-extracted/cat_game_ready_sprite_sheet.png
//         (1536×1344 RGBA, 8 cols × 6 rows of 192×224 frames; see that
//         folder's README.txt). Gitignored private source art.
//
// Output: public/assets/sprites/minchu/minchu-sheet.png — the native atlas,
//         byte-for-byte. NO resampling, NO palette reduction: the art's
//         anti-aliasing and full color depth are kept exactly as authored.
//         On-screen quality comes from linear filtering + mipmaps
//         (loadPixelTexture `smooth` option, used by MinchuAI).
//
// The script still decodes the atlas (zero-dep zlib + Paeth) to verify the
// contract MinchuAI depends on before publishing:
//   * 8×6 grid of 192×224 frames
//   * every frame's opaque content ends on the shared ground line
//     (last opaque row 215 → 8px below-paw margin in all 48 frames)
//   * per-row union bounds (for headroom/anchor sanity)
//
// Run:  node scripts/convert-minchu-cairo.mjs   (then `npm run verify`)
// =============================================================================

const SOURCE = path.resolve('references/cairo-extracted/cat_game_ready_sprite_sheet.png');
const OUT = path.resolve('public/assets/sprites/minchu/minchu-sheet.png');

const SRC_COLS = 8;
const SRC_ROWS = 6;
// Native ground line: opaque rows 0..215 in every frame (PIL bbox bottom=216
// exclusive) → 8px transparent margin below the paws, uniform across all rows.
const GROUND_LAST_ROW = 215;

// --- PNG decode (RGBA, 8-bit, non-interlaced) --------------------------------

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`${filePath}: not a PNG`);
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) {
    throw new Error(`Expected 8-bit RGBA non-interlaced PNG, got depth=${bitDepth} color=${colorType} interlace=${interlace}`);
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const out = new Uint8Array(width * height * 4);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x];
      const left = x >= 4 ? out[y * stride + x - 4] : 0;
      const up = y > 0 ? out[(y - 1) * stride + x] : 0;
      const ul = y > 0 && x >= 4 ? out[(y - 1) * stride + x - 4] : 0;
      let rec;
      if (filter === 0) rec = val;
      else if (filter === 1) rec = (val + left) & 0xff;
      else if (filter === 2) rec = (val + up) & 0xff;
      else if (filter === 3) rec = (val + ((left + up) >> 1)) & 0xff;
      else rec = (val + paeth(left, up, ul)) & 0xff;
      out[y * stride + x] = rec;
    }
  }
  return { width, height, data: out };
}

// --- Pipeline ----------------------------------------------------------------

const atlas = decodePng(SOURCE);
const cellW = atlas.width / SRC_COLS;
const cellH = atlas.height / SRC_ROWS;
if (!Number.isInteger(cellW) || !Number.isInteger(cellH)) {
  throw new Error(`Atlas ${atlas.width}×${atlas.height} not divisible by ${SRC_COLS}×${SRC_ROWS}`);
}

// Verify the ground-line invariant on the native frames (no downscaling math
// involved — this is the exact data the GPU will sample).
let failures = 0;
for (let row = 0; row < SRC_ROWS; row++) {
  const baselines = new Set();
  let unionTop = cellH;
  let unionBottom = 0;
  for (let col = 0; col < SRC_COLS; col++) {
    let last = -1;
    let top = cellH;
    for (let y = 0; y < cellH; y++) {
      const gy = row * cellH + y;
      const gx0 = col * cellW;
      for (let x = 0; x < cellW; x++) {
        if (atlas.data[(gy * atlas.width + gx0 + x) * 4 + 3] > 0) {
          last = y;
          if (y < top) top = y;
        }
      }
    }
    if (last < 0) throw new Error(`Row ${row} col ${col}: empty frame!`);
    baselines.add(last);
    unionTop = Math.min(unionTop, top);
    unionBottom = Math.max(unionBottom, last);
  }
  const ok = baselines.size === 1 && [...baselines][0] === GROUND_LAST_ROW;
  if (!ok) failures++;
  console.log(
    `row ${row}: ground-baseline y=${[...baselines].join(',')} (want ${GROUND_LAST_ROW}) ` +
    `union top=${unionTop} bottom=${unionBottom} ${ok ? 'OK' : 'MISMATCH'}`
  );
}

if (failures > 0) {
  console.error(`FAILED: ${failures} rows lost the shared ground baseline — source atlas changed?`);
  process.exit(1);
}

// Byte-for-byte copy — the committed sprite IS the source art.
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.copyFileSync(SOURCE, OUT);
const bytes = fs.statSync(OUT).size;
console.log(`verified ${SRC_COLS * SRC_ROWS} frames of ${cellW}×${cellH} — native quality preserved`);
console.log(`wrote ${path.relative(process.cwd(), OUT)} (${(bytes / 1024).toFixed(0)} KB, ${atlas.width}×${atlas.height})`);
