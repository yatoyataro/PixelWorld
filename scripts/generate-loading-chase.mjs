import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PixelCanvas } from './pixel-canvas.mjs';

const ROOT = process.cwd();
const PLAYER_SHEET = path.join(ROOT, 'public/assets/sprites/characters/player-sheet.png');
const PLAYER_ATLAS = path.join(ROOT, 'public/assets/sprites/characters/player-atlas.json');
const MINCHU_SHEET = path.join(ROOT, 'public/assets/sprites/minchu/minchu-sheet.png');
const OUT_PATH = path.join(ROOT, 'public/assets/sprites/ui/loading-chase.png');

const CELL_W = 32;
const CELL_H = 36;
const COLS = 6;
const ROWS = 2;

function decodePngRgba(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) throw new Error(`Invalid PNG: ${filePath}`);
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks = [];
  let palette = null;
  let trns = null;

  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      trns = data;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || interlace !== 0) {
    throw new Error(`Unsupported PNG format in ${filePath}: bitDepth=${bitDepth}, interlace=${interlace}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bppByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = bppByType[colorType];
  if (!bpp) throw new Error(`Unsupported colorType=${colorType} in ${filePath}`);

  const stride = width * bpp;
  const recon = new Uint8Array(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  let inPos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[inPos++];
    const rowStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[inPos++];
      const a = x >= bpp ? recon[rowStart + x - bpp] : 0;
      const b = y > 0 ? recon[rowStart - stride + x] : 0;
      const c = x >= bpp && y > 0 ? recon[rowStart - stride + x - bpp] : 0;
      let out = val;
      if (filter === 1) out = (val + a) & 0xff;
      else if (filter === 2) out = (val + b) & 0xff;
      else if (filter === 3) out = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) out = (val + paeth(a, b, c)) & 0xff;
      recon[rowStart + x] = out;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = i * bpp;
    const o = i * 4;
    if (colorType === 6) {
      rgba[o] = recon[p];
      rgba[o + 1] = recon[p + 1];
      rgba[o + 2] = recon[p + 2];
      rgba[o + 3] = recon[p + 3];
    } else if (colorType === 2) {
      rgba[o] = recon[p];
      rgba[o + 1] = recon[p + 1];
      rgba[o + 2] = recon[p + 2];
      rgba[o + 3] = 255;
    } else if (colorType === 3 && palette) {
      const idx = recon[p];
      rgba[o] = palette[idx * 3];
      rgba[o + 1] = palette[idx * 3 + 1];
      rgba[o + 2] = palette[idx * 3 + 2];
      rgba[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
    } else if (colorType === 4) {
      rgba[o] = rgba[o + 1] = rgba[o + 2] = recon[p];
      rgba[o + 3] = recon[p + 1];
    } else {
      rgba[o] = rgba[o + 1] = rgba[o + 2] = recon[p];
      rgba[o + 3] = 255;
    }
  }
  return { width, height, rgba };
}

/**
 * Box-filters a source sub-rectangle into a crisp, hard-alpha, 5-bit-quantized pixel cell
 * anchored by bottom-center foot coordinates so the micro strip stays tiny (<4KB) and sharp.
 */
function blitDownsampledCell(
  dest,
  cellCol,
  cellRow,
  src,
  rect,
  scale,
  footXInRect,
  footYInRect
) {
  const cellX0 = cellCol * CELL_W;
  const cellY0 = cellRow * CELL_H;
  const targetFootX = CELL_W / 2;
  const targetFootY = CELL_H - 1; // ground line strictly on bottom row

  const quant = (v) => Math.min(255, Math.round(v / 16) * 16);

  for (let dy = 0; dy < CELL_H; dy++) {
    const sy0 = (dy - targetFootY) / scale + footYInRect;
    const sy1 = (dy + 1 - targetFootY) / scale + footYInRect;
    const iy0 = Math.max(0, Math.floor(sy0));
    const iy1 = Math.min(rect.h - 1, Math.floor(sy1));
    if (iy1 < 0 || iy0 >= rect.h) continue;

    for (let dx = 0; dx < CELL_W; dx++) {
      const sx0 = (dx - targetFootX) / scale + footXInRect;
      const sx1 = (dx + 1 - targetFootX) / scale + footXInRect;
      const ix0 = Math.max(0, Math.floor(sx0));
      const ix1 = Math.min(rect.w - 1, Math.floor(sx1));
      if (ix1 < 0 || ix0 >= rect.w) continue;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let totalSamples = 0;
      let opaqueWeight = 0;

      for (let sy = iy0; sy <= iy1; sy++) {
        const py = rect.y + sy;
        for (let sx = ix0; sx <= ix1; sx++) {
          const px = rect.x + sx;
          const idx = (py * src.width + px) * 4;
          const a = src.rgba[idx + 3];
          totalSamples++;
          aSum += a;
          if (a > 24) {
            const w = a / 255;
            rSum += src.rgba[idx] * w;
            gSum += src.rgba[idx + 1] * w;
            bSum += src.rgba[idx + 2] * w;
            opaqueWeight += w;
          }
        }
      }

      if (totalSamples === 0) continue;
      const avgAlpha = aSum / totalSamples;
      if (avgAlpha >= 115 && opaqueWeight > 0) {
        const r = quant(rSum / opaqueWeight);
        const g = quant(gSum / opaqueWeight);
        const b = quant(bSum / opaqueWeight);
        dest.set(cellX0 + dx, cellY0 + dy, [r, g, b, 255], false);
      }
    }
  }

  // Strip isolated stray specks (< 8 connected pixels) inside the cell
  const visited = new Uint8Array(CELL_W * CELL_H);
  for (let sy = 0; sy < CELL_H; sy++) {
    for (let sx = 0; sx < CELL_W; sx++) {
      const si = sy * CELL_W + sx;
      if (visited[si] || dest.get(cellX0 + sx, cellY0 + sy)[3] === 0) continue;
      const comp = [];
      const stack = [[sx, sy]];
      visited[si] = 1;
      while (stack.length > 0) {
        const [cx, cy] = stack.pop();
        comp.push([cx, cy]);
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = cx + ox;
            const ny = cy + oy;
            if (nx < 0 || nx >= CELL_W || ny < 0 || ny >= CELL_H) continue;
            const ni = ny * CELL_W + nx;
            if (!visited[ni] && dest.get(cellX0 + nx, cellY0 + ny)[3] > 0) {
              visited[ni] = 1;
              stack.push([nx, ny]);
            }
          }
        }
      }
      if (comp.length < 8) {
        for (const [cx, cy] of comp) {
          dest.set(cellX0 + cx, cellY0 + cy, [0, 0, 0, 0], false);
        }
      }
    }
  }
}

function buildChaseStrip() {
  const playerPng = decodePngRgba(PLAYER_SHEET);
  const atlas = JSON.parse(fs.readFileSync(PLAYER_ATLAS, 'utf8'));
  const minchuPng = decodePngRgba(MINCHU_SHEET);

  const canvas = new PixelCanvas(CELL_W * COLS, CELL_H * ROWS);

  // Row 0: Yato sprinting right (Row 5 cols 0..4) + celebratory hop (Row 5 col 6)
  // Anchor horizontally by frame width midpoint so Yato's torso stays steady across kick-back frames.
  const yatoRow5 = atlas.rows[5];
  const yatoCols = [0, 1, 2, 3, 4, 6];
  const yatoScale = 31 / (atlas.refHeight || 163);

  yatoCols.forEach((col, destCol) => {
    const fr = yatoRow5[col];
    blitDownsampledCell(
      canvas,
      destCol,
      0,
      playerPng,
      { x: fr.x, y: fr.y, w: fr.w, h: fr.h },
      yatoScale,
      fr.w / 2,
      fr.footOffsetY
    );
  });

  // Row 1: Minchu trotting right (Row 1 cols 0, 2, 4, 6) + happy smile (Row 0 col 6) + paw wave (Row 5 col 3)
  const minchuCellW = minchuPng.width / 8; // 192
  const minchuCellH = minchuPng.height / 6; // 224
  const minchuGroundY = 216;
  const minchuScale = 0.145; // crisp ~21px tall cat chasing ahead of ~31px tall Yato
  const minchuFrames = [
    { row: 1, col: 0 },
    { row: 1, col: 2 },
    { row: 1, col: 4 },
    { row: 1, col: 6 },
    { row: 0, col: 6 },
    { row: 5, col: 3 },
  ];

  minchuFrames.forEach(({ row, col }, destCol) => {
    const rect = {
      x: col * minchuCellW,
      y: row * minchuCellH,
      w: minchuCellW,
      h: minchuCellH,
    };
    blitDownsampledCell(
      canvas,
      destCol,
      1,
      minchuPng,
      rect,
      minchuScale,
      minchuCellW / 2,
      minchuGroundY
    );
  });

  canvas.save(OUT_PATH);
  const bytes = fs.statSync(OUT_PATH).size;
  console.log(
    `[generate-loading-chase] Wrote ${path.relative(ROOT, OUT_PATH)} (${canvas.width}x${canvas.height}, ${bytes} B) — source sheets untouched.`
  );
}

buildChaseStrip();
