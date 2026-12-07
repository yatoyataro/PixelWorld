import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PixelCanvas } from './pixel-canvas.mjs';

const SHEET_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'sprites',
  'characters',
  'player-sheet.png'
);
const ATLAS_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'sprites',
  'characters',
  'player-atlas.json'
);
const OUT_FRAME_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'sprites',
  'props',
  'wall-portrait-frame.png'
);

// Lossless read-only RGBA PNG decoder (never modifies player-sheet.png)
function decodeRgbaPng(filePath) {
  const buf = fs.readFileSync(filePath);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }
  if (colorType !== 6) throw new Error(`Expected RGBA PNG (colorType=6), got ${colorType}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = width * bpp;
  const out = new Uint8Array(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const f = raw[pos++];
    const rowStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[pos++];
      const a = x >= bpp ? out[rowStart + x - bpp] : 0;
      const b = y > 0 ? out[rowStart - stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[rowStart - stride + x - bpp] : 0;
      let val = v;
      if (f === 1) val = (v + a) & 0xff;
      else if (f === 2) val = (v + b) & 0xff;
      else if (f === 3) val = (v + ((a + b) >> 1)) & 0xff;
      else if (f === 4) val = (v + paeth(a, b, c)) & 0xff;
      out[rowStart + x] = val;
    }
  }
  return { width, height, rgba: out };
}

function buildWallPortraitFrame() {
  const atlas = JSON.parse(fs.readFileSync(ATLAS_PATH, 'utf8'));
  const sheet = decodeRgbaPng(SHEET_PATH);

  // Use Row 8 (0-indexed row 7), Col 1 (smiling portrait bust)
  const fr = atlas.rows[7][1];

  // Crisp 66x78 frame (exact 22:26 proportion matching bedroomZone wall frame placement)
  const W = 66;
  const H = 78;
  const c = new PixelCanvas(W, H);

  // Outer wooden walnut frame + bevel highlights + gold inner mat
  c.fillRect(2, 2, W - 4, H - 4, '#6e4228');
  c.fillRect(3, 3, W - 6, 3, '#96613e');
  c.fillRect(3, 3, 3, H - 6, '#875434');
  c.fillRect(W - 6, 3, 3, H - 6, '#4d2b1a');
  c.fillRect(3, H - 6, W - 6, 3, '#452617');
  // Gold inner accent border
  c.strokeRect(7, 7, W - 14, H - 14, '#e0b85c');
  c.strokeRect(8, 8, W - 16, H - 16, '#b88b35');
  // Cream passe-partout mat border
  c.strokeRect(9, 9, W - 18, H - 18, '#efe6d5');

  // Studio slate-blue portrait background inside the frame (x: 10..55, y: 10..67)
  const innerX = 10;
  const innerY = 10;
  const innerW = W - 20; // 46
  const innerH = H - 20; // 58
  c.shadedRect(innerX, innerY, innerW, innerH, ['#465569', '#5a6c82', '#4c5b70', '#384457']);

  // Nearest-neighbor composite of Row 7 Col 1 centered & bottom-anchored inside frame
  const scale = Math.min((innerW - 2) / fr.w, (innerH - 2) / fr.h);
  const dstW = Math.round(fr.w * scale);
  const dstH = Math.round(fr.h * scale);
  const dstX = innerX + Math.floor((innerW - dstW) / 2);
  const dstY = innerY + innerH - dstH;

  for (let dy = 0; dy < dstH; dy++) {
    const sy = fr.y + Math.min(fr.h - 1, Math.floor((dy / dstH) * fr.h));
    for (let dx = 0; dx < dstW; dx++) {
      const sx = fr.x + Math.min(fr.w - 1, Math.floor((dx / dstW) * fr.w));
      const idx = (sy * sheet.width + sx) * 4;
      const a = sheet.rgba[idx + 3];
      if (a > 24) {
        c.set(dstX + dx, dstY + dy, [
          sheet.rgba[idx],
          sheet.rgba[idx + 1],
          sheet.rgba[idx + 2],
          a,
        ]);
      }
    }
  }

  // Subtle diagonal glass highlight across portrait
  for (let i = 0; i < 16; i++) {
    c.set(innerX + 3 + i, innerY + 18 - i, '#ffffff22');
    c.set(innerX + 4 + i, innerY + 18 - i, '#ffffff18');
  }

  c.applyOutline('#181322', '#2d2138');
  c.save(OUT_FRAME_PATH);
  console.log(`[update-wall-portrait] Composited Row 7 Col 1 (${fr.w}x${fr.h}) -> wall-portrait-frame.png (${W}x${H})`);
}

buildWallPortraitFrame();
