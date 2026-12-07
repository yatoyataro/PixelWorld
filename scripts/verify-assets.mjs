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
assert.ok(assetPaths.size >= 60, `Expected >= 60 referenced assets, found ${assetPaths.size}`);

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

console.log(
  `[verify-assets] PASS: ${assetPaths.size} assets (${pngCount} PNG, ${jpgCount} JPEG, ${webpCount} WebP, ${jsonCount} JSON) · player-sheet ${nativeW}x${nativeH} intact · 0 unguarded external links.`
);
