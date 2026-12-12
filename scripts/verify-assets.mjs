import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pub = path.join(root, 'public');
const srcDir = path.join(root, 'src');

// 1. Scan src/ for every './assets/...' reference, confirm zero unguarded target="_blank" links,
//    and confirm zero root-absolute '/assets/...' paths that would 404 on GitHub Pages subpaths
const assetPaths = new Set();
const unguardedExternalAnchors = [];
const rootAbsoluteAssetRefs = [];

function scanDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) scanDir(full);
    else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      const content = fs.readFileSync(full, 'utf8');
      for (const m of content.matchAll(/['"]\.\/(assets\/[^'"]+)['"]/g)) {
        assetPaths.add(m[1]);
      }
      if (/['"]\/assets\//.test(content)) {
        rootAbsoluteAssetRefs.push(path.relative(root, full));
      }
      if (/target=["']_blank["']/.test(content)) {
        unguardedExternalAnchors.push(path.relative(root, full));
      }
    }
  }
}

scanDir(srcDir);
assert.equal(
  rootAbsoluteAssetRefs.length,
  0,
  `Found root-absolute /assets/ paths (breaks GH Pages subpath): ${rootAbsoluteAssetRefs.join(', ')}`
);
assert.equal(
  unguardedExternalAnchors.length,
  0,
  `Found unguarded target="_blank" links bypassing ExternalLinkConfirmModal: ${unguardedExternalAnchors.join(', ')}`
);
// Minimum referenced-asset threshold — update when assets are added/removed.
  // Current committed count: 75 (33 PNG, 34 JPEG, 7 WebP, 1 JSON). The CV is
  // no longer a bundled asset — it is emailed via the cv-mailer Worker.
  assert.ok(assetPaths.size >= 75, `Expected >= 75 referenced assets, found ${assetPaths.size}`);

let pngCount = 0;
let jpgCount = 0;
let webpCount = 0;
let jsonCount = 0;
for (const rel of assetPaths) {
  const abs = path.join(pub, rel);
  assert.ok(fs.existsSync(abs), `Missing referenced asset: public/${rel}`);
  const buf = fs.readFileSync(abs);
  assert.ok(buf.length > 64, `Asset suspiciously small (${buf.length}B): public/${rel}`);
  if (rel.endsWith('.png')) {
    assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `Invalid PNG: ${rel}`);
    pngCount++;
  } else if (rel.endsWith('.jpg') || rel.endsWith('.jpeg')) {
    assert.deepEqual([...buf.subarray(0, 2)], [0xff, 0xd8], `Invalid JPEG: ${rel}`);
    jpgCount++;
  } else if (rel.endsWith('.webp')) {
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Invalid WebP: ${rel}`);
    webpCount++;
  } else if (rel.endsWith('.json')) {
    JSON.parse(buf.toString('utf8'));
    jsonCount++;
  }
}

// 2. Verify lossless player-atlas.json matches native untouched player-sheet.png
const atlasPath = path.join(pub, 'assets', 'sprites', 'characters', 'player-atlas.json');
const sheetPath = path.join(pub, 'assets', 'sprites', 'characters', 'player-sheet.png');
const sheetBuf = fs.readFileSync(sheetPath);
const nativeW = sheetBuf.readUInt32BE(16);
const nativeH = sheetBuf.readUInt32BE(20);
const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
assert.equal(atlas.width, nativeW, 'Atlas width must match native player-sheet.png width');
assert.equal(atlas.height, nativeH, 'Atlas height must match native player-sheet.png height');
assert.equal(atlas.rowCount, 8, 'Expected 8 animation rows in player-atlas.json');
assert.deepEqual(
  atlas.rows.map((r) => r.length),
  [9, 10, 10, 10, 9, 10, 9, 9],
  'Unexpected frame counts per row in player-atlas.json'
);

// 3. Verify dynamic 3-drawer cabinet scaling invariant
const calcCabinets = (n) => {
  const cabinetCount = Math.max(1, Math.ceil(n / 3));
  const totalSlots = cabinetCount * 3;
  return { cabinetCount, totalSlots, emptySlots: Math.max(0, totalSlots - n) };
};
assert.deepEqual(calcCabinets(3), { cabinetCount: 1, totalSlots: 3, emptySlots: 0 });
assert.deepEqual(calcCabinets(5), { cabinetCount: 2, totalSlots: 6, emptySlots: 1 });
assert.deepEqual(calcCabinets(6), { cabinetCount: 2, totalSlots: 6, emptySlots: 0 });
assert.deepEqual(calcCabinets(10), { cabinetCount: 4, totalSlots: 12, emptySlots: 2 });

// 4. Critical sprite dimensions. The pipeline has two generators (sprites-room.mjs
//    for room/props, generate-cabinet-and-ui.mjs + update-wall-portrait.mjs for the
//    cabinet variants, [E] badge, shadow, and wall portrait) — these assertions pin
//    the committed art to the sizes the engine and zone data actually require, so
//    any regenerator drift fails CI instead of silently degrading the room.
function expectDims(rel, expectedW, expectedH) {
  const buf = fs.readFileSync(path.join(pub, 'assets', rel));
  const gotW = buf.readUInt32BE(16);
  const gotH = buf.readUInt32BE(20);
  assert.equal(gotW, expectedW, `${rel}: expected width ${expectedW}px, found ${gotW}px`);
  assert.equal(gotH, expectedH, `${rel}: expected height ${expectedH}px, found ${gotH}px`);
}
expectDims('sprites/props/filing-cabinet.png', 20, 42);
expectDims('sprites/props/filing-cabinet-empty1.png', 20, 42);
expectDims('sprites/props/filing-cabinet-empty2.png', 20, 42);
expectDims('sprites/ui/interact-badge.png', 15, 14);
expectDims('sprites/ui/shadow-ellipse.png', 24, 8);
expectDims('sprites/props/wall-portrait-frame.png', 66, 78);
expectDims('sprites/minchu/minchu-sheet.png', 1536, 1344);

console.log(
  `[verify-assets] PASS: ${assetPaths.size} assets (${pngCount} PNG, ${jpgCount} JPEG, ${webpCount} WebP, ${jsonCount} JSON) · player-sheet ${nativeW}x${nativeH} intact · 7 critical sprite dims verified · 0 unguarded external links.`
);
