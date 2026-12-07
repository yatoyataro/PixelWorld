import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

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

/**
 * Pure zero-dependency lossless PNG decoder (supports 8-bit RGB, RGBA, Grayscale, GrayAlpha, Palette).
 * Reads the PNG strictly read-only without ever modifying or recompressing the source file.
 */
function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) throw new Error('Invalid PNG signature');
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
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, interlace=${interlace}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bppByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = bppByType[colorType];
  if (!bpp) throw new Error(`Unsupported PNG colorType=${colorType}`);

  const stride = width * bpp;
  const recon = new Uint8Array(height * stride);

  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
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

  // Extract alpha channel array (width * height)
  const alpha = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * bpp;
      if (colorType === 6) {
        alpha[idx] = recon[p + 3];
      } else if (colorType === 4) {
        alpha[idx] = recon[p + 1];
      } else if (colorType === 3) {
        const palIdx = recon[p];
        alpha[idx] = trns && palIdx < trns.length ? trns[palIdx] : 255;
      } else {
        // RGB/Gray without alpha: treat pure white or corner color as transparent only if needed
        alpha[idx] = 255;
      }
    }
  }

  // If image has no transparent pixels (e.g., solid background), detect corner color fallback
  let transparentCount = 0;
  for (let i = 0; i < alpha.length; i++) if (alpha[i] < 16) transparentCount++;

  if (transparentCount === 0 && (colorType === 2 || colorType === 6)) {
    const bgR = recon[0];
    const bgG = recon[1];
    const bgB = recon[2];
    for (let i = 0; i < width * height; i++) {
      const p = i * bpp;
      const dr = Math.abs(recon[p] - bgR);
      const dg = Math.abs(recon[p + 1] - bgG);
      const db = Math.abs(recon[p + 2] - bgB);
      if (dr + dg + db <= 12) alpha[i] = 0;
    }
  }

  return { width, height, alpha, colorType };
}

function analyzeSheet() {
  const { width, height, alpha, colorType } = decodePng(SHEET_PATH);
  const ALPHA_THRESHOLD = 16;

  // 1. Find 2D connected components (8-connectivity) across the full native image
  const visited = new Uint8Array(width * height);
  const components = [];
  const qx = new Int32Array(width * height);
  const qy = new Int32Array(width * height);

  for (let sy = 0; sy < height; sy++) {
    for (let sx = 0; sx < width; sx++) {
      const sIdx = sy * width + sx;
      if (visited[sIdx] || alpha[sIdx] <= ALPHA_THRESHOLD) continue;

      let head = 0;
      let tail = 0;
      qx[tail] = sx;
      qy[tail] = sy;
      tail++;
      visited[sIdx] = 1;

      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;
      let count = 0;

      while (head < tail) {
        const cx = qx[head];
        const cy = qy[head];
        head++;
        count++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= height) continue;
          const rowOff = ny * width;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= width) continue;
            const nIdx = rowOff + nx;
            if (!visited[nIdx] && alpha[nIdx] > ALPHA_THRESHOLD) {
              visited[nIdx] = 1;
              qx[tail] = nx;
              qy[tail] = ny;
              tail++;
            }
          }
        }
      }

      // Ignore 1-3px stray compression dust
      if (count >= 4) {
        components.push({
          minX,
          maxX,
          minY,
          maxY,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
          area: count,
          cx: (minX + maxX) / 2,
          cy: (minY + maxY) / 2,
        });
      }
    }
  }

  // 2. Separate primary sprite bodies from small floating icons (zZz, ?, !, sparkles, anger, sweat)
  const sortedAreas = components.map((c) => c.area).sort((a, b) => a - b);
  const medianArea = sortedAreas[Math.floor(sortedAreas.length * 0.65)] || 500;
  const bodyMinArea = Math.max(120, medianArea * 0.22);

  const bodies = components.filter((c) => c.area >= bodyMinArea);
  const floaters = components.filter((c) => c.area < bodyMinArea);

  // 3. Cluster primary bodies into horizontal rows by overlapping Y-ranges
  bodies.sort((a, b) => a.cy - b.cy);
  const rowGroups = [];
  for (const b of bodies) {
    let matchedRow = null;
    for (const r of rowGroups) {
      const overlap = Math.min(r.maxY, b.maxY) - Math.max(r.minY, b.minY);
      const minH = Math.min(r.maxY - r.minY + 1, b.h);
      if (overlap > minH * 0.25) {
        matchedRow = r;
        break;
      }
    }
    if (matchedRow) {
      matchedRow.minY = Math.min(matchedRow.minY, b.minY);
      matchedRow.maxY = Math.max(matchedRow.maxY, b.maxY);
      matchedRow.bodies.push(b);
    } else {
      rowGroups.push({ minY: b.minY, maxY: b.maxY, bodies: [b] });
    }
  }

  // Sort rows top-to-bottom and frames left-to-right within each row
  rowGroups.sort((a, b) => a.minY - b.minY);
  for (const r of rowGroups) {
    r.bodies.sort((a, b) => a.minX - b.minX);
  }

  // Build initial frame records from primary bodies
  const rows = rowGroups.map((r, rowIdx) =>
    r.bodies.map((b, colIdx) => ({
      row: rowIdx,
      col: colIdx,
      body: { ...b },
      minX: b.minX,
      maxX: b.maxX,
      minY: b.minY,
      maxY: b.maxY,
      hasFloater: false,
    }))
  );

  // 4. Attach floating icons (zZz, ?, !, sparkles, anger, sweat) to their owning frame
  // without altering the body bounding box used for foot anchoring!
  const allFrames = rows.flat();
  for (const fl of floaters) {
    let bestFrame = null;
    let bestDist = Infinity;
    for (const fr of allFrames) {
      const dx =
        fl.maxX < fr.body.minX
          ? fr.body.minX - fl.maxX
          : fl.minX > fr.body.maxX
            ? fl.minX - fr.body.maxX
            : 0;
      const dy =
        fl.maxY < fr.body.minY
          ? fr.body.minY - fl.maxY
          : fl.minY > fr.body.maxY
            ? fl.minY - fr.body.maxY
            : 0;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestFrame = fr;
      }
    }
    // Only attach floaters reasonably near a frame (within ~45% of row height)
    if (bestFrame && bestDist <= Math.max(48, bestFrame.body.h * 0.55)) {
      bestFrame.minX = Math.min(bestFrame.minX, fl.minX);
      bestFrame.maxX = Math.max(bestFrame.maxX, fl.maxX);
      bestFrame.minY = Math.min(bestFrame.minY, fl.minY);
      bestFrame.maxY = Math.max(bestFrame.maxY, fl.maxY);
      bestFrame.hasFloater = true;
    }
  }

  // 5. Compute exact foot anchor (footX, footY) strictly from primary BODY pixels!
  // Uses bottom 16% band of the body to locate exact shoe/base midpoint.
  const standingHeights = [];
  const outputRows = rows.map((rowFrames, rowIdx) =>
    rowFrames.map((fr) => {
      const b = fr.body;
      const bandTop = Math.max(b.minY, b.maxY - Math.max(4, Math.round(b.h * 0.16)));
      let footMinX = b.maxX;
      let footMaxX = b.minX;
      let sumX = 0;
      let sumCount = 0;

      for (let y = bandTop; y <= b.maxY; y++) {
        const rowOff = y * width;
        for (let x = b.minX; x <= b.maxX; x++) {
          if (alpha[rowOff + x] > ALPHA_THRESHOLD) {
            if (x < footMinX) footMinX = x;
            if (x > footMaxX) footMaxX = x;
            sumX += x;
            sumCount++;
          }
        }
      }

      const footX =
        sumCount > 0 ? Math.round(((footMinX + footMaxX) / 2 + sumX / sumCount) / 2) : Math.round(b.cx);
      const footY = b.maxY + 1; // pixel row right beneath bottom-most body pixel

      const x = fr.minX;
      const y = fr.minY;
      const w = fr.maxX - fr.minX + 1;
      const h = fr.maxY - fr.minY + 1;

      if (rowIdx <= 4) standingHeights.push(b.h);

      return {
        x,
        y,
        w,
        h,
        footX,
        footY,
        footOffsetX: footX - x,
        footOffsetY: footY - y,
        bodyH: b.h,
      };
    })
  );

  standingHeights.sort((a, b) => a - b);
  const refHeight = standingHeights[Math.floor(standingHeights.length / 2)] || 128;

  const atlas = {
    image: './assets/sprites/characters/player-sheet.png',
    width,
    height,
    colorType,
    refHeight,
    rowCount: outputRows.length,
    rows: outputRows,
  };

  fs.writeFileSync(ATLAS_PATH, JSON.stringify(atlas, null, 2));
  console.log(`[analyze-player-sheet] Native PNG: ${width}x${height} (colorType=${colorType}, untouched)`);
  console.log(`[analyze-player-sheet] Reference standing body height: ${refHeight}px`);
  outputRows.forEach((r, idx) => {
    const sample = r[0];
    console.log(
      `  Row ${idx}: ${r.length} frames (e.g. col 0: ${sample.w}x${sample.h} @ ${sample.x},${sample.y}, footOffset=${sample.footOffsetX},${sample.footOffsetY})`
    );
  });
  console.log(`[analyze-player-sheet] Wrote ${path.relative(process.cwd(), ATLAS_PATH)}`);
}

analyzeSheet();
