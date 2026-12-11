import path from 'node:path';
import { PixelCanvas } from './pixel-canvas.mjs';

// ⚠️  HISTORICAL — DO NOT RUN, DO NOT WIRE INTO npm scripts. ⚠️
//
// This was the original 2025-era actor generator. Nothing imports it
// (generateActorSprites is an unused export) and that is intentional:
//
//   * makePlayerSheet emits a 192x192 4-row sheet — but the committed
//     characters/player-sheet.png is hand-authored 1240x1268 8-row art, and the
//     whole engine depends on that contract: player-atlas.json (built by
//     analyze-player-sheet.mjs from the committed sheet), PlayerController CLIPS
//     (rows 0-5 full-body + rows 6-7 portraits), PORTRAIT_MOOD_SPEC, and the
//     verify-assets.mjs atlas assertions. Running this against the repo would
//     break portraits, animation, and CI in one stroke.
//   * makePlayerPortrait (48x48) matches the committed characters/
//     player-portrait.png — generated from here once, manually, before the
//     custom player sheet replaced the player rows.
//   * makeMinchuSheet (192x120) is SUPERSEDED since 2026-12-11: Minchu now uses
//     the Cairo art pack (references/cairo-extracted/), converted to a
//     192x168 32-color pixel-art sheet by scripts/convert-minchu-cairo.mjs.
//     The drawMinchu* functions below no longer feed the committed sprite.
//
// Kept only as reference for Minchu art revisions. If you ever rework the
// player sprite, the real pipeline is: hand-edit player-sheet.png → npm run
// assets:atlas → npm run assets:portrait. See .notes/06-asset-pipeline.md.

const OUT = '#181322';
const OUT_WARM = '#2d2138';

// Color ramps matching Dwight's real photos + sprite-reference.jpg
const P = {
  hairDark: '#472a1c',
  hairMid: '#69402a',
  hairHi: '#8a583b',
  skinHi: '#f5cda8',
  skinMid: '#e3b18a',
  skinSh: '#ba8364',
  glassRim: '#211d2b',
  glassGlint: '#c2f0ff',
  eyeDark: '#1b1724',
  shirtDark: '#1d1b26',
  shirtMid: '#2d2a38',
  shirtHi: '#423e52',
  goldHi: '#ffe073',
  goldMid: '#d49d35',
  pantHi: '#f5eedc',
  pantMid: '#dfd5be',
  pantSh: '#b3a58f',
  shoeHi: '#ffffff',
  shoeSh: '#b8c0d0',
};

// Draw Dwight facing 3/4-right or side-right on a 32x48 frame
function drawPlayerSideFrame({
  bodyDy = 0,
  headDy = 0,
  blink = false,
  legL = [0, 0],   // [dx, dy] relative to hip
  legR = [0, 0],
  armBack = [0, 0],
  armFront = [0, 0],
  reach = false,
  facingThreeQuarter = false,
}) {
  const c = new PixelCanvas(32, 48);
  const cx = 16;
  const hipY = 31 + bodyDy;
  const torsoY = 20 + bodyDy;
  const headY = 7 + bodyDy + headDy;

  // Back arm (behind torso)
  const abx = cx + 2 + armBack[0];
  const aby = torsoY + 3 + armBack[1];
  c.line(cx + 2, torsoY + 2, abx, aby + 5, P.shirtDark);
  c.line(cx + 3, torsoY + 2, abx + 1, aby + 5, P.shirtMid);
  c.fillRect(abx, aby + 5, 2, 2, P.skinSh);

  // Back leg (legL, slightly darker for depth clarity!)
  const lFootX = cx - 1 + legL[0];
  const lFootY = 42 + legL[1];
  c.line(cx - 1, hipY, lFootX, lFootY - 2, P.pantSh);
  c.line(cx, hipY, lFootX + 1, lFootY - 2, P.pantMid);
  c.line(cx + 1, hipY, lFootX + 2, lFootY - 2, P.pantMid);
  // Back white sneaker
  c.fillRect(lFootX - 1, lFootY - 1, 5, 3, P.shoeSh);
  c.fillRect(lFootX, lFootY - 1, 4, 2, P.shoeHi);

  // Front leg (legR)
  const rFootX = cx + 1 + legR[0];
  const rFootY = 42 + legR[1];
  c.line(cx, hipY, rFootX - 1, rFootY - 2, P.pantMid);
  c.line(cx + 1, hipY, rFootX, rFootY - 2, P.pantHi);
  c.line(cx + 2, hipY, rFootX + 1, rFootY - 2, P.pantHi);
  // Front white sneaker
  c.fillRect(rFootX - 1, rFootY - 1, 5, 3, P.shoeSh);
  c.fillRect(rFootX, rFootY - 1, 4, 2, P.shoeHi);

  // Torso: Charcoal-black crewneck long-sleeve sweater
  const tw = facingThreeQuarter ? 10 : 8;
  const tx = cx - Math.floor(tw / 2);
  c.fillRect(tx, torsoY, tw, 12, P.shirtMid);
  c.fillRect(tx, torsoY, 2, 12, P.shirtDark);
  c.fillRect(tx + tw - 2, torsoY + 1, 2, 10, P.shirtHi);
  // Crewneck hem
  c.fillRect(tx, torsoY + 11, tw, 1, P.shirtDark);

  // Signature Gold Chain Necklace!
  c.set(cx - 1, torsoY + 1, P.goldMid);
  c.set(cx, torsoY + 2, P.goldHi);
  c.set(cx + 1, torsoY + 2, P.goldHi);
  c.set(cx + 2, torsoY + 1, P.goldMid);

  // Neck
  c.fillRect(cx - 1, headY + 11, 3, 2, P.skinSh);

  // Head & Face (warm skin tone)
  c.fillRect(cx - 4, headY + 3, 9, 9, P.skinMid);
  c.fillRect(cx - 2, headY + 3, 6, 8, P.skinHi);
  c.fillRect(cx - 4, headY + 10, 8, 2, P.skinSh);
  // Ear
  c.fillRect(cx - 4, headY + 7, 2, 2, P.skinMid);

  // Center-parted chestnut wolf-cut / mullet hair (matches sprite-reference.jpg!)
  // Back hair mullet tail draping down nape
  c.fillRect(cx - 6, headY + 4, 3, 9, P.hairDark);
  c.fillRect(cx - 5, headY + 3, 3, 8, P.hairMid);
  // Fluffy crown & center-part bangs
  c.fillRect(cx - 5, headY, 10, 4, P.hairMid);
  c.fillRect(cx - 3, headY - 1, 7, 2, P.hairHi);
  c.fillRect(cx - 4, headY + 1, 4, 2, P.hairHi);
  c.fillRect(cx + 2, headY + 1, 4, 4, P.hairMid); // front sweeping bang
  c.set(cx + 4, headY + 2, P.hairHi);
  c.set(cx + 1, headY + 1, P.hairDark); // subtle center part line

  // Thin wire-frame glasses + expressive eyes!
  if (facingThreeQuarter) {
    // Two lenses visible in 3/4 idle
    c.strokeRect(cx - 1, headY + 6, 3, 3, P.glassRim);
    c.strokeRect(cx + 3, headY + 6, 3, 3, P.glassRim);
    c.set(cx + 2, headY + 7, P.glassRim);
    if (!blink) {
      c.set(cx, headY + 7, P.eyeDark);
      c.set(cx + 4, headY + 7, P.eyeDark);
      c.set(cx - 1, headY + 6, P.glassGlint);
      c.set(cx + 3, headY + 6, P.glassGlint);
    } else {
      c.set(cx, headY + 7, P.skinSh);
      c.set(cx + 4, headY + 7, P.skinSh);
    }
    // Gentle smile
    c.fillRect(cx + 1, headY + 10, 2, 1, '#b86c63');
  } else {
    // Crisp side-profile glasses & eye
    c.strokeRect(cx + 1, headY + 6, 4, 3, P.glassRim);
    c.line(cx - 2, headY + 7, cx + 1, headY + 7, P.glassRim);
    if (!blink) {
      c.set(cx + 3, headY + 7, P.eyeDark);
      c.set(cx + 2, headY + 6, P.glassGlint);
    }
    c.set(cx + 3, headY + 10, '#b86c63');
  }

  // Front arm (swinging or reaching for INTERACT)
  if (reach) {
    const rx = cx + 4 + armFront[0];
    const ry = torsoY + 2 + armFront[1];
    c.line(cx - 1, torsoY + 3, rx, ry, P.shirtMid);
    c.line(cx - 1, torsoY + 4, rx, ry + 1, P.shirtHi);
    c.fillRect(rx, ry, 3, 2, P.skinHi);
  } else {
    const afx = cx - 2 + armFront[0];
    const afy = torsoY + 3 + armFront[1];
    c.line(cx - 1, torsoY + 2, afx, afy + 6, P.shirtMid);
    c.line(cx, torsoY + 2, afx + 1, afy + 6, P.shirtHi);
    c.fillRect(afx, afy + 6, 2, 2, P.skinHi);
  }

  c.applyOutline(OUT, OUT_WARM);
  return c;
}

// Draw front or back depth-step frame (32x48)
function drawPlayerFrontBackFrame({ back = false, step = 0 }) {
  const c = new PixelCanvas(32, 48);
  const cx = 16;
  const dy = step === 0 ? 0 : 1;
  const torsoY = 20 + dy;
  const headY = 7 + dy;

  // Legs (alternating vertical lift for crisp walk-towards/away)
  const lLift = step === 0 ? 0 : -2;
  const rLift = step === 0 ? -2 : 0;
  c.fillRect(cx - 4, 31 + dy, 3, 11 + lLift, P.pantMid);
  c.fillRect(cx - 3, 31 + dy, 2, 10 + lLift, P.pantHi);
  c.fillRect(cx - 4, 41 + lLift, 4, 3, P.shoeHi);
  c.fillRect(cx - 4, 43 + lLift, 4, 1, P.shoeSh);

  c.fillRect(cx + 1, 31 + dy, 3, 11 + rLift, P.pantMid);
  c.fillRect(cx + 2, 31 + dy, 2, 10 + rLift, P.pantHi);
  c.fillRect(cx + 1, 41 + rLift, 4, 3, P.shoeHi);
  c.fillRect(cx + 1, 43 + rLift, 4, 1, P.shoeSh);

  // Arms at sides
  c.fillRect(cx - 7, torsoY + 1 + (step === 0 ? 0 : 1), 3, 9, P.shirtMid);
  c.fillRect(cx - 7, torsoY + 10 + (step === 0 ? 0 : 1), 2, 2, P.skinHi);
  c.fillRect(cx + 4, torsoY + 1 + (step === 0 ? 1 : 0), 3, 9, P.shirtMid);
  c.fillRect(cx + 5, torsoY + 10 + (step === 0 ? 1 : 0), 2, 2, P.skinHi);

  // Torso sweater
  c.fillRect(cx - 5, torsoY, 10, 12, P.shirtMid);
  c.fillRect(cx - 5, torsoY, 2, 12, P.shirtDark);
  c.fillRect(cx + 3, torsoY, 2, 12, P.shirtHi);

  if (!back) {
    // Gold chain
    c.set(cx - 2, torsoY + 1, P.goldMid);
    c.set(cx - 1, torsoY + 2, P.goldHi);
    c.set(cx, torsoY + 2, P.goldHi);
    c.set(cx + 1, torsoY + 2, P.goldHi);
    c.set(cx + 2, torsoY + 1, P.goldMid);
    // Face
    c.fillRect(cx - 4, headY + 3, 8, 9, P.skinHi);
    c.fillRect(cx - 4, headY + 10, 8, 2, P.skinMid);
    // Center-part wolf-cut framing both cheeks
    c.fillRect(cx - 6, headY + 2, 3, 10, P.hairDark);
    c.fillRect(cx + 3, headY + 2, 3, 10, P.hairDark);
    c.fillRect(cx - 5, headY, 10, 4, P.hairMid);
    c.fillRect(cx - 3, headY - 1, 6, 2, P.hairHi);
    c.set(cx, headY + 1, P.hairDark); // part
    // Glasses
    c.strokeRect(cx - 4, headY + 6, 3, 3, P.glassRim);
    c.strokeRect(cx + 1, headY + 6, 3, 3, P.glassRim);
    c.set(cx - 1, headY + 7, P.glassRim);
    c.set(cx - 3, headY + 7, P.eyeDark);
    c.set(cx + 2, headY + 7, P.eyeDark);
    c.set(cx - 4, headY + 6, P.glassGlint);
    c.set(cx + 1, headY + 6, P.glassGlint);
    c.fillRect(cx - 1, headY + 10, 2, 1, '#b86c63');
  } else {
    // Full back of wolf-cut hair!
    c.fillRect(cx - 6, headY + 1, 12, 11, P.hairMid);
    c.fillRect(cx - 5, headY, 10, 3, P.hairHi);
    c.fillRect(cx - 5, headY + 9, 10, 4, P.hairDark);
    c.fillRect(cx - 3, headY + 3, 6, 5, P.hairHi);
  }

  c.applyOutline(OUT, OUT_WARM);
  return c;
}

// Dialogue Portrait Bust (48x48) — Rhythm Doctor / sprite-reference Row 5 style!
function makePlayerPortrait(dir) {
  const c = new PixelCanvas(48, 48);
  // Subtle glow aura inside dark-blue dialogue box
  // Shoulders & charcoal crewneck sweater
  c.fillRect(10, 34, 28, 14, P.shirtMid);
  c.fillRect(10, 34, 5, 14, P.shirtDark);
  c.fillRect(33, 34, 5, 14, P.shirtHi);
  // Neck & warm shadow
  c.fillRect(20, 30, 8, 6, P.skinMid);
  c.fillRect(20, 30, 8, 2, P.skinSh);
  // Gold chain necklace resting cleanly on crewneck!
  for (let x = 18; x <= 29; x++) {
    const dy = Math.round(Math.sin(((x - 18) / 11) * Math.PI) * 3);
    c.fillRect(x, 35 + dy, 1, 2, x % 2 === 0 ? P.goldHi : P.goldMid);
  }

  // Head shape
  c.fillRect(15, 13, 18, 18, P.skinHi);
  c.fillRect(16, 29, 16, 2, P.skinMid);
  c.fillRect(15, 13, 3, 16, P.skinMid);
  // Ears
  c.fillRect(13, 20, 2, 5, P.skinMid);
  c.fillRect(33, 20, 2, 5, P.skinMid);

  // Center-parted chestnut wolf-cut hair (voluminous, soft rounded silhouette!)
  c.fillRect(12, 10, 24, 7, P.hairMid);
  c.fillRect(15, 7, 18, 4, P.hairHi);
  c.fillRect(13, 8, 22, 3, P.hairMid);
  // Side framing locks & mullet back
  c.fillRect(10, 14, 5, 16, P.hairDark);
  c.fillRect(11, 13, 4, 15, P.hairMid);
  c.fillRect(33, 14, 5, 16, P.hairDark);
  c.fillRect(33, 13, 4, 15, P.hairMid);
  // Sweeping center-part bangs revealing forehead triangle!
  c.fillRect(15, 11, 7, 5, P.hairMid);
  c.fillRect(26, 11, 7, 5, P.hairMid);
  c.fillRect(16, 9, 5, 3, P.hairHi);
  c.fillRect(27, 9, 5, 3, P.hairHi);
  c.fillRect(23, 8, 2, 4, P.hairDark);
  c.fillRect(22, 13, 4, 3, P.skinHi); // center forehead part opening!

  // Wire-frame polygonal glasses!
  c.strokeRect(15, 19, 8, 6, P.glassRim);
  c.strokeRect(25, 19, 8, 6, P.glassRim);
  c.fillRect(23, 21, 2, 1, P.glassRim);
  // Crisp cyan glass reflection + warm expressive eyes
  c.fillRect(16, 20, 2, 1, P.glassGlint);
  c.fillRect(26, 20, 2, 1, P.glassGlint);
  c.fillRect(18, 21, 3, 3, P.eyeDark);
  c.fillRect(28, 21, 3, 3, P.eyeDark);
  c.set(18, 21, '#ffffff');
  c.set(28, 21, '#ffffff');
  // Eyebrows
  c.fillRect(16, 17, 6, 1, P.hairDark);
  c.fillRect(26, 17, 6, 1, P.hairDark);
  // Subtle nose + warm friendly smile!
  c.set(23, 24, P.skinSh);
  c.fillRect(20, 27, 8, 2, '#d4746a');
  c.fillRect(21, 27, 6, 1, '#fff8f2'); // cheerful grin!

  c.applyOutline(OUT, OUT_WARM);
  c.save(path.join(dir, 'characters/player-portrait.png'));
}

function makePlayerSheet(dir) {
  // 6 cols x 4 rows of 32x48 = 192x192
  const sheet = new PixelCanvas(192, 192);

  // Row 0: IDLE (4 frames — subtle breathing, hair micro-bob, frame 2 blink!)
  const idleFrames = [
    drawPlayerSideFrame({ bodyDy: 0, headDy: 0, facingThreeQuarter: true }),
    drawPlayerSideFrame({ bodyDy: 1, headDy: 0, facingThreeQuarter: true }),
    drawPlayerSideFrame({ bodyDy: 1, headDy: 0, blink: true, facingThreeQuarter: true }),
    drawPlayerSideFrame({ bodyDy: 0, headDy: 0, facingThreeQuarter: true }),
  ];
  idleFrames.forEach((f, i) => sheet.blit(f, i * 32, 0));

  // Row 1: WALK (6 frames — Contact, Down, Passing, Contact-B, Down-B, Passing-B)
  const walkFrames = [
    drawPlayerSideFrame({ bodyDy: 0, legL: [-4, 0], legR: [4, 0], armBack: [3, -1], armFront: [-3, 0] }),
    drawPlayerSideFrame({ bodyDy: 1, legL: [-2, 0], legR: [2, -1], armBack: [1, 0], armFront: [-1, 0] }),
    drawPlayerSideFrame({ bodyDy: -1, legL: [0, -1], legR: [-1, 0], armBack: [-1, 0], armFront: [1, -1] }),
    drawPlayerSideFrame({ bodyDy: 0, legL: [4, 0], legR: [-4, 0], armBack: [-3, 0], armFront: [3, -1] }),
    drawPlayerSideFrame({ bodyDy: 1, legL: [2, -1], legR: [-2, 0], armBack: [-1, 0], armFront: [1, 0] }),
    drawPlayerSideFrame({ bodyDy: -1, legL: [-1, 0], legR: [0, -1], armBack: [1, -1], armFront: [-1, 0] }),
  ];
  walkFrames.forEach((f, i) => sheet.blit(f, i * 32, 48));

  // Row 2: WALK_DEPTH (0-1 front toward camera, 2-3 back away from camera)
  sheet.blit(drawPlayerFrontBackFrame({ back: false, step: 0 }), 0, 96);
  sheet.blit(drawPlayerFrontBackFrame({ back: false, step: 1 }), 32, 96);
  sheet.blit(drawPlayerFrontBackFrame({ back: true, step: 0 }), 64, 96);
  sheet.blit(drawPlayerFrontBackFrame({ back: true, step: 1 }), 96, 96);

  // Row 3: INTERACT (3 frames: lean & reach forward)
  sheet.blit(drawPlayerSideFrame({ bodyDy: 0, reach: true, armFront: [0, 1] }), 0, 144);
  sheet.blit(drawPlayerSideFrame({ bodyDy: 1, reach: true, armFront: [3, -1] }), 32, 144);
  sheet.blit(drawPlayerSideFrame({ bodyDy: 0, reach: true, armFront: [1, 0] }), 64, 144);

  sheet.save(path.join(dir, 'characters/player-sheet.png'));
}

// =========================================================================
// MINCHU THE CAT — Silver-grey ticked tabby, bobtail, dark back ankles,
// amber eyes, pink inner ears, black collar with silver clasp!
// Sheet: 6 cols x 5 rows of 32x24 = 192x120
// =========================================================================
const M = {
  furHi: '#f4f2ee',
  furBase: '#dad8d6',
  furMid: '#b5b2b8',
  furStripe: '#7d7a85',
  furDark: '#3f3b47',
  earPink: '#e6aab0',
  eyeAmber: '#d9a838',
  eyeDark: '#1c1824',
  collar: '#1f1c26',
  tag: '#e6eff7',
  heart: '#ff4d6d',
  heartHi: '#ff99ac',
  zzz: '#8be9fd',
};

function drawMinchuStand({ bobY = 0, tailDy = 0, blink = false, legPose = [0, 0, 0, 0] }) {
  const c = new PixelCanvas(32, 24);
  const bx = 10;
  const by = 11 + bobY;

  // Cute short bobtail with dark tip!
  c.fillRect(bx - 3, by + 1 + tailDy, 3, 3, M.furMid);
  c.fillRect(bx - 4, by + tailDy, 2, 2, M.furDark);

  // Legs (back-left, back-right, front-left, front-right)
  const [bl, br, fl, fr] = legPose;
  // Back legs (with Minchu's real dark-tipped ankles from photo 1796651355819.jpg!)
  c.fillRect(bx + 1 + bl, by + 5, 2, 4, M.furMid);
  c.fillRect(bx + 1 + bl, by + 8, 2, 2, M.furDark);
  c.fillRect(bx + 4 + br, by + 5, 2, 4, M.furBase);
  c.fillRect(bx + 4 + br, by + 8, 2, 2, M.furDark);
  // Front legs (soft grey tabby bands + pale paws)
  c.fillRect(bx + 9 + fl, by + 5, 2, 5, M.furMid);
  c.set(bx + 9 + fl, by + 6, M.furStripe);
  c.fillRect(bx + 11 + fr, by + 5, 2, 5, M.furBase);
  c.fillRect(bx + 11 + fr, by + 9, 2, 1, M.furHi);

  // Torso (silver-grey ticked coat with subtle tabby back striping)
  c.fillRect(bx, by, 13, 6, M.furBase);
  c.fillRect(bx + 1, by, 11, 2, M.furHi);
  c.fillRect(bx + 2, by + 1, 2, 2, M.furMid);
  c.fillRect(bx + 6, by + 1, 2, 2, M.furStripe);
  c.fillRect(bx + 9, by + 2, 2, 2, M.furMid);
  c.fillRect(bx + 1, by + 5, 11, 1, M.furMid);

  // Black collar + silver clasp!
  c.fillRect(bx + 11, by + 1, 2, 4, M.collar);
  c.set(bx + 12, by + 4, M.tag);

  // Head (facing right)
  const hx = bx + 11;
  const hy = by - 5;
  c.fillRect(hx, hy + 2, 8, 6, M.furBase);
  c.fillRect(hx + 1, hy + 2, 6, 4, M.furHi);
  // Subtle forehead tabby 'M' & cheek marks
  c.set(hx + 3, hy + 2, M.furStripe);
  c.set(hx + 5, hy + 2, M.furStripe);
  c.set(hx + 2, hy + 5, M.furMid);
  // Pointy ears with pink inner ear!
  c.fillRect(hx + 1, hy, 2, 2, M.furBase);
  c.set(hx + 2, hy + 1, M.earPink);
  c.fillRect(hx + 5, hy, 2, 2, M.furHi);
  c.set(hx + 5, hy + 1, M.earPink);
  // Expressive amber eye + dark nose!
  if (!blink) {
    c.fillRect(hx + 5, hy + 4, 2, 2, M.eyeAmber);
    c.set(hx + 6, hy + 4, M.eyeDark);
  } else {
    c.fillRect(hx + 5, hy + 5, 2, 1, M.furDark);
  }
  c.set(hx + 8, hy + 5, M.furDark); // dark nose tip

  c.applyOutline(OUT, OUT_WARM);
  return c;
}

function drawMinchuSit({ earTwitch = false, tailFlick = false, blink = false }) {
  const c = new PixelCanvas(32, 24);
  const cx = 15;
  // Loaf / seated body (matches cat-reference photos!)
  c.fillRect(cx - 6, 13, 12, 8, M.furBase);
  c.fillRect(cx - 5, 12, 10, 4, M.furHi);
  c.fillRect(cx - 4, 14, 2, 3, M.furMid);
  c.fillRect(cx - 1, 13, 2, 2, M.furStripe);
  // Tucked front paws
  c.fillRect(cx + 1, 19, 5, 2, M.furHi);
  c.set(cx + 3, 19, M.furMid);
  // Short curled bobtail on left
  c.fillRect(cx - 8, tailFlick ? 16 : 18, 3, 3, M.furMid);
  c.set(cx - 8, tailFlick ? 16 : 18, M.furDark);
  // Black collar + silver ring
  c.fillRect(cx + 1, 13, 5, 2, M.collar);
  c.set(cx + 4, 14, M.tag);
  // Head (3/4 front-right, looking curious!)
  c.fillRect(cx, 6, 8, 7, M.furBase);
  c.fillRect(cx + 1, 7, 6, 5, M.furHi);
  c.set(cx + 3, 7, M.furStripe);
  c.set(cx + 5, 7, M.furStripe);
  // Ears
  c.fillRect(cx, earTwitch ? 5 : 4, 2, 2, M.furBase);
  c.set(cx + 1, earTwitch ? 6 : 5, M.earPink);
  c.fillRect(cx + 6, 4, 2, 2, M.furHi);
  c.set(cx + 6, 5, M.earPink);
  // Both expressive amber eyes!
  if (!blink) {
    c.fillRect(cx + 2, 9, 2, 2, M.eyeAmber);
    c.set(cx + 2, 9, M.eyeDark);
    c.fillRect(cx + 5, 9, 2, 2, M.eyeAmber);
    c.set(cx + 6, 9, M.eyeDark);
  } else {
    c.fillRect(cx + 2, 10, 2, 1, M.furDark);
    c.fillRect(cx + 5, 10, 2, 1, M.furDark);
  }
  c.set(cx + 4, 11, M.furDark); // cute nose

  c.applyOutline(OUT, OUT_WARM);
  return c;
}

function drawMinchuSleep(frame) {
  const c = new PixelCanvas(32, 24);
  const rise = frame === 1 || frame === 2 ? -1 : 0;
  // Curled-up silver tabby ball!
  c.fillEllipse(15, 17, 8, 4, M.furBase);
  c.fillEllipse(14, 16 + rise, 6, 3, M.furHi);
  c.fillRect(10, 15 + rise, 2, 2, M.furStripe);
  c.fillRect(14, 14 + rise, 2, 2, M.furMid);
  // Black collar peek
  c.fillRect(17, 16, 2, 3, M.collar);
  // Tucked head resting on paws
  c.fillRect(17, 14, 6, 5, M.furHi);
  c.fillRect(18, 12, 2, 2, M.furBase);
  c.fillRect(21, 12, 2, 2, M.furBase);
  c.fillRect(19, 17, 2, 1, M.furDark); // closed peaceful eyes
  // Floating pixel 'zZz' rising gently!
  const zy = 9 - frame;
  const zPat = [
    'zzz',
    '.z.',
    'zzz',
  ];
  c.drawPattern(22 + (frame % 2), zy, zPat, { z: M.zzz });
  if (frame >= 2) {
    c.drawPattern(26, zy - 4, ['zz', 'z.', 'zz'], { z: '#c2f5ff' });
  }
  c.applyOutline(OUT, OUT_WARM);
  return c;
}

function drawMinchuHappy(frame) {
  const jump = frame === 1 || frame === 2 ? -2 : 0;
  const c = new PixelCanvas(32, 24);
  const base = drawMinchuStand({ bobY: jump, tailDy: -1, blink: false, legPose: [0, 0, 0, 0] });
  c.blit(base, 0, 0);
  // Happy '^' eye overwrite
  c.fillRect(26, 10 + jump, 2, 2, M.furHi);
  c.set(26, 10 + jump, M.eyeDark);
  c.set(27, 9 + jump, M.eyeDark);
  // Rising pixel heart cleanly above Minchu's head!
  const hy = frame % 2 === 0 ? 1 : 0;
  const heart = [
    '.hh.hh.',
    'hHhhhHh',
    'hhhhhhh',
    '.hhhhh.',
    '..hhh..',
    '...h...',
  ];
  c.drawPattern(11, hy, heart, { h: M.heart, H: M.heartHi });
  return c;
}

function makeMinchuSheet(dir) {
  const sheet = new PixelCanvas(192, 120);

  // Row 0: IDLE (4 frames)
  sheet.blit(drawMinchuStand({ bobY: 0, tailDy: 0 }), 0, 0);
  sheet.blit(drawMinchuStand({ bobY: 0, tailDy: -1 }), 32, 0);
  sheet.blit(drawMinchuStand({ bobY: 0, tailDy: -1, blink: true }), 64, 0);
  sheet.blit(drawMinchuStand({ bobY: 0, tailDy: 0 }), 96, 0);

  // Row 1: WALK (6 frames — smooth feline stride!)
  const walkPoses = [
    { bobY: 0, tailDy: 0, legPose: [-2, 1, 2, -1] },
    { bobY: -1, tailDy: -1, legPose: [-1, 2, 1, 0] },
    { bobY: 0, tailDy: -1, legPose: [1, 0, -1, 2] },
    { bobY: 0, tailDy: 0, legPose: [2, -1, -2, 1] },
    { bobY: -1, tailDy: 1, legPose: [1, -2, -1, 0] },
    { bobY: 0, tailDy: 0, legPose: [-1, 0, 1, -2] },
  ];
  walkPoses.forEach((p, i) => sheet.blit(drawMinchuStand(p), i * 32, 24));

  // Row 2: SIT (4 frames)
  sheet.blit(drawMinchuSit({}), 0, 48);
  sheet.blit(drawMinchuSit({ earTwitch: true }), 32, 48);
  sheet.blit(drawMinchuSit({ blink: true }), 64, 48);
  sheet.blit(drawMinchuSit({ tailFlick: true }), 96, 48);

  // Row 3: SLEEP (4 frames)
  for (let i = 0; i < 4; i++) {
    sheet.blit(drawMinchuSleep(i), i * 32, 72);
  }

  // Row 4: HAPPY (4 frames)
  for (let i = 0; i < 4; i++) {
    sheet.blit(drawMinchuHappy(i), i * 32, 96);
  }

  sheet.save(path.join(dir, 'minchu/minchu-sheet.png'));
}

export function generateActorSprites(dir) {
  makePlayerSheet(dir);
  makePlayerPortrait(dir);
  makeMinchuSheet(dir);
}
