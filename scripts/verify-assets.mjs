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
// Current count: 132+ (includes upgraded open curtains + 18 new MAL manhwa covers).
assert.ok(assetPaths.size >= 132, `Expected >= 132 referenced assets, found ${assetPaths.size}`);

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

// 3. Verify dynamic 3-drawer cabinet scaling invariant directly against src/data/projects.ts
const projectsSrc = fs.readFileSync(path.join(srcDir, 'data', 'projects.ts'), 'utf8');
const drawersMatch = projectsSrc.match(/export const DRAWERS_PER_CABINET\s*=\s*(\d+)/);
assert.ok(drawersMatch, 'Could not find DRAWERS_PER_CABINET in src/data/projects.ts');
const drawersPerCabinet = Number(drawersMatch[1]);
assert.equal(drawersPerCabinet, 3, 'DRAWERS_PER_CABINET invariant must stay 3');
const layoutFnMatch = projectsSrc.match(
  /export function getCabinetLayout\([^)]*\)[^{]*(\{[\s\S]*?\n\})/
);
assert.ok(layoutFnMatch, 'Could not find getCabinetLayout() in src/data/projects.ts');
const getCabinetLayout = new Function(
  'DRAWERS_PER_CABINET',
  'projectCount',
  layoutFnMatch[1]
).bind(null, drawersPerCabinet);
assert.deepEqual(getCabinetLayout(3), { cabinetCount: 1, totalSlots: 3, emptySlots: 0 });
assert.deepEqual(getCabinetLayout(5), { cabinetCount: 2, totalSlots: 6, emptySlots: 1 });
assert.deepEqual(getCabinetLayout(6), { cabinetCount: 2, totalSlots: 6, emptySlots: 0 });
assert.deepEqual(getCabinetLayout(10), { cabinetCount: 4, totalSlots: 12, emptySlots: 2 });

// 4. Critical sprite & animated sheet dimensions. The pipeline has two generators
//    (sprites-room.mjs for room/props, generate-cabinet-and-ui.mjs +
//    update-wall-portrait.mjs for cabinet variants, [E] badge, shadow, wall portrait)
//    — these assertions pin committed art to the sizes the engine & zone data require.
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
expectDims('sprites/ui/loading-chase.png', 192, 72);
expectDims('sprites/props/wall-portrait-frame.png', 66, 78);
expectDims('sprites/minchu/minchu-sheet.png', 1536, 1344);
expectDims('sprites/props/koorui-monitor-sheet.png', 138, 34);
expectDims('sprites/props/pc-tower-sheet.png', 56, 38);
expectDims('sprites/props/pothos-plant-sheet.png', 48, 28);
expectDims('sprites/props/speaker-router-sheet.png', 52, 36);
expectDims('sprites/props/stand-fan-sheet.png', 72, 48);
expectDims('sprites/room/poinsettia-curtains.png', 52, 96);
expectDims('sprites/room/poinsettia-curtains-open.png', 52, 96);
expectDims('ui/desktop-wallpaper.png', 320, 180);
expectDims('games/minchu-run/hero-yato-minchu.png', 512, 192);
expectDims('games/minchu-run/princess-heaven.png', 384, 96);
expectDims('games/minchu-run/terrain-biomes.png', 256, 576);
expectDims('games/minchu-run/creatures-biomes.png', 800, 720);
expectDims('games/minchu-run/fx-projectiles-pickups.png', 256, 160);
expectDims('games/minchu-run/tiles-ground.png', 576, 96);
expectDims('games/minchu-snake/snake-atlas.png', 256, 160);

console.log(
  `[verify-assets] PASS: ${assetPaths.size} assets (${pngCount} PNG, ${jpgCount} JPEG, ${webpCount} WebP, ${jsonCount} JSON) · player-sheet ${nativeW}x${nativeH} intact · 23 critical sprite dims verified · 0 unguarded external links.`
);
