import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Precomputed CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function parseColor(c) {
  if (!c) return [0, 0, 0, 0];
  if (Array.isArray(c)) return c;
  const s = c.startsWith('#') ? c.slice(1) : c;
  if (s.length === 6) {
    return [
      parseInt(s.slice(0, 2), 16),
      parseInt(s.slice(2, 4), 16),
      parseInt(s.slice(4, 6), 16),
      255,
    ];
  }
  if (s.length === 8) {
    return [
      parseInt(s.slice(0, 2), 16),
      parseInt(s.slice(2, 4), 16),
      parseInt(s.slice(4, 6), 16),
      parseInt(s.slice(6, 8), 16),
    ];
  }
  return [0, 0, 0, 0];
}

// 2x2 Bayer matrix for crisp 16-bit/32-bit dithering
const BAYER2 = [
  [0, 2],
  [3, 1],
];

export class PixelCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  idx(x, y) {
    return (y * this.width + x) * 4;
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return [0, 0, 0, 0];
    const i = this.idx(x, y);
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  set(x, y, color, blend = true) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (!this.inBounds(ix, iy)) return;
    const [r, g, b, a] = parseColor(color);
    const i = this.idx(ix, iy);
    if (!blend || a === 255) {
      this.data[i] = r;
      this.data[i + 1] = g;
      this.data[i + 2] = b;
      this.data[i + 3] = a;
      return;
    }
    if (a === 0) return;
    const sa = a / 255;
    const da = this.data[i + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0) return;
    this.data[i] = Math.round((r * sa + this.data[i] * da * (1 - sa)) / outA);
    this.data[i + 1] = Math.round((g * sa + this.data[i + 1] * da * (1 - sa)) / outA);
    this.data[i + 2] = Math.round((b * sa + this.data[i + 2] * da * (1 - sa)) / outA);
    this.data[i + 3] = Math.round(outA * 255);
  }

  fillRect(x, y, w, h, color, blend = true) {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        this.set(xx, yy, color, blend);
      }
    }
  }

  strokeRect(x, y, w, h, color) {
    for (let xx = x; xx < x + w; xx++) {
      this.set(xx, y, color);
      this.set(xx, y + h - 1, color);
    }
    for (let yy = y; yy < y + h; yy++) {
      this.set(x, yy, color);
      this.set(x + w - 1, yy, color);
    }
  }

  ditherRect(x, y, w, h, c1, c2, ratio = 0.5) {
    const threshold = Math.round(ratio * 4);
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        const b = BAYER2[((yy % 2) + 2) % 2][((xx % 2) + 2) % 2];
        this.set(xx, yy, b < threshold ? c2 : c1);
      }
    }
  }

  // Stepped vertical shading with dithering transitions
  shadedRect(x, y, w, h, stops) {
    for (let yy = 0; yy < h; yy++) {
      const t = h <= 1 ? 0 : yy / (h - 1);
      const scaled = t * (stops.length - 1);
      const i0 = Math.min(stops.length - 1, Math.floor(scaled));
      const i1 = Math.min(stops.length - 1, i0 + 1);
      const frac = scaled - i0;
      for (let xx = 0; xx < w; xx++) {
        const b = BAYER2[(y + yy) & 1][(x + xx) & 1] / 4;
        this.set(x + xx, y + yy, frac > b + 0.15 ? stops[i1] : stops[i0]);
      }
    }
  }

  line(x0, y0, x1, y1, color) {
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1;
    let sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let cx = x0;
    let cy = y0;
    while (true) {
      this.set(cx, cy, color);
      if (cx === x1 && cy === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
  }

  fillEllipse(cx, cy, rx, ry, color) {
    for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++) {
      for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++) {
        const nx = (xx - cx) / rx;
        const ny = (yy - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) {
          this.set(xx, yy, color);
        }
      }
    }
  }

  drawPattern(ox, oy, rows, palette) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) this.set(ox + x, oy + y, col);
      }
    }
  }

  // Selective outlining (sel-out): dark plum on bottom/right, slightly lighter outline on top/left
  applyOutline(darkColor = '#181322', topColor = '#2c2238') {
    const out = new Uint8Array(this.data);
    const dCol = parseColor(darkColor);
    const tCol = parseColor(topColor);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.idx(x, y);
        if (this.data[i + 3] > 128) continue;
        const nUp = y > 0 && this.data[this.idx(x, y - 1) + 3] > 128;
        const nDown = y < this.height - 1 && this.data[this.idx(x, y + 1) + 3] > 128;
        const nLeft = x > 0 && this.data[this.idx(x - 1, y) + 3] > 128;
        const nRight = x < this.width - 1 && this.data[this.idx(x + 1, y) + 3] > 128;
        if (nUp || nDown || nLeft || nRight) {
          const c = (nDown || nRight) && !nUp && !nLeft ? tCol : dCol;
          out[i] = c[0];
          out[i + 1] = c[1];
          out[i + 2] = c[2];
          out[i + 3] = 255;
        }
      }
    }
    this.data = out;
  }

  blit(src, dx, dy, flipX = false) {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const c = src.get(x, y);
        if (c[3] === 0) continue;
        const tx = flipX ? dx + (src.width - 1 - x) : dx + x;
        this.set(tx, dy + y, c, true);
      }
    }
  }

  toPngBuffer() {
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const stride = this.width * 4;
    const raw = Buffer.alloc((stride + 1) * this.height);
    for (let y = 0; y < this.height; y++) {
      const rowOff = y * (stride + 1);
      raw[rowOff] = 0; // filter: None
      for (let x = 0; x < stride; x++) {
        raw[rowOff + 1 + x] = this.data[y * stride + x];
      }
    }
    const idat = zlib.deflateSync(raw, { level: 9 });
    return Buffer.concat([
      sig,
      pngChunk('IHDR', ihdr),
      pngChunk('IDAT', idat),
      pngChunk('IEND', Buffer.alloc(0)),
    ]);
  }

  save(filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, this.toPngBuffer());
  }
}
