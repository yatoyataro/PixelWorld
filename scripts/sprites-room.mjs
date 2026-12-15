import path from 'node:path';
import { PixelCanvas } from './pixel-canvas.mjs';

const OUT = '#181322';
const OUT_WARM = '#2d2138';

// 1. Room Plaster Wall (64x64 tileable)
function makeWallPlaster(dir) {
  const c = new PixelCanvas(64, 64);
  c.fillRect(0, 0, 64, 64, '#dfd8cf');
  // Subtle warm-to-cool plaster texture patches
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const h = ((x * 37 + y * 91) ^ (x * 13)) & 31;
      if (h === 0 || h === 7) c.set(x, y, '#d5cdc3');
      else if (h === 15) c.set(x, y, '#e8e2da');
    }
  }
  // Subtle horizontal plaster seam / top & bottom light falloff
  c.ditherRect(0, 0, 64, 6, '#cec5bb', '#dfd8cf', 0.5);
  c.fillRect(0, 58, 64, 6, '#c7beb4');
  c.fillRect(0, 57, 64, 1, '#b5aba2');
  c.fillRect(0, 62, 64, 2, '#9c928c');
  c.save(path.join(dir, 'room/wall-plaster.png'));
}

// 2. Floor Tiles (64x64 tileable = 2x2 glossy cream ceramic tiles)
function makeFloorTiles(dir) {
  const c = new PixelCanvas(64, 64);
  c.fillRect(0, 0, 64, 64, '#dcd1c2');
  const tileCoords = [
    [0, 0, '#e3d9ca'],
    [32, 0, '#dfd4c5'],
    [0, 32, '#ded3c4'],
    [32, 32, '#e4dacb'],
  ];
  for (const [tx, ty, base] of tileCoords) {
    c.fillRect(tx, ty, 32, 32, base);
    // Crisp bevel highlight & shadow
    c.fillRect(tx + 1, ty + 1, 30, 1, '#efe7db');
    c.fillRect(tx + 1, ty + 1, 1, 30, '#ebe2d5');
    // Subtle diagonal ceramic gloss reflection
    for (let i = 0; i < 10; i++) {
      c.set(tx + 5 + i, ty + 14 - i, '#f4ede2');
      c.set(tx + 6 + i, ty + 14 - i, '#ece4d7');
    }
    // Grout lines (cool taupe-violet shadow)
    c.fillRect(tx, ty + 31, 32, 1, '#b1a39a');
    c.fillRect(tx + 31, ty, 1, 32, '#b1a39a');
  }
  c.save(path.join(dir, 'room/floor-tiles.png'));
}

// 3. Dark-Framed Sliding Glass Door (96x92)
function makeSlidingGlassDoor(dir) {
  const c = new PixelCanvas(96, 92);
  // Dark interior behind glass
  c.shadedRect(4, 4, 88, 84, ['#1b1724', '#241e2e', '#2d2536', '#211b29']);

  // Left glass pane interior: red/black plaid mattress leaning + cozy dim floor + cat hideout!
  c.fillRect(10, 66, 36, 20, '#3a313c'); // outer tiled floor through glass
  // Leaning red-white-black plaid mattress
  for (let y = 26; y < 74; y++) {
    for (let x = 18; x < 43; x++) {
      const gx = (x + Math.floor(y * 0.12)) % 4;
      const gy = y % 4;
      let col = '#4a212b';
      if (gx === 0 && gy === 0) col = '#8c4b4e';
      else if (gx === 0 || gy === 0) col = '#6b2833';
      else if (gx === 2 && gy === 2) col = '#2a1824';
      c.set(x, y, col);
    }
  }
  c.strokeRect(18, 26, 25, 48, '#261522');

  // Round green/white rice-cooker cat hideout peeking in doorway gap (bottom-left!)
  c.fillRect(6, 73, 12, 13, '#8d969c');
  c.fillRect(7, 73, 10, 4, '#568d7a'); // mint inner rim
  c.fillRect(8, 75, 8, 2, '#3a6658');
  c.fillRect(6, 84, 12, 2, '#5c626e');

  // Right glass pane interior: warm wooden slatted cabinet + orange storage bags on top!
  // Orange bags on upper shelf
  c.fillRect(58, 12, 10, 14, '#c45b2d');
  c.fillRect(69, 11, 10, 15, '#d66c36');
  c.fillRect(60, 14, 6, 3, '#e89558');
  c.fillRect(71, 13, 6, 3, '#f0a666');
  // White woven basket next to bags
  c.ditherRect(48, 17, 10, 9, '#9e9284', '#7a6f66', 0.5);
  // Warm beige slatted cabinet behind desk
  c.fillRect(48, 27, 36, 56, '#7a685b');
  for (let y = 29; y < 82; y += 2) {
    c.fillRect(49, y, 34, 1, '#66554a');
  }
  // Tall cream drawer tower on far right of glass
  c.fillRect(80, 12, 12, 72, '#8b7f76');
  for (let y = 28; y < 80; y += 16) {
    c.fillRect(81, y, 10, 1, '#5e534d');
  }

  // Subtle translucent glass sheen diagonal streaks
  for (let i = 0; i < 40; i++) {
    c.set(12 + i, 12 + Math.floor(i * 1.4), '#c4d8e828');
    c.set(13 + i, 12 + Math.floor(i * 1.4), '#d8ebf820');
    c.set(52 + i, 18 + Math.floor(i * 1.3), '#c4d8e822');
  }

  // Heavy dark aluminum sliding glass frame & mullions
  const frameDark = '#15121d';
  const frameMid = '#282334';
  const frameHi = '#413a52';
  // Outer border
  c.fillRect(0, 0, 96, 5, frameMid);
  c.fillRect(0, 87, 96, 5, frameDark);
  c.fillRect(0, 0, 5, 92, frameMid);
  c.fillRect(91, 0, 5, 92, frameMid);
  // Center vertical sliding mullion
  c.fillRect(44, 4, 6, 84, frameMid);
  c.fillRect(45, 5, 1, 82, frameHi);
  // Inner door rail (slightly open gap on left!)
  c.fillRect(14, 4, 4, 84, frameMid);
  c.fillRect(15, 5, 1, 82, frameHi);
  // Silver recessed door handle
  c.fillRect(15, 38, 2, 10, '#8d92a6');
  c.fillRect(16, 40, 1, 6, '#cbd2e0');

  // Crisp inner shadow & outer bevel
  c.strokeRect(0, 0, 96, 92, OUT);
  c.fillRect(1, 1, 94, 1, frameHi);
  c.fillRect(1, 1, 1, 90, frameHi);

  c.save(path.join(dir, 'room/sliding-glass-door.png'));
}

// 4. Poinsettia Christmas Curtains — Closed & Open (52x96 each, rich pleated fabric + brass rod)
function drawCurtainRod(c) {
  // Walnut & brass rod with finials and hanging rings
  c.fillRect(2, 2, 48, 3, '#3b2824');
  c.fillRect(2, 2, 48, 1, '#7a5846');
  c.fillRect(0, 1, 3, 5, '#d4a64a'); // left brass finial
  c.fillRect(49, 1, 3, 5, '#d4a64a'); // right brass finial
  c.set(1, 2, '#fff0b8');
  c.set(50, 2, '#fff0b8');
  for (const rx of [6, 12, 18, 24, 30, 36, 42, 46]) {
    c.fillRect(rx, 4, 2, 2, '#c7973c');
  }
}

function drawPoinsettiaPattern(c, flowerSpots, isRedPanelFn) {
  const flower = [
    '..gg..',
    '.gRRg.',
    'gRYRRg',
    '.gRRg.',
    '..gg..',
  ];
  for (const [fx, fy] of flowerSpots) {
    const isRed = isRedPanelFn(fx);
    c.drawPattern(fx - 3, fy - 2, flower, {
      g: isRed ? '#225937' : '#2d7d47',
      R: isRed ? '#eb4b55' : '#cc2333',
      Y: '#f5c84c',
    });
  }
}

function makePoinsettiaCurtains(dir) {
  // --- CLOSED CURTAINS (52x96) ---
  const closed = new PixelCanvas(52, 96);
  drawCurtainRod(closed);

  // Left cream pleated panel (x: 3..25)
  for (let x = 3; x < 26; x++) {
    const fold = Math.sin((x - 3) * 0.62);
    const col = fold > 0.35 ? '#f5ece0' : fold < -0.35 ? '#c4b3a1' : '#e3d8c8';
    closed.fillRect(x, 6, 1, 86, col);
    // Top gather shadow
    closed.fillRect(x, 6, 1, 3, fold < 0 ? '#a89684' : '#d6c8b6');
  }
  // Center seam shadow between panels
  closed.fillRect(25, 6, 2, 86, '#4a1822');

  // Right crimson pleated velvet panel (x: 27..49)
  for (let x = 27; x < 49; x++) {
    const fold = Math.sin((x - 27) * 0.62);
    const col = fold > 0.35 ? '#e03442' : fold < -0.35 ? '#7a1524' : '#b52031';
    closed.fillRect(x, 6, 1, 86, col);
    closed.fillRect(x, 6, 1, 3, fold < 0 ? '#5c0e1b' : '#961928');
  }

  // Gold embroidered vertical trim along inner edges
  closed.fillRect(24, 6, 1, 86, '#e0b352');
  closed.fillRect(27, 6, 1, 86, '#e0b352');

  drawPoinsettiaPattern(
    closed,
    [
      [10, 16], [19, 28], [9, 44], [19, 58], [10, 74], [19, 84],
      [35, 20], [42, 36], [34, 52], [41, 68], [35, 82],
    ],
    (fx) => fx >= 27
  );

  // Scalloped hem & gold tassel fringe at bottom
  closed.fillRect(3, 90, 46, 2, '#5a1322');
  for (let x = 4; x < 48; x += 3) {
    closed.fillRect(x, 92, 2, 2, '#e0b352');
  }
  closed.applyOutline(OUT, OUT_WARM);
  closed.save(path.join(dir, 'room/poinsettia-curtains.png'));

  // --- OPEN CURTAINS WITH TRANSPARENT WINDOW OPENING (52x96) ---
  const open = new PixelCanvas(52, 96);
  drawCurtainRod(open);

  // Crisp interior wooden window frame & mullions around the central transparent panes
  open.fillRect(10, 7, 32, 3, '#ded5c8'); // top frame
  open.fillRect(10, 81, 32, 5, '#e8dfd2'); // window sill
  open.fillRect(10, 85, 32, 2, '#a39485'); // sill underside shadow
  open.fillRect(10, 7, 3, 76, '#ded5c8'); // left frame
  open.fillRect(39, 7, 3, 76, '#ded5c8'); // right frame
  // Center cross mullions (transparent panes let dynamic Time-of-Day sky shine through!)
  open.fillRect(25, 10, 2, 71, '#d6ccb8');
  open.fillRect(13, 44, 26, 2, '#d6ccb8');

  // Left cream panel swept & cinched back with gold tie-back at y=58
  for (let y = 6; y < 92; y++) {
    const distFromTie = Math.abs(y - 58);
    const width = y < 58
      ? Math.round(9 + (1 - y / 58) * 6) // wide at top (15px), cinched to 9px at tie
      : Math.round(9 + ((y - 58) / 34) * 5); // flares slightly at bottom (14px)
    for (let dx = 0; dx < width; dx++) {
      const x = 3 + dx;
      const fold = Math.sin(dx * 0.85 + y * 0.04);
      const col = fold > 0.3 ? '#f5ece0' : fold < -0.3 ? '#c2b09c' : '#e3d8c8';
      open.set(x, y, col);
    }
    // Inner gold trim along curved drape edge
    open.set(3 + width - 1, y, '#e0b352');
    if (distFromTie <= 1) {
      open.fillRect(3, y, width, 1, '#f0c451'); // golden tie-back sash
    }
  }

  // Right crimson panel swept & cinched back symmetrically
  for (let y = 6; y < 92; y++) {
    const distFromTie = Math.abs(y - 58);
    const width = y < 58
      ? Math.round(9 + (1 - y / 58) * 6)
      : Math.round(9 + ((y - 58) / 34) * 5);
    for (let dx = 0; dx < width; dx++) {
      const x = 48 - dx;
      const fold = Math.sin(dx * 0.85 + y * 0.04);
      const col = fold > 0.3 ? '#e03442' : fold < -0.3 ? '#7a1524' : '#b52031';
      open.set(x, y, col);
    }
    open.set(48 - width + 1, y, '#e0b352');
    if (distFromTie <= 1) {
      open.fillRect(49 - width, y, width, 1, '#f0c451');
    }
  }

  // Small poinsettia accents on the gathered side folds
  drawPoinsettiaPattern(
    open,
    [
      [9, 18], [8, 38], [8, 76],
      [42, 20], [43, 40], [43, 76],
    ],
    (fx) => fx >= 27
  );

  // Subtle gold tassels dangling from tie-backs
  open.fillRect(11, 60, 2, 5, '#f0c451');
  open.fillRect(39, 60, 2, 5, '#f0c451');
  open.applyOutline(OUT, OUT_WARM);
  open.save(path.join(dir, 'room/poinsettia-curtains-open.png'));
}

// 5. Wall Outlet + Cute Stickers (28x28)
function makeWallOutletStickers(dir) {
  const c = new PixelCanvas(28, 28);
  // White rectangular outlet plate
  c.fillRect(4, 8, 12, 8, '#ebe5dc');
  c.strokeRect(4, 8, 12, 8, '#8d827a');
  // Plugged white adapter + black cord
  c.fillRect(2, 9, 6, 6, '#f4f1ec');
  c.strokeRect(2, 9, 6, 6, '#756b65');
  c.fillRect(4, 11, 2, 2, '#9fa5b0');
  c.fillRect(10, 10, 3, 4, '#292433'); // black plug
  // Hanging white cord
  c.line(11, 14, 10, 27, '#e5e0d8');
  c.line(12, 14, 11, 27, '#b5ada5');
  // Cute Cinnamoroll / Sanrio pixel stickers climbing the right side!
  const sticker1 = [
    '.ww..ww.',
    'wwwwwwww',
    '.wkwkw..',
    '..pppp..',
  ];
  c.drawPattern(16, 4, sticker1, { w: '#ffffff', k: '#2b2438', p: '#e85a6f' });
  const sticker2 = [
    '.rr..',
    'rwwrr',
    '.rrr.',
  ];
  c.drawPattern(18, 12, sticker2, { r: '#d93d4e', w: '#fff5e8' });
  c.save(path.join(dir, 'room/wall-outlet-stickers.png'));
}

// 6. Pink Stand Fan (3-frame animated sheet: 72x48 = 3 x 24x48)
function makeStandFan(dir) {
  const sheet = new PixelCanvas(72, 48);
  for (let f = 0; f < 3; f++) {
    const c = new PixelCanvas(24, 48);
    // Oval red-trimmed floor rug mat underneath
    c.fillEllipse(12, 43, 10, 4, '#b82a38');
    c.fillEllipse(12, 43, 8, 3, '#e6dfd5');
    c.fillEllipse(12, 43, 6, 2, '#d5cdc2');
    // Curved black tripod legs
    c.line(12, 36, 5, 42, '#1f1c2b');
    c.line(12, 37, 6, 42, '#353147');
    c.line(12, 36, 19, 42, '#1f1c2b');
    c.line(12, 37, 18, 42, '#353147');
    c.fillRect(11, 36, 2, 7, '#1f1c2b');
    // White vertical pole + black collar
    c.fillRect(10, 18, 4, 19, '#ede7df');
    c.fillRect(10, 18, 1, 19, '#ffffff');
    c.fillRect(13, 18, 1, 19, '#b5aca4');
    c.fillRect(10, 22, 4, 3, '#262133');
    // Pink motor cap & spinning pink translucent blade disc!
    c.fillEllipse(12, 12, 9, 9, f === 1 ? '#e38ca6a8' : '#d97b9898');
    c.fillEllipse(12, 12, 7, 7, '#f2a5bc90');
    // Spinning blade highlight streaks rotating by frame
    const angles = [f * 1.05, f * 1.05 + 2.1, f * 1.05 + 4.2];
    for (const a of angles) {
      const bx = Math.round(12 + Math.cos(a) * 6);
      const by = Math.round(12 + Math.sin(a) * 6);
      c.line(12, 12, bx, by, '#ffd1e0d0');
    }
    // Pink hub center
    c.fillEllipse(12, 12, 3, 3, '#e85b86');
    c.fillRect(11, 11, 2, 2, '#ffa8c4');
    c.applyOutline(OUT, OUT_WARM);
    sheet.blit(c, f * 24, 0);
  }
  sheet.save(path.join(dir, 'props/stand-fan-sheet.png'));
}

// 7. Cat Bowl (20x14)
function makeCatBowl(dir) {
  const c = new PixelCanvas(20, 14);
  // Food bowl (mint green)
  c.fillRect(2, 6, 8, 5, '#4c9982');
  c.fillRect(3, 5, 6, 2, '#7bc7ad');
  c.fillRect(3, 6, 6, 2, '#7d4b32'); // kibble
  c.set(5, 6, '#a66d49');
  c.set(7, 6, '#a66d49');
  // Water bowl (cream/cyan)
  c.fillRect(11, 7, 7, 4, '#d9d2c7');
  c.fillRect(12, 7, 5, 2, '#6ec5e0');
  c.set(13, 7, '#b5ecfa');
  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/cat-bowl.png'));
}

// 8. Holiday Side Table (44x40) — festive red/orange cloth w/ snowflakes, stockings, candy + wooden drawer!
function makeHolidaySideTable(dir) {
  const c = new PixelCanvas(44, 40);
  // Dark wood base & drawer peeking bottom-right
  c.fillRect(4, 24, 36, 14, '#472a23');
  c.fillRect(6, 35, 32, 3, '#2d1916');
  // Wooden drawer front on right side
  c.fillRect(24, 25, 16, 10, '#5e382d');
  c.strokeRect(24, 25, 16, 10, '#361d18');
  c.fillRect(30, 29, 4, 2, '#d4a659'); // brass handle

  // Festive red-orange holiday tablecloth draping over table
  c.shadedRect(2, 4, 40, 23, ['#f25735', '#e3422b', '#c92e25', '#a62023']);
  // Top surface highlight
  c.fillRect(3, 4, 38, 4, '#ff734a');
  c.fillRect(3, 8, 38, 1, '#c92e25');
  // Left hanging drape fold
  c.shadedRect(2, 8, 18, 25, ['#e6442c', '#cc2e26', '#a81f23']);
  // Scalloped hem
  for (let x = 3; x < 41; x += 4) {
    c.fillRect(x, 26, 2, 2, '#a62023');
  }
  // White pixel snowflake on left drape
  const flake = [
    '..w..',
    'w.w.w',
    '.www.',
    'w.w.w',
    '..w..',
  ];
  c.drawPattern(7, 14, flake, { w: '#fff4e6' });
  // Yellow stocking motif
  const sock = [
    '.ww',
    '.yy',
    'yyy',
  ];
  c.drawPattern(4, 24, sock, { w: '#fff4e6', y: '#f2c14e' });
  // Wrapped candy motif
  const candy = [
    'p..p',
    'pppp',
    'p..p',
  ];
  c.drawPattern(14, 18, candy, { p: '#f5b878' });
  // Gift box motif on right
  c.fillRect(28, 12, 7, 6, '#e8c48e');
  c.fillRect(31, 12, 1, 6, '#c92e25');
  c.fillRect(28, 15, 7, 1, '#c92e25');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/holiday-side-table.png'));
}

// 9. Potted Pothos Plant (2-frame gentle sway: 48x28 = 2 x 24x28)
function makePothosPlant(dir) {
  const sheet = new PixelCanvas(48, 28);
  for (let f = 0; f < 2; f++) {
    const c = new PixelCanvas(24, 28);
    // White rounded ceramic planter
    c.fillEllipse(9, 21, 6, 5, '#e8e2db');
    c.fillEllipse(8, 20, 4, 3, '#f7f3ee');
    c.fillRect(5, 24, 8, 2, '#b8aea6');
    // Silver cylindrical inner jar
    c.fillRect(7, 13, 4, 7, '#a7aeb8');
    c.fillRect(8, 13, 1, 7, '#dde3ec');
    // Trailing pothos vine & heart-shaped leaves (sway 1px on frame 1)
    const dx = f === 1 ? 1 : 0;
    c.line(9, 13, 9 + dx, 8, '#3f7d3a');
    c.line(9 + dx, 10, 17 + dx, 7, '#4c9442');
    c.line(17 + dx, 7, 21, 11 + dx, '#3f7d3a');
    // Leaves (bright lime-green + warm yellow variegated leaf!)
    c.fillEllipse(5 + dx, 10, 3, 2, '#62ad44');
    c.fillEllipse(10 + dx, 7, 3, 3, '#c9b33e'); // yellow/brown variegated leaf from photo!
    c.fillEllipse(15 + dx, 5, 3, 2, '#78c452');
    c.fillEllipse(19 + dx, 9, 3, 2, '#579e3e');
    c.set(15 + dx, 4, '#a8e070');
    c.applyOutline(OUT, OUT_WARM);
    sheet.blit(c, f * 24, 0);
  }
  sheet.save(path.join(dir, 'props/pothos-plant-sheet.png'));
}

// 10. Tilted Tablet/Monitor + Monogrammed Wallet + Green Bear + Wooden Dish (32x24)
function makeTabletAndClutter(dir) {
  const c = new PixelCanvas(32, 24);
  // Cute green bear figurine peeking behind tablet!
  c.fillEllipse(26, 11, 3, 3, '#4ab83b');
  c.fillEllipse(26, 16, 4, 4, '#3a9c2e');
  c.set(24, 8, '#66d455');
  c.set(28, 8, '#66d455');

  // Black-and-gold monogrammed wallet on left
  c.fillRect(1, 16, 8, 6, '#261f29');
  c.strokeRect(1, 16, 8, 6, '#a88342');
  c.set(4, 19, '#e8c468');
  c.set(6, 18, '#c2994a');

  // Tilted portable monitor / tablet displaying anime warrior art (pink/yellow/cyan!)
  c.fillRect(10, 4, 18, 14, '#1b1824'); // bezel
  c.fillRect(12, 6, 14, 10, '#f29eb6'); // pink background from photo!
  c.fillRect(12, 6, 6, 10, '#f0dc7a'); // yellow diagonal left side
  // Blue-clad anime character silhouette in center of tablet screen
  c.fillRect(17, 7, 4, 3, '#2c2f59'); // dark hair
  c.fillRect(16, 10, 6, 5, '#3b9be8'); // blue outfit
  c.line(15, 13, 22, 9, '#ffffff'); // katana slash highlight
  // Grey folding tablet stand base + wooden trinket dish
  c.fillRect(11, 18, 17, 4, '#6e6d75');
  c.fillRect(12, 18, 15, 1, '#929199');
  c.fillEllipse(24, 19, 3, 2, '#9c6844'); // wooden trinket dish
  c.set(24, 19, '#d6a47a');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/tablet-clutter.png'));
}

// 11. Main Red-Cloth Desk Front & Top (68x36)
function makeMainDesk(dir) {
  const c = new PixelCanvas(68, 36);
  // Dark table legs & under-desk shadow
  c.fillRect(5, 22, 4, 13, '#26181c');
  c.fillRect(59, 22, 4, 13, '#26181c');
  c.fillRect(9, 23, 50, 7, '#1d1420'); // dark cavity under desk

  // Draped crimson red felt desk cloth with natural corner hangs & soft folds
  c.shadedRect(2, 2, 64, 21, ['#e32d3b', '#cc202f', '#ad1828', '#8c1222']);
  // Top felt edge highlight
  c.fillRect(3, 2, 62, 3, '#f0434f');
  c.ditherRect(3, 5, 62, 4, '#e32d3b', '#cc202f', 0.5);
  // Draped fabric corners hanging lower on left & right
  c.shadedRect(2, 16, 10, 12, ['#cc202f', '#a81626', '#7d0f1e']);
  c.shadedRect(56, 16, 10, 13, ['#cc202f', '#a81626', '#7d0f1e']);
  // Subtle vertical cloth fold shadows
  for (const fx of [16, 30, 46]) {
    c.fillRect(fx, 8, 2, 14, '#9e1524');
    c.fillRect(fx + 2, 8, 1, 13, '#d92938');
  }
  // Black whipped stitch border along bottom edge (visible in photos!)
  for (let x = 3; x < 65; x += 2) {
    c.set(x, 22, '#241521');
  }
  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/main-desk.png'));
}

// 12. KOORUI Monitor (3-frame animated terminal/IDE shimmer: 138x34 = 3 x 46x34)
function makeKooruiMonitor(dir) {
  const sheet = new PixelCanvas(138, 34);
  for (let f = 0; f < 3; f++) {
    const c = new PixelCanvas(46, 34);
    // Stand neck & base
    c.fillRect(20, 27, 6, 5, '#1d1b26');
    c.fillRect(14, 31, 18, 2, '#2a2736');
    c.fillRect(15, 31, 16, 1, '#443f54');
    // Outer bezel
    c.fillRect(2, 2, 42, 26, '#1a1824');
    c.fillRect(3, 3, 40, 1, '#343045');
    // Tiny KOORUI silver badge on bottom chin
    c.fillRect(20, 26, 6, 1, '#6f7387');
    // Glowing dark IDE + terminal screen!
    c.fillRect(4, 4, 38, 21, '#202436');
    // Left IDE sidebar
    c.fillRect(4, 4, 8, 21, '#181b2b');
    for (let y = 6; y < 22; y += 3) {
      c.fillRect(5, y, 5, 1, y === 9 ? '#5ce1e6' : '#535c7d');
    }
    // Embedded terminal pane inside monitor
    c.fillRect(14, 6, 26, 15, '#121524');
    c.strokeRect(14, 6, 26, 15, '#3b4363');
    // Terminal title bar dots
    c.set(16, 7, '#ff5f6d');
    c.set(18, 7, '#ffc857');
    c.set(20, 7, '#57e389');
    // Glowing pixel code/terminal lines
    c.fillRect(16, 10, 12, 1, '#5ce1e6');
    c.fillRect(16, 12, 18, 1, '#a9b8e8');
    c.fillRect(16, 14, 14, 1, '#7cf29c');
    c.fillRect(16, 16, 9, 1, '#f7c96b');
    // Blinking terminal cursor on frames 0 & 2!
    if (f !== 1) {
      c.fillRect(26, 16, 2, 2, '#78f5ff');
    }
    // Subtle diagonal CRT/LCD shimmer bar shifting per frame
    const sx = 6 + f * 12;
    for (let i = 0; i < 14; i++) {
      c.set(sx + Math.floor(i * 0.5), 5 + i, '#8ce8ff22');
    }
    // Power LED bottom-right
    c.set(41, 26, f === 2 ? '#5ce1e6' : '#35a3b0');

    c.applyOutline(OUT, OUT_WARM);
    sheet.blit(c, f * 46, 0);
  }
  sheet.save(path.join(dir, 'props/koorui-monitor-sheet.png'));
}

// 13. Beige Vintage Speaker + Red Cutout Pen Holder + Yellow Chick Clip (22x34)
function makeBeigeSpeakerPens(dir) {
  const c = new PixelCanvas(22, 34);
  // Vintage beige speaker body
  c.fillRect(3, 14, 14, 19, '#d6bf96');
  c.fillRect(3, 14, 2, 19, '#ebdab7');
  c.fillRect(15, 14, 2, 19, '#a68d67');
  // Perforated speaker mesh grill (dithered!)
  c.ditherRect(6, 16, 9, 15, '#c2aa82', '#947e5c', 0.5);
  // Red cutout pen cup sitting on top of speaker!
  c.fillRect(5, 5, 10, 9, '#de2c35');
  c.fillRect(6, 6, 8, 7, '#f24949');
  // Cutout lattice pattern dots
  for (let y = 7; y < 13; y += 2) {
    for (let x = 7; x < 14; x += 2) {
      c.set(x, y, '#a31a26');
    }
  }
  // Pens, markers & USB cable sticking out of cup
  c.line(7, 5, 6, 1, '#262133'); // black marker
  c.line(9, 5, 9, 1, '#f2f0eb'); // white/blue marker
  c.set(9, 2, '#3266cc');
  c.line(12, 5, 14, 0, '#e33b42'); // red pencil
  c.line(13, 5, 18, 3, '#1e1b29'); // USB cord sticking right
  // Cute yellow chick plush clipped on left rim of red cup!
  c.fillEllipse(3, 7, 2, 2, '#f5d245');
  c.set(2, 6, '#241e29'); // eye
  c.set(1, 7, '#f0742e'); // beak

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/beige-speaker-pens.png'));
}

// 14. Desk Peripherals Row (Ajazz cyan-lit keyboard, glasses, blue-capped mic, green WM mousepad, RGB mouse, water glass) (60x20)
function makeDeskPeripherals(dir) {
  const c = new PixelCanvas(60, 20);

  // Eyeglasses & gold chain on far left
  c.strokeRect(2, 11, 4, 4, '#413b4f');
  c.strokeRect(7, 11, 4, 4, '#413b4f');
  c.set(6, 12, '#413b4f');
  c.set(3, 12, '#9ce8ff'); // lens glint
  c.set(8, 12, '#9ce8ff');
  c.fillRect(4, 9, 4, 1, '#e6be53'); // gold chain

  // White Ajazz mechanical keyboard with cyan RGB underglow!
  c.fillRect(14, 9, 25, 8, '#e3e8f0');
  c.fillRect(14, 16, 25, 1, '#8590a6');
  // Cyan backlight peeking between white keycaps
  c.fillRect(15, 10, 23, 5, '#59e3f2');
  for (let y = 10; y <= 14; y += 2) {
    for (let x = 15; x <= 36; x += 2) {
      c.set(x, y, '#f5f8fc');
    }
  }
  // Cute pink/white cat artisan keycap on Esc & Enter!
  c.fillRect(15, 9, 2, 2, '#fff5f8');
  c.fillRect(32, 12, 2, 2, '#ffbad2');

  // Standing desk mic with navy-blue knit windscreen + green LED + white cup base!
  c.fillRect(19, 13, 6, 5, '#e8eef5'); // white mug base
  c.fillRect(19, 13, 6, 1, '#262333'); // black stand plate
  c.fillRect(21, 9, 3, 4, '#242130'); // mic body
  c.set(22, 10, '#5ef284'); // glowing green mic LED!
  c.set(21, 12, '#f5d9d9'); // cute cat sticker
  c.fillRect(20, 3, 5, 6, '#26386b'); // navy-blue knit windscreen
  c.ditherRect(20, 3, 5, 5, '#26386b', '#3b5394', 0.5);

  // Bose mini black speaker behind glass
  c.fillRect(41, 4, 6, 5, '#24222e');
  c.fillRect(42, 5, 4, 3, '#383447');

  // Clear ribbed water glass (half full!)
  c.fillRect(49, 2, 5, 8, '#b5d2e3a0');
  c.fillRect(50, 5, 3, 4, '#7ac6e8b8');
  c.set(50, 3, '#ffffff');
  c.strokeRect(49, 2, 5, 8, '#778da3');

  // Green WM mousepad + RGB mouse!
  c.fillRect(41, 11, 17, 8, '#267848');
  c.fillRect(42, 12, 15, 6, '#2f8f56');
  // Yellow/white printed text lines on mousepad
  c.fillRect(43, 15, 5, 1, '#f2cc4b');
  c.fillRect(44, 17, 7, 1, '#e8f0e4');
  // Black mouse with glowing lime/warm RGB palm spot
  c.fillRect(47, 12, 5, 5, '#1d1b26');
  c.fillRect(48, 13, 3, 3, '#b8f556');
  c.set(49, 14, '#fff27a');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/desk-peripherals.png'));
}

// 15. White PC Tower w/ Glass Panel, Warm Internal GPU Glow & Chibi Stickers (2-frame: 56x38)
function makePcTower(dir) {
  const sheet = new PixelCanvas(56, 38);
  for (let f = 0; f < 2; f++) {
    const c = new PixelCanvas(28, 38);
    // White chassis frame
    c.fillRect(2, 2, 24, 34, '#e6e8ed');
    c.fillRect(2, 2, 24, 3, '#f7f8fa');
    c.fillRect(21, 2, 5, 34, '#d0d4de'); // front right bevel
    // Front black mesh panel (right edge)
    c.fillRect(22, 6, 3, 28, '#211f2b');
    // Power & status LEDs on top-front
    c.set(23, 4, '#5ce1e6');
    c.set(24, 4, f === 0 ? '#ff6b57' : '#7a2c2c');

    // Dark tempered glass side window showing glowing hardware!
    c.fillRect(4, 6, 16, 26, '#171622');
    // Rear exhaust fan (spins subtly between frames)
    c.fillEllipse(8, 12, 3, 3, '#2d2b3b');
    c.set(8, 12, '#696680');
    if (f === 0) {
      c.set(8, 10, '#8d8aa6');
      c.set(8, 14, '#8d8aa6');
    } else {
      c.set(6, 12, '#8d8aa6');
      c.set(10, 12, '#8d8aa6');
    }
    // Motherboard & warm amber/orange GPU LED glow inside!
    c.fillRect(7, 21, 10, 4, '#2b2838');
    c.fillRect(8, 22, 8, 1, f === 0 ? '#ff8533' : '#ffa64d');
    c.set(13, 18, '#ff5938');
    // Subtle diagonal glass highlight
    c.line(5, 14, 12, 7, '#a8c2db2e');

    // Vertical column of cute chibi stickers along the right edge of glass!
    // 1. Girl sticker
    c.fillRect(16, 9, 3, 4, '#f7d5b5');
    c.fillRect(16, 8, 3, 2, '#995c38');
    // 2. Qiqi purple chibi sticker
    c.fillRect(16, 14, 3, 4, '#8e6bd6');
    c.set(17, 15, '#fff4e6');
    // 3. Guoba orange bear sticker
    c.fillRect(16, 19, 3, 4, '#e68c32');
    c.set(17, 20, '#ffde7d');
    // 4. Green frog sticker
    c.fillRect(16, 25, 3, 3, '#63c46b');

    c.applyOutline(OUT, OUT_WARM);
    sheet.blit(c, f * 28, 0);
  }
  sheet.save(path.join(dir, 'props/pc-tower-sheet.png'));
}

// 16. Black LG Speaker + Cream Wi-Fi Router on top (2-frame LED blink: 52x36)
function makeSpeakerRouter(dir) {
  const sheet = new PixelCanvas(52, 36);
  for (let f = 0; f < 2; f++) {
    const c = new PixelCanvas(26, 36);
    // Wi-Fi router dual white antennas reaching up
    c.fillRect(6, 1, 2, 10, '#e3d9c5');
    c.fillRect(19, 1, 2, 10, '#e3d9c5');
    c.set(6, 1, '#fff8eb');
    c.set(19, 1, '#fff8eb');
    // Cream Wi-Fi router box
    c.fillRect(5, 9, 16, 5, '#e8decb');
    c.fillRect(6, 10, 14, 2, '#f5eedf');
    c.fillRect(6, 12, 14, 1, '#b5a894');
    // Blinking green router LEDs!
    c.set(8, 11, '#59f284');
    c.set(10, 11, f === 0 ? '#59f284' : '#2c7844');
    c.set(12, 11, f === 1 ? '#59f284' : '#2c7844');

    // Matte black LG boombox speaker below router
    c.fillRect(4, 14, 18, 20, '#1e1c26');
    c.fillRect(5, 15, 16, 18, '#282533');
    // Tiny cyan "PORTABLE" LED text display
    c.fillRect(9, 16, 8, 2, '#10121c');
    c.fillRect(10, 16, 6, 1, '#8ce8ff');
    // Glowing crimson circular volume dial!
    c.fillEllipse(14, 24, 5, 5, f === 0 ? '#e32b3b' : '#ff4757');
    c.fillEllipse(14, 24, 3, 3, '#c7ccd6');
    c.fillEllipse(14, 24, 2, 2, '#9197a6');
    // Red side accent button
    c.fillRect(6, 22, 2, 4, '#d92b3a');

    c.applyOutline(OUT, OUT_WARM);
    sheet.blit(c, f * 26, 0);
  }
  sheet.save(path.join(dir, 'props/speaker-router-sheet.png'));
}

// 17. Floral Side Stand + Cardboard Box (26x30)
function makeFloralStand(dir) {
  const c = new PixelCanvas(26, 30);
  // Brown cardboard box tucked underneath
  c.fillRect(10, 17, 14, 11, '#9e744c');
  c.fillRect(11, 18, 12, 9, '#b5885c');
  c.fillRect(15, 20, 4, 2, '#473021'); // handle cutout
  // Small wooden stand with pink floral cloth
  c.fillRect(2, 14, 3, 14, '#472a23');
  c.fillRect(16, 14, 3, 14, '#472a23');
  c.fillRect(2, 10, 17, 6, '#5e382d');
  // Pink floral cloth top
  c.fillRect(1, 8, 19, 5, '#e8829a');
  c.set(5, 9, '#fff2f5');
  c.set(12, 10, '#fff2f5');
  c.set(15, 9, '#c74868');
  // Small white box + purple mini hand fan on top
  c.fillRect(4, 4, 5, 4, '#ebe8e1');
  c.fillRect(5, 5, 3, 1, '#4c9982');
  c.fillRect(12, 3, 4, 5, '#686475');
  c.fillEllipse(14, 4, 2, 2, '#c94be0');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/floral-stand.png'));
}

// 18. Foreground Low Black Folding Lap-Table + Open Laptop + Slippers (44x28)
function makeLapTable(dir) {
  const c = new PixelCanvas(44, 28);
  // Dark grey slippers on floor beside table!
  c.fillEllipse(35, 24, 4, 2, '#4a4752');
  c.fillEllipse(35, 23, 2, 1, '#787482');
  c.fillEllipse(39, 25, 3, 2, '#3a3842');

  // White U-shaped folding legs with black rubber feet
  c.line(7, 17, 4, 25, '#e6e8ed');
  c.line(8, 17, 5, 25, '#c4c9d4');
  c.fillRect(3, 24, 3, 2, '#1a1824');
  c.line(30, 17, 33, 25, '#e6e8ed');
  c.line(29, 17, 32, 25, '#c4c9d4');
  c.fillRect(31, 24, 3, 2, '#1a1824');

  // Black wood-grain table top + cup holder cutout
  c.fillRect(4, 13, 30, 5, '#2b2b36');
  c.fillRect(5, 14, 28, 3, '#3c3d4a');
  c.fillRect(28, 14, 4, 2, '#14141c'); // cup holder

  // Open black laptop with grey silicone keyboard cover!
  c.fillRect(8, 2, 18, 11, '#1a1924'); // screen lid
  c.fillRect(9, 3, 16, 9, '#242736'); // dark reflective screen
  c.line(10, 10, 16, 4, '#4e567340');
  c.fillRect(7, 13, 20, 3, '#22212e'); // laptop base
  c.fillRect(9, 13, 14, 2, '#9ca3b0'); // light grey keyboard cover

  // Charger cable & crumpled snack paper bag tucked by left leg
  c.line(7, 15, 2, 19, '#1c1a26');
  c.fillRect(1, 20, 4, 5, '#c79a6b');
  c.fillRect(2, 21, 2, 2, '#e0b889');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/lap-table.png'));
}

// 19. Bulky Red/Charcoal Fabric Armchair + Mickey & Floral Pillows (50x44)
function makeRedArmchair(dir) {
  const c = new PixelCanvas(50, 44);
  // Charcoal dark-grey lower plinth & back panel (matching reference photos!)
  c.shadedRect(6, 16, 38, 25, ['#4c4a54', '#3d3b45', '#2f2d36', '#24222b']);
  c.ditherRect(8, 18, 34, 21, '#43414a', '#35333d', 0.5);

  // Bulky plush red backrest & armrests with frayed cat-scratched edges!
  c.shadedRect(4, 10, 42, 11, ['#f05a54', '#de403e', '#bf2c30', '#961e26']);
  c.ditherRect(6, 11, 38, 8, '#e84a48', '#cf3538', 0.5);
  // Side red fabric wrap + frayed yarn pixels on left/right edges!
  c.fillRect(4, 14, 5, 26, '#cc3337');
  c.fillRect(41, 14, 5, 26, '#b5282e');
  for (let y = 16; y < 38; y += 3) {
    c.set(3, y, '#e64949');
    c.set(46, y + 1, '#c93236');
  }

  // Cozy pillows peeking above the backrest!
  // Blue/white Mickey patterned pillow on left
  c.fillRect(9, 4, 16, 9, '#f0f2f5');
  c.fillRect(10, 5, 6, 7, '#3474cc');
  c.fillRect(17, 5, 6, 7, '#589ae8');
  c.fillRect(19, 8, 3, 3, '#211e2b'); // cute Mickey silhouette
  c.set(18, 7, '#211e2b');
  c.set(22, 7, '#211e2b');
  c.fillRect(10, 10, 4, 2, '#f2b84b');

  // Cream/yellow-sun/pink-flower pillow on center-right
  c.fillRect(21, 2, 19, 10, '#f5efe6');
  c.fillEllipse(33, 5, 3, 3, '#f5c84c'); // yellow sun
  c.fillEllipse(26, 7, 3, 2, '#f06c88'); // pink flower
  c.set(26, 7, '#ffe082');

  // Short dark chair feet
  c.fillRect(8, 41, 4, 2, '#181521');
  c.fillRect(38, 41, 4, 2, '#181521');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/red-armchair.png'));
}

// 20. Hobby Bookshelf (Manhwa Spines + Game Cases) (46x46)
function makeHobbyBookshelf(dir) {
  const c = new PixelCanvas(46, 46);
  // Warm walnut wood bookcase frame
  c.shadedRect(3, 3, 40, 41, ['#825338', '#6e432c', '#593422', '#45261a']);
  c.fillRect(4, 3, 38, 2, '#a36e4c');

  // 3 recessed shelf bays
  const bays = [6, 18, 30];
  for (const by of bays) {
    c.fillRect(6, by, 34, 10, '#2e1b18');
    c.fillRect(6, by + 10, 34, 2, '#8c5a3c');
    c.fillRect(6, by + 10, 34, 1, '#a87250');
  }

  // Row 1 & Row 2: Vibrant Manhwa/Manga Book Spines!
  const manhwaColors = [
    ['#36b9e8', '#7ce3ff'], // Eleceed
    ['#d93840', '#f5c84c'], // One Piece
    ['#c99b42', '#fff0b8'], // Eternal Club
    ['#4f46a8', '#9c8cf5'], // Astral Pet Store
    ['#262633', '#f5d245'], // Killer Peter
    ['#e36b2c', '#62d9f0'], // Fog Land
    ['#9e2b38', '#e8a2a8'], // Knight King
    ['#3b69b8', '#b8d4ff'], // Regressed Mercenary
    ['#2c7d57', '#8ce8b5'], // Earth Leader
    ['#871f28', '#e6e0d8'], // War of Corpses
  ];
  // Shelf 1 books
  let bx = 7;
  for (let i = 0; i < 10; i++) {
    const [col, accent] = manhwaColors[i];
    const h = i % 3 === 0 ? 9 : 8;
    const w = i === 1 ? 4 : 3;
    c.fillRect(bx, 16 - h, w, h, col);
    c.fillRect(bx, 16 - h + 2, w, 1, accent);
    bx += w;
  }
  // Shelf 2 books + leaning volume
  bx = 7;
  for (let i = 0; i < 8; i++) {
    const [col, accent] = manhwaColors[(i + 4) % manhwaColors.length];
    const h = i % 2 === 0 ? 9 : 8;
    c.fillRect(bx, 28 - h, 3, h, col);
    c.fillRect(bx, 28 - h + 3, 3, 1, accent);
    bx += 3;
  }
  // Leaning manga volume on right of Shelf 2
  c.line(33, 27, 37, 20, '#e84a5f');
  c.line(34, 27, 38, 20, '#ff847c');

  // Row 3: Game Cases & Retro Controller!
  const gameColors = ['#b82935', '#2a5ca8', '#e3424b', '#cc3d2e', '#4ab852', '#3a8c3f', '#f0b842'];
  bx = 7;
  for (const gc of gameColors) {
    c.fillRect(bx, 32, 3, 8, gc);
    c.fillRect(bx, 33, 3, 1, '#ffffff');
    bx += 3;
  }
  // Cute pixel gamepad sitting on right side of bottom shelf
  c.fillRect(30, 35, 8, 4, '#292736');
  c.set(32, 37, '#5ce1e6');
  c.set(36, 36, '#ff5f6d');
  c.set(37, 37, '#7cf29c');

  // Cute mini cactus/fig on top of shelf
  c.fillRect(10, 0, 5, 3, '#b85c3b');
  c.fillRect(28, 1, 10, 2, '#d9b566');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/hobby-bookshelf.png'));
}

// 21. Certification Frames — the personal wall-portrait frame is NOT generated here:
//     update-wall-portrait.mjs composites the real player portrait (atlas row 7 col 1)
//     into a 66x78 frame at props/wall-portrait-frame.png.
function makeWallFrames(dir) {
  // Certifications Wall Cluster (38x24) — 3 distinct framed certificates!
  const c = new PixelCanvas(38, 24);
  // Frame 1: freeCodeCamp Python (Navy banner + white body)
  c.fillRect(1, 2, 17, 12, '#1f2336');
  c.fillRect(2, 3, 15, 10, '#f2f0ec');
  c.fillRect(2, 3, 15, 3, '#161b33');
  c.fillRect(5, 4, 9, 1, '#ffffff');
  c.fillRect(5, 8, 9, 1, '#2b324d');
  c.fillRect(13, 10, 3, 2, '#161b33'); // badge seal

  // Frame 2: OpenxAI Hack Node Global (Dark teal/gold accent frame!)
  c.fillRect(20, 2, 17, 12, '#213847');
  c.fillRect(21, 3, 15, 10, '#faf7f0');
  c.fillRect(21, 3, 5, 2, '#c98e32');
  c.fillRect(30, 3, 6, 2, '#213847');
  c.fillRect(24, 7, 9, 1, '#1d2430');
  c.fillRect(24, 9, 7, 1, '#c98e32');
  c.fillRect(32, 9, 3, 3, '#212530'); // QR

  // Frame 3: TESDA CSS NC II (Orange/cream border certificate below)
  c.fillRect(10, 15, 18, 8, '#c95124');
  c.fillRect(11, 16, 16, 6, '#fff8ed');
  c.fillRect(22, 16, 5, 6, '#eba45b');
  c.fillRect(13, 18, 7, 1, '#4a2e22');
  c.fillRect(13, 20, 6, 1, '#8c6548');

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'props/wall-certs-frame.png'));
}

// NOTE: The filing-cabinet variants (20x42), compact [E] interact badge (15x14),
// ground shadow ellipse (24x8), and the wall-portrait composite (66x78) are NOT
// generated here — they come from generate-cabinet-and-ui.mjs and
// update-wall-portrait.mjs (both wired into `npm run assets:sprites`).

export function generateRoomSprites(dir) {
  makeWallPlaster(dir);
  makeFloorTiles(dir);
  makeSlidingGlassDoor(dir);
  makePoinsettiaCurtains(dir);
  makeWallOutletStickers(dir);
  makeStandFan(dir);
  makeCatBowl(dir);
  makeHolidaySideTable(dir);
  makePothosPlant(dir);
  makeTabletAndClutter(dir);
  makeMainDesk(dir);
  makeKooruiMonitor(dir);
  makeBeigeSpeakerPens(dir);
  makeDeskPeripherals(dir);
  makePcTower(dir);
  makeSpeakerRouter(dir);
  makeFloralStand(dir);
  makeLapTable(dir);
  makeRedArmchair(dir);
  makeHobbyBookshelf(dir);
  makeWallFrames(dir);
}
