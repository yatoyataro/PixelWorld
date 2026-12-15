/**
 * Builds crisp, 1px sel-out outlined, Bayer-dithered pixel-art PNG atlases for
 * Minchu Run (enemies/obstacles across all 9 biomes, FX/pickups/projectiles,
 * 9 bespoke ground tile strips) and Minchu Snake (seamless 32x32 snake segments,
 * open-mouth heads, Regular & Golden Minchu, Mint Catnip & Ghost Yarn treats).
 */
import path from 'node:path';
import { PixelCanvas } from './pixel-canvas.mjs';
import { buildCreaturesAtlas } from './build-creatures-atlas.mjs';

const OUT_RUN = path.join(process.cwd(), 'public', 'assets', 'games', 'minchu-run');
const OUT_SNAKE = path.join(process.cwd(), 'public', 'assets', 'games', 'minchu-snake');

// Helper: draw onto a mini scratch PixelCanvas, apply 1px crisp dark sel-out outline,
// scale 2x (for crisp 32->64 HD-2D sprite craft) or 1x, and blit into target sheet.
function stampSprite(target, col, row, cellW, cellH, srcW, srcH, drawFn, outline = '#181224', scale = 2) {
  const mini = new PixelCanvas(srcW, srcH);
  drawFn(mini);
  if (outline) mini.applyOutline(outline, outline);
  const dstX = col * cellW + Math.floor((cellW - srcW * scale) / 2);
  const dstY = row * cellH + (cellH - srcH * scale) - 2; // bottom-anchored!
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const c = mini.get(x, y);
      if (c[3] === 0) continue;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          target.set(dstX + x * scale + sx, dstY + y * scale + sy, c, false);
        }
      }
    }
  }
}

function stampCentered(target, col, row, cellW, cellH, srcW, srcH, drawFn, outline = '#181224', scale = 2) {
  const mini = new PixelCanvas(srcW, srcH);
  drawFn(mini);
  if (outline) mini.applyOutline(outline, outline);
  const dstX = col * cellW + Math.floor((cellW - srcW * scale) / 2);
  const dstY = row * cellH + Math.floor((cellH - srcH * scale) / 2);
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const c = mini.get(x, y);
      if (c[3] === 0) continue;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          target.set(dstX + x * scale + sx, dstY + y * scale + sy, c, false);
        }
      }
    }
  }
}

// ============================================================================
// 1. MINCHU RUN — 9-BIOME INDESTRUCTIBLE TERRAIN ATLAS (256x576, 64x64 cells)
// Strictly 100% INANIMATE environmental hazards (zero eyes, faces, or limbs).
// Cols 0-1: Low Ground Terrain (2f glint/rattle)
// Cols 2-3: Tall Ground Terrain (2f glint/steam/flicker)
// ============================================================================
function buildTerrainAtlas() {
  const atlas = new PixelCanvas(256, 576);
  const C = 64;

  // --- ROW 0: W1 BEDROOM HALLWAY ---
  for (let f = 0; f < 2; f++) {
    // Low: Plush Bedroom Slipper
    stampSprite(atlas, f, 0, C, C, 26, 20, (p) => {
      p.fillRect(3, 12, 20, 6, '#e8e2d6');
      p.fillRect(4, 5, 16, 8, '#c93e52');
      p.fillRect(6, 6, 11, 3, '#f07184');
      p.fillRect(14, 8 + f, 5, 3, '#ffd86b');
    });
    // Tall: Stacked Shipping Boxes
    stampSprite(atlas, 2 + f, 0, C, C, 26, 28, (p) => {
      p.shadedRect(4, 12, 18, 14, ['#d49c62', '#b57b42', '#8c5a2c']);
      p.shadedRect(6, 3, 14, 10, ['#e3b278', '#c48c52', '#9e6a38']);
      p.fillRect(11, 3, 4, 6, '#f5deb8');
      p.fillRect(10, 12, 6, 4, '#f5deb8');
      if (f === 1) p.fillRect(8, 6, 2, 2, '#ffd86b');
    });
  }

  // --- ROW 1: W2 PAMPANGA SUNSET ---
  for (let f = 0; f < 2; f++) {
    // Low: Traffic Cone
    stampSprite(atlas, f, 1, C, C, 24, 24, (p) => {
      p.fillRect(3, 18, 18, 4, '#d94d1e');
      p.fillRect(6, 10, 12, 9, '#f26b29');
      p.fillRect(9, 3, 6, 8, '#ff8940');
      p.fillRect(7, 11, 10, 4, f === 0 ? '#ffffff' : '#ffe899');
    });
    // Tall: Stacked Tires
    stampSprite(atlas, 2 + f, 1, C, C, 26, 28, (p) => {
      for (const ty of [4, 15]) {
        p.fillRect(3, ty, 20, 10, '#2a2e3b');
        p.fillRect(5, ty + 2, 16, 3, '#525b70');
        p.fillRect(7 + f * 2, ty + 6, 5, 2, '#7d88a0');
      }
    });
  }

  // --- ROW 2: W3 NEON CYBER GRID ---
  for (let f = 0; f < 2; f++) {
    // Low: Plasma Spike Barrier
    stampSprite(atlas, f, 2, C, C, 24, 24, (p) => {
      p.fillRect(3, 18, 18, 4, '#2b2454');
      p.fillRect(10, 3, 4, 16, '#ff3d9a');
      p.fillRect(7, 9, 10, 10, '#ff3d9a');
      p.fillRect(11, 5, 2, 11, f === 0 ? '#ffffff' : '#ffb8e0');
      p.fillRect(5, 19, 14, 2, '#38e8ff');
    });
    // Tall: High-Voltage Server Rack
    stampSprite(atlas, 2 + f, 2, C, C, 26, 28, (p) => {
      p.shadedRect(4, 3, 18, 23, ['#303c6b', '#1c2447', '#121730']);
      p.fillRect(6, 6, 14, 3, '#38e8ff');
      p.fillRect(6, 12, 14, 3, f === 0 ? '#ff4da6' : '#38e8ff');
      p.fillRect(7, 19, 4, 4, '#6bf0b4');
      p.fillRect(14, 19, 5, 4, '#ff4da6');
    });
  }

  // --- ROW 3: W4 STARLIGHT ROOFTOPS ---
  for (let f = 0; f < 2; f++) {
    // Low: Rattling AC Unit
    stampSprite(atlas, f, 3, C, C, 26, 22, (p) => {
      p.shadedRect(3, 4, 20, 16, ['#dce5f0', '#b3c2d4', '#7a8ca3']);
      p.fillEllipse(10, 12, 5, 5, '#333f52');
      p.fillRect(9 + f, 9, 2, 6, '#8ea1ba');
      p.fillRect(17, 7, 4, 2, '#4a586e');
      p.fillRect(17, 11, 4, 2, '#4a586e');
      p.fillRect(17, 15, 4, 2, '#4a586e');
    });
    // Tall: Brick Chimney
    stampSprite(atlas, 2 + f, 3, C, C, 26, 28, (p) => {
      p.shadedRect(5, 7, 16, 19, ['#b35a4b', '#8f4135', '#612b23']);
      p.fillRect(3, 3, 20, 5, '#c96f5e');
      p.fillRect(6, 13, 14, 2, '#592720');
      p.fillRect(6, 19, 14, 2, '#592720');
      if (f === 1) p.fillEllipse(13, 2, 4, 2, '#c8d6e8');
    });
  }

  // --- ROW 4: W5 CLOUD KINGDOM ---
  for (let f = 0; f < 2; f++) {
    // Low: Faceted Ice Crystal
    stampSprite(atlas, f, 4, C, C, 24, 26, (p) => {
      p.fillRect(9, 3, 6, 21, '#4cdbff');
      p.fillRect(5, 10, 14, 14, '#2db5e8');
      p.fillRect(10, 5, 3, 14, '#ffffff');
      if (f === 1) p.fillRect(6, 7, 2, 2, '#ffffff');
    });
    // Tall: Cracked Marble Sky-Pillar (100% solid architectural column — replaces Storm Cloud!)
    stampSprite(atlas, 2 + f, 4, C, C, 26, 28, (p) => {
      // Gold capital & base plinth
      p.fillRect(3, 3, 20, 4, '#ffd859');
      p.fillRect(4, 7, 18, 2, '#b88628');
      p.fillRect(3, 22, 20, 4, '#ffd859');
      // Fluted marble shaft
      p.shadedRect(6, 9, 14, 13, ['#e8f2fc', '#bfd2e6', '#859db8']);
      p.fillRect(9, 9, 2, 13, '#6e84a3');
      p.fillRect(15, 9, 2, 13, '#6e84a3');
      // Glowing sky-crack glint
      p.line(11, 12, 14, 16, '#48e8ff');
      if (f === 1) p.set(12, 13, '#ffffff');
    });
  }

  // --- ROW 5: W6 PASTEL ARCADE STREET ---
  for (let f = 0; f < 2; f++) {
    // Low: Pastel Gachapon Stall Barricade
    stampSprite(atlas, f, 5, C, C, 26, 24, (p) => {
      p.fillRect(4, 10, 18, 12, '#5cc2f0');
      p.fillRect(2, 4, 22, 7, '#ff6ea8');
      p.fillRect(6, 4, 4, 7, '#ffffff');
      p.fillRect(15, 4, 4, 7, '#ffffff');
      p.fillRect(7, 13, 12, 6, f === 0 ? '#ffe57f' : '#ffffff');
    });
    // Tall: Pastel Vending Machine
    stampSprite(atlas, 2 + f, 5, C, C, 26, 28, (p) => {
      p.shadedRect(4, 3, 18, 23, ['#ffb5d4', '#ff7fb5', '#cf4e86']);
      p.fillRect(6, 6, 14, 11, '#201938');
      p.fillRect(8, 8, 4, 4, '#7bf0e3');
      p.fillRect(14, 8, 4, 4, '#ffe26b');
      p.fillRect(8, 13, 10, 2, f === 0 ? '#ff6ea8' : '#ffffff');
      p.fillRect(7, 19, 12, 4, '#3d305c');
    });
  }

  // --- ROW 6: W7 SUNSET MESA CANYON ---
  for (let f = 0; f < 2; f++) {
    // Low: Mossy Canyon Boulder
    stampSprite(atlas, f, 6, C, C, 26, 22, (p) => {
      p.fillEllipse(13, 14, 10, 7, '#633c2b');
      p.fillEllipse(12, 12, 8, 5, '#965d40');
      p.fillRect(7, 6, 12, 4, '#5ec452');
      p.fillRect(9, 5, 6, 2, '#9ef084');
    });
    // Tall: Sculpted Orange Sandstone Spire
    stampSprite(atlas, 2 + f, 6, C, C, 26, 28, (p) => {
      p.fillRect(9, 3, 8, 23, '#b85024');
      p.fillRect(5, 11, 16, 15, '#993f1c');
      p.fillRect(10, 4, 4, 18, '#f5a14e');
      p.fillRect(10, 4, 2, 8, '#ffe699');
    });
  }

  // --- ROW 7: W8 ENCHANTED DUNGEON KEEP ---
  for (let f = 0; f < 2; f++) {
    // Low: Iron Floor Spikes (replaces living Shadow Slime!)
    stampSprite(atlas, f, 7, C, C, 26, 22, (p) => {
      // Heavy riveted dungeon base plate
      p.fillRect(2, 16, 22, 5, '#3b334f');
      p.fillRect(3, 17, 20, 2, '#62567d');
      // 3 sharp forged iron spikes with specular gleam
      for (const sx of [5, 12, 19]) {
        p.fillRect(sx - 2, 11, 5, 6, '#7b879e');
        p.fillRect(sx - 1, 6, 3, 6, '#b0bed6');
        p.fillRect(sx, 3, 1, 4, '#ffffff');
      }
      if (f === 1) {
        p.set(12, 4, '#48e8ff');
        p.set(5, 7, '#ffffff');
      }
    });
    // Tall: Rune Gargoyle Brazier (replaces living Crimson Mage!)
    stampSprite(atlas, 2 + f, 7, C, C, 26, 28, (p) => {
      // Chiseled stone pedestal & bowl
      p.shadedRect(6, 14, 14, 12, ['#62567d', '#433959', '#292238']);
      p.fillRect(3, 10, 20, 5, '#786996');
      p.fillRect(4, 23, 18, 3, '#3b334f');
      // Engraved arcane violet rune on shaft
      p.fillRect(11, 17, 4, 5, f === 0 ? '#c98aff' : '#ff62b8');
      // Crackling arcane flame in brazier bowl
      p.fillEllipse(13, 8, 6, 4, '#ff5478');
      p.fillEllipse(13, 6 + f, 4, 4, '#ff9c42');
      p.fillRect(12, 4 + f, 2, 4, '#ffe859');
      p.set(12, 3 + f, '#ffffff');
    });
  }

  // --- ROW 8: W9 SYNTHWAVE CRYSTAL COAST ---
  for (let f = 0; f < 2; f++) {
    // Low: Glowing Amethyst Crystal Cluster
    stampSprite(atlas, f, 8, C, C, 26, 26, (p) => {
      p.fillRect(10, 3, 6, 21, '#b84dff');
      p.fillRect(4, 10, 7, 14, '#ff52b8');
      p.fillRect(15, 12, 7, 12, '#48e8ff');
      p.fillRect(11, 5, 2, 14, '#ffffff');
      if (f === 1) p.fillRect(6, 12, 2, 6, '#ffd4ee');
    });
    // Tall: Obsidian Portal Pedestal
    stampSprite(atlas, 2 + f, 8, C, C, 26, 28, (p) => {
      p.fillRect(4, 4, 18, 22, '#4b436e');
      p.fillRect(2, 22, 22, 4, '#7d72ab');
      p.fillRect(8, 7, 10, 15, f === 0 ? '#48e8ff' : '#ff52b8');
      p.fillRect(12, 9, 2, 11, '#ffffff');
    });
  }

  atlas.save(path.join(OUT_RUN, 'terrain-biomes.png'));
}

// ============================================================================
// 2. MINCHU RUN — FX, PROJECTILES, PICKUPS & MINI-BOSS ATLAS (256x160, 32x32)
// Row 0: Cols 0-1 Cyan Star-Bolt | Cols 2-3 Heaven Heart-Star Bolt | Cols 4-5 Enemy Orb | Cols 6-7 Muzzle Flash
// Row 1: Cols 0-4 Pixel Explosion (5f) | Cols 5-7 Slam Shockwave (3f)
// Row 2: Cols 0-3 Cyan Gem (4f) | Cols 4-7 Heaven Gold Gem (4f)
// Row 3: Cols 0-3 Shield Crystal Orb (4f) | Cols 4-5 Floating Hearts | Cols 6-7 Mini-Boss Sentinel (2f)
// Row 4: Cols 0-3 Warp Portal Energy (4f)
// ============================================================================
function buildFxAtlas() {
  const fx = new PixelCanvas(256, 160);
  const C = 32;

  // Row 0: Projectiles & Muzzle Flash
  for (let f = 0; f < 2; f++) {
    // Cyan Star-Bolt (Player)
    stampCentered(fx, f, 0, C, C, 16, 10, (p) => {
      p.fillRect(2, 4, 12, 2, '#38e8ff');
      p.fillRect(7, 2, 6, 6, '#38e8ff');
      p.fillRect(9, 3, 4, 4, '#ffffff');
      if (f === 1) p.fillRect(1, 3, 3, 4, '#8ff7ff');
    }, '#0e2845', 2);
    // Heaven Pink-Gold Heart-Star Bolt
    stampCentered(fx, 2 + f, 0, C, C, 16, 12, (p) => {
      p.fillRect(2, 5, 11, 2, '#ffe26b');
      p.fillEllipse(10, 6, 4, 4, '#ff5ca8');
      p.fillRect(9, 4, 3, 4, '#ffffff');
      if (f === 1) p.set(4, 3, '#ffe26b');
    }, '#3b0e28', 2);
    // Enemy Hazard Orb
    stampCentered(fx, 4 + f, 0, C, C, 14, 14, (p) => {
      p.fillEllipse(7, 7, 5, 5, f === 0 ? '#ff3b6b' : '#ff8c42');
      p.fillEllipse(7, 7, 3, 3, '#ffe873');
      p.set(6, 6, '#ffffff');
    }, '#2b0916', 2);
    // Muzzle Flash
    stampCentered(fx, 6 + f, 0, C, C, 12, 12, (p) => {
      const r = f === 0 ? 4 : 3;
      p.fillRect(6 - r, 5, r * 2, 2, '#48e8ff');
      p.fillRect(5, 6 - r, 2, r * 2, '#48e8ff');
      p.fillRect(5, 5, 2, 2, '#ffffff');
    }, null, 2);
  }

  // Row 1: 5f Comic Pixel Explosion
  for (let f = 0; f < 5; f++) {
    stampCentered(fx, f, 1, C, C, 16, 16, (p) => {
      const r = [3, 5, 6, 5, 3][f];
      const outer = ['#ffffff', '#ffe86b', '#ff8547', '#ff4778', '#8a7da8'][f];
      const inner = ['#ffffff', '#ffffff', '#ffe86b', '#ff9e59', '#c9bede'][f];
      p.fillEllipse(8, 8, r, r, outer);
      if (r > 3) p.fillEllipse(8, 8, r - 2, r - 2, inner);
    }, f < 4 ? '#240f1e' : null, 2);
  }

  // Row 1 Cols 5-7: Slam-Down Ground Shockwave Arcs (3f expanding golden-cyan blast)
  for (let f = 0; f < 3; f++) {
    stampCentered(fx, 5 + f, 1, C, C, 16, 12, (p) => {
      const w = [6, 11, 15][f];
      const h = [4, 7, 9][f];
      const x0 = Math.floor((16 - w) / 2);
      const y0 = 11 - h;
      const outer = f === 0 ? '#ffffff' : f === 1 ? '#ffe859' : '#38e8ff';
      const inner = f === 0 ? '#ffe859' : '#ffffff';
      // Swept dome/ring silhouette along ground base
      p.fillRect(x0, 9, w, 2, outer);
      p.fillRect(x0 + 1, y0, w - 2, 2, outer);
      p.fillRect(x0, y0 + 2, 2, h - 2, outer);
      p.fillRect(x0 + w - 2, y0 + 2, 2, h - 2, outer);
      if (f < 2) {
        p.fillRect(x0 + 2, y0 + 2, Math.max(2, w - 4), 2, inner);
      } else {
        p.set(x0 + 1, y0 - 1, '#ffe859');
        p.set(x0 + w - 2, y0 - 1, '#ffe859');
      }
    }, f < 2 ? '#241438' : null, 2);
  }

  // Row 2: Spinning Cyan & Heaven-Gold Gems
  const gemWidths = [5, 4, 2, 4];
  for (let f = 0; f < 4; f++) {
    const w = gemWidths[f];
    stampCentered(fx, f, 2, C, C, 14, 14, (p) => {
      p.fillEllipse(7, 7, w, 5, '#29c7f0');
      p.fillEllipse(7, 7, Math.max(1, w - 1), 4, '#7bf5ff');
      p.fillRect(6, 4, 2, 3, '#ffffff');
    }, '#0e2845', 2);
    stampCentered(fx, 4 + f, 2, C, C, 14, 14, (p) => {
      p.fillEllipse(7, 7, w, 5, '#e89d1c');
      p.fillEllipse(7, 7, Math.max(1, w - 1), 4, '#ffe26b');
      p.fillRect(6, 4, 2, 3, '#ffffff');
    }, '#331e04', 2);
  }

  // Row 3: Spinning 3D Faceted Hex-Shield Crystal Sphere (4f), Hearts (2f), Mini-Boss Sentinel (2f)
  for (let f = 0; f < 4; f++) {
    stampCentered(fx, f, 3, C, C, 16, 16, (p) => {
      // Deep-teal sphere shell + Fresnel bright cyan rim
      p.fillEllipse(8, 8, 6, 6, '#136b99');
      p.fillEllipse(8, 8, 5, 5, '#29c7f0');
      p.fillEllipse(7, 7, 3, 3, '#7ef7ff');
      // Rotating hexagonal facet ribs inside the orb
      const shift = f - 1;
      p.line(4, 6, 12, 6, '#145a85');
      p.line(4, 10, 12, 10, '#145a85');
      p.line(6 + shift, 3, 6 + shift, 13, '#d9fcff');
      p.line(10 + shift, 3, 10 + shift, 13, '#145a85');
      // Crisp 3D top-left white specular glint + rim highlight
      p.fillRect(5, 4, 2, 2, '#ffffff');
      p.set(11, 11, '#8ef7ff');
      if (f % 2 === 0) p.set(12, 4, '#ffffff');
    }, '#0b2640', 2);
  }
  for (let f = 0; f < 2; f++) {
    stampCentered(fx, 4 + f, 3, C, C, 12, 12, (p) => {
      const col = f === 0 ? '#ff62a8' : '#ffe26b';
      p.fillRect(3, 4, 3, 3, col);
      p.fillRect(7, 4, 3, 3, col);
      p.fillRect(4, 6, 5, 3, col);
      p.fillRect(5, 9, 3, 1, col);
      p.set(4, 4, '#ffffff');
    }, '#2e0e1e', 2);
    // Mini-Boss Sentinel (32x32 native high detail!)
    stampCentered(fx, 6 + f, 3, C, C, 30, 30, (p) => {
      p.shadedRect(5, 6, 20, 18, ['#4e3b7a', '#2e204f', '#1a1130']);
      p.fillRect(2, 10, 4, 10, '#7862ad');
      p.fillRect(24, 10, 4, 10, '#7862ad');
      p.fillEllipse(15, 15, 6, 6, f === 0 ? '#ff3d71' : '#38e8ff');
      p.fillEllipse(15, 15, 3, 3, '#ffffff');
      p.fillRect(9, 4, 12, 3, '#ffd859');
      p.fillRect(9, 23, 12, 3, '#ffd859');
    }, '#0d0817', 1);
  }

  fx.save(path.join(OUT_RUN, 'fx-projectiles-pickups.png'));
}

// ============================================================================
// 3. MINCHU RUN — 9 BESPOKE TEXTURED BIOME GROUND STRIPS (576x96, 64x96 each)
// ============================================================================
function buildGroundTiles() {
  const strip = new PixelCanvas(576, 96);
  const W = 64;
  const H = 96;

  const biomes = [
    // 0 Bedroom Hardwood Planks
    (p) => {
      p.fillRect(0, 0, W, 8, '#f0d8b8');
      p.fillRect(0, 8, W, 3, '#a67b56');
      p.shadedRect(0, 11, W, H - 11, ['#c99e74', '#b0835a', '#8c6340']);
      for (let y = 24; y < H; y += 16) {
        p.fillRect(0, y, W, 2, '#785232');
        p.fillRect((y * 3) % W, y - 14, 2, 14, '#785232');
      }
    },
    // 1 Pampanga Sunset Asphalt Street
    (p) => {
      p.fillRect(0, 0, W, 8, '#b5998c');
      p.fillRect(0, 8, W, 3, '#543f38');
      p.ditherRect(0, 11, W, H - 11, '#5e4842', '#4d3a35', 0.35);
      p.fillRect(8, 34, 24, 5, '#e8c468');
    },
    // 2 Neon Cyber Grid Metallic Deck
    (p) => {
      p.fillRect(0, 0, W, 6, '#5cf2ff');
      p.fillRect(0, 6, W, 4, '#1b4f78');
      p.shadedRect(0, 10, W, H - 10, ['#1b1c45', '#131333', '#0b0b21']);
      for (let x = 0; x < W; x += 16) p.fillRect(x, 10, 2, H - 10, '#2e2b6b');
      for (let y = 26; y < H; y += 20) p.fillRect(0, y, W, 2, '#2e2b6b');
      p.fillRect(6, 16, 4, 4, '#ff4da6');
      p.fillRect(38, 16, 4, 4, '#38e8ff');
    },
    // 3 Starlight Concrete Rooftop Parapet
    (p) => {
      p.fillRect(0, 0, W, 8, '#9eb0c4');
      p.fillRect(0, 8, W, 3, '#465466');
      p.ditherRect(0, 11, W, H - 11, '#516075', '#424f63', 0.4);
      p.fillRect(30, 11, 2, H - 11, '#2f3a4a');
      p.fillRect(0, 34, W, 2, '#354154');
    },
    // 4 Cloud Kingdom Gold-Trimmed Marble Sky-Bridge (High Contrast!)
    (p) => {
      p.fillRect(0, 0, W, 5, '#ffd86b');
      p.fillRect(0, 5, W, 4, '#b88628');
      p.shadedRect(0, 9, W, H - 9, ['#e0eaf5', '#bfd2e6', '#9ab4d1']);
      for (let x = 0; x < W; x += 32) p.fillRect(x, 9, 2, H - 9, '#8aa5c2');
      p.fillRect(0, 32, W, 2, '#8aa5c2');
    },
    // 5 Pastel Arcade Promenade Checkered Tile
    (p) => {
      p.fillRect(0, 0, W, 7, '#fff2fa');
      p.fillRect(0, 7, W, 3, '#cf8eb8');
      for (let y = 10; y < H; y += 16) {
        for (let x = 0; x < W; x += 16) {
          const even = ((x / 16) + Math.floor((y - 10) / 16)) % 2 === 0;
          p.fillRect(x, y, 16, 16, even ? '#594e78' : '#4a4066');
        }
      }
    },
    // 6 Sunset Mesa Cracked Sandstone Trail
    (p) => {
      p.fillRect(0, 0, W, 8, '#f0a65b');
      p.fillRect(0, 8, W, 3, '#8f4722');
      p.shadedRect(0, 11, W, H - 11, ['#a6552c', '#854020', '#632d16']);
      p.fillRect(10, 22, 18, 2, '#522410');
      p.fillRect(36, 42, 20, 2, '#522410');
      p.fillRect(20, 62, 14, 3, '#c7723e');
    },
    // 7 Enchanted Dungeon Chiseled Flagstones
    (p) => {
      p.fillRect(0, 0, W, 7, '#8f84ab');
      p.fillRect(0, 7, W, 3, '#332c45');
      p.shadedRect(0, 10, W, H - 10, ['#4c4263', '#39314d', '#282236']);
      for (let y = 26; y < H; y += 20) {
        p.fillRect(0, y, W, 2, '#1e1929');
        p.fillRect((y * 2) % W, y - 18, 2, 18, '#1e1929');
      }
      p.fillRect(12, 12, 10, 3, '#675b85');
    },
    // 8 Synthwave Crystal Coast Boardwalk Deck
    (p) => {
      p.fillRect(0, 0, W, 6, '#5cf2ff');
      p.fillRect(0, 6, W, 3, '#ff4db8');
      p.shadedRect(0, 9, W, H - 9, ['#24194d', '#191138', '#100a26']);
      for (let x = 0; x < W; x += 16) p.fillRect(x, 9, 2, H - 9, '#3d2878');
      p.fillRect(0, 28, W, 2, '#4a2b8f');
      p.fillRect(0, 52, W, 2, '#3d2275');
    },
  ];

  biomes.forEach((drawFn, idx) => {
    const tile = new PixelCanvas(W, H);
    drawFn(tile);
    strip.blit(tile, idx * W, 0);
  });

  strip.save(path.join(OUT_RUN, 'tiles-ground.png'));
}

// ============================================================================
// 4. MINCHU SNAKE — SEAMLESS 32x32 SPRITE ATLAS (256x192, 8 cols x 6 rows)
// Row 0: Snake Head Normal (0:R, 1:L, 2:U, 3:D) | Open-Mouth Anticipation (4:R, 5:L, 6:U, 7:D)
// Row 1: Body Straight (0:H, 1:V) | Rounded Corner Elbows (2:NE, 3:NW, 4:SE, 5:SW) | Plump Digest (6:H, 7:V)
// Row 2: Tapered Tail (0:R, 1:L, 2:U, 3:D) | Mint Catnip (4,5) | Ghost Yarn (6,7)
// Row 3: Regular Minchu Treat (4 frames, 0..3) — matched to minchu-sheet.png!
// Row 4: 0.01% Golden Minchu Treat (4 frames, 0..3)
// ============================================================================
function buildSnakeAtlas() {
  const atlas = new PixelCanvas(256, 160);
  const C = 32;

  const rotateCanvas = (src, dir) => {
    const out = new PixelCanvas(src.width, src.height);
    const w = src.width;
    const h = src.height;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = src.get(x, y);
        if (c[3] === 0) continue;
        if (dir === 'RIGHT') out.set(x, y, c, false);
        else if (dir === 'LEFT') out.set(w - 1 - x, y, c, false);
        else if (dir === 'DOWN') out.set(h - 1 - y, x, c, false);
        else if (dir === 'UP') out.set(y, w - 1 - x, c, false);
      }
    }
    return out;
  };

  // Helper: draw right-facing snake head on 32x32, then rotate to all 4 dirs
  const makeHead = (openMouth) => {
    const p = new PixelCanvas(C, C);
    // Seamless left neck join flush to x=0
    p.fillRect(0, 6, 18, 20, '#2dbd84');
    p.fillRect(0, 8, 16, 4, '#6cf2ba');
    p.fillRect(0, 22, 16, 4, '#1b855c');
    // Snout dome
    p.fillEllipse(18, 16, 10, 10, '#3be09c');
    p.fillEllipse(17, 13, 7, 5, '#8af7ca');
    if (openMouth) {
      // Excited open mouth + forked pink tongue!
      p.fillRect(24, 13, 6, 6, '#361224');
      p.fillRect(26, 15, 5, 2, '#ff5c8d');
      p.set(31, 14, '#ff5c8d');
      p.set(31, 17, '#ff5c8d');
    } else {
      // Subtle flicking tongue tip
      p.fillRect(28, 15, 3, 2, '#ff5c8d');
    }
    // Crisp dark top/bottom borders
    p.fillRect(0, 5, 18, 2, '#0c2920');
    p.fillRect(0, 25, 18, 2, '#0c2920');
    // Expressive eyes
    p.fillRect(15, 9, 5, 5, '#0b1721');
    p.fillRect(15, 18, 5, 5, '#0b1721');
    p.fillRect(16, 10, 2, 2, '#ffffff');
    p.fillRect(16, 19, 2, 2, '#ffffff');
    p.applyOutline('#0c2920', '#0c2920');
    return p;
  };

  const dirs = ['RIGHT', 'LEFT', 'UP', 'DOWN'];
  const headNorm = makeHead(false);
  const headOpen = makeHead(true);
  dirs.forEach((d, i) => {
    atlas.blit(rotateCanvas(headNorm, d), i * C, 0);
    atlas.blit(rotateCanvas(headOpen, d), (4 + i) * C, 0);
  });

  // Row 1: Seamless Body Segments (flush 0..31 edges so zero gaps!)
  const bodyH = new PixelCanvas(C, C);
  bodyH.fillRect(0, 5, C, 2, '#0c2920');
  bodyH.fillRect(0, 7, C, 18, '#28b57d');
  bodyH.fillRect(0, 8, C, 4, '#62ebb3');
  bodyH.fillRect(0, 21, C, 4, '#197d56');
  bodyH.fillRect(0, 25, C, 2, '#0c2920');
  // Subtle diamond scale detail
  bodyH.fillRect(12, 13, 8, 6, '#39cf92');
  atlas.blit(bodyH, 0, C);
  atlas.blit(rotateCanvas(bodyH, 'DOWN'), C, C);

  // Rounded Corner Elbows (Cols 2:NE, 3:NW, 4:SE, 5:SW)
  // Base elbow connects RIGHT (+x) and DOWN (+y) = SE
  const makeElbow = (connA, connB) => {
    const p = new PixelCanvas(C, C);
    const hasR = connA === 'R' || connB === 'R';
    const hasL = connA === 'L' || connB === 'L';
    const hasU = connA === 'U' || connB === 'U';
    const hasD = connA === 'D' || connB === 'D';
    // Center rounded joint
    p.fillEllipse(16, 16, 10, 10, '#28b57d');
    if (hasR) p.fillRect(16, 7, 16, 18, '#28b57d');
    if (hasL) p.fillRect(0, 7, 16, 18, '#28b57d');
    if (hasU) p.fillRect(7, 0, 18, 16, '#28b57d');
    if (hasD) p.fillRect(7, 16, 18, 16, '#28b57d');
    // Highlight curve
    p.fillEllipse(15, 14, 5, 5, '#62ebb3');
    p.applyOutline('#0c2920', '#0c2920');
    // Cleanly keep connecting edges open (no border wall sealing the seam)
    if (hasR) p.fillRect(30, 7, 2, 18, '#28b57d');
    if (hasL) p.fillRect(0, 7, 2, 18, '#28b57d');
    if (hasU) p.fillRect(7, 0, 18, 2, '#28b57d');
    if (hasD) p.fillRect(7, 30, 18, 2, '#28b57d');
    return p;
  };
  atlas.blit(makeElbow('U', 'R'), 2 * C, C); // NE
  atlas.blit(makeElbow('U', 'L'), 3 * C, C); // NW
  atlas.blit(makeElbow('D', 'R'), 4 * C, C); // SE
  atlas.blit(makeElbow('D', 'L'), 5 * C, C); // SW

  // Row 2: Tapered Tails (pointing away from body; Col 0 connects RIGHT)
  const tailRight = new PixelCanvas(C, C);
  tailRight.fillRect(18, 7, 14, 18, '#28b57d');
  tailRight.fillRect(10, 10, 10, 12, '#28b57d');
  tailRight.fillRect(4, 13, 8, 6, '#1f9667');
  tailRight.fillRect(16, 9, 14, 3, '#62ebb3');
  tailRight.applyOutline('#0c2920', '#0c2920');
  tailRight.fillRect(30, 7, 2, 18, '#28b57d');
  dirs.forEach((d, i) => atlas.blit(rotateCanvas(tailRight, d), i * C, 2 * C));

  // Row 2 Cols 4-5: Mint Catnip Bonus Treat (Slow-Mo)
  for (let f = 0; f < 2; f++) {
    stampCentered(atlas, 4 + f, 2, C, C, 14, 14, (p) => {
      p.fillEllipse(6, 7 - f, 4, 3, '#38e89e');
      p.fillEllipse(9, 8 - f, 4, 3, '#72ffc4');
      p.fillRect(6, 10 - f, 2, 3, '#1e8c5c');
      p.set(5, 6 - f, '#ffffff');
    }, '#0b2b1e', 2);
    // Row 2 Cols 6-7: Ghost Yarn Bonus Treat (Phantom Tail)
    stampCentered(atlas, 6 + f, 2, C, C, 14, 14, (p) => {
      p.fillEllipse(7, 7 - f, 5, 5, '#59e0ff');
      p.fillRect(4, 5 - f, 6, 1, '#ffffff');
      p.fillRect(4, 8 - f, 6, 1, '#c7f7ff');
      p.fillRect(5, 6 - f, 2, 2, '#0e2845');
      p.fillRect(8, 6 - f, 2, 2, '#0e2845');
    }, '#0e2845', 2);
  }

  // Row 3 & Row 4: Animated Regular Minchu & 0.01% Golden Minchu (4 frames each, crisp 32x32!)
  const drawMinchuTile = (row, golden) => {
    for (let f = 0; f < 4; f++) {
      const bob = f % 2 === 1 ? -1 : 0;
      const blink = f === 3;
      const p = new PixelCanvas(C, C);
      const earBase = golden ? '#d99518' : '#9aa3b0';
      const earIn = golden ? '#fff5b8' : '#f5a6ba';
      const headMid = golden ? '#ffd23f' : '#c7cfd9';
      const headHi = golden ? '#fff7bd' : '#e6ebf2';
      const stripe = golden ? '#a66208' : '#4e5766';
      const muzzle = golden ? '#fff2b0' : '#f7f9fc';
      const nose = golden ? '#ff4d70' : '#ee7c9a';
      const collar = golden ? '#d92648' : '#ec5b88';
      const bell = golden ? '#ffffff' : '#ffd859';

      // Soft ground shadow
      p.fillEllipse(16, 28, 9, 2, 'rgba(6, 10, 18, 0.45)');
      // Ears
      p.fillRect(6, 5 + bob, 6, 7, earBase);
      p.fillRect(20, 5 + bob, 6, 7, earBase);
      p.fillRect(8, 7 + bob, 3, 4, earIn);
      p.fillRect(21, 7 + bob, 3, 4, earIn);
      // Plump head
      p.fillEllipse(16, 16 + bob, 11, 9, headMid);
      p.fillRect(10, 8 + bob, 12, 3, headHi);
      // Tabby forehead stripes
      p.fillRect(12, 7 + bob, 2, 5, stripe);
      p.fillRect(15, 7 + bob, 2, 4, stripe);
      p.fillRect(18, 7 + bob, 2, 5, stripe);
      // Cheek stripes
      p.fillRect(6, 15 + bob, 3, 2, stripe);
      p.fillRect(23, 15 + bob, 3, 2, stripe);
      // Fluffy muzzle
      p.fillEllipse(16, 20 + bob, 7, 4, muzzle);
      // Expressive eyes
      if (blink) {
        p.fillRect(10, 15 + bob, 4, 2, '#1a141e');
        p.fillRect(18, 15 + bob, 4, 2, '#1a141e');
      } else {
        p.fillRect(10, 13 + bob, 4, 4, '#1a141e');
        p.fillRect(18, 13 + bob, 4, 4, '#1a141e');
        p.set(11, 14 + bob, '#ffffff');
        p.set(19, 14 + bob, '#ffffff');
      }
      // Nose
      p.fillRect(15, 18 + bob, 2, 2, nose);
      // Collar + Bell
      p.fillRect(9, 24 + bob, 14, 3, collar);
      p.fillRect(14, 26 + bob, 4, 3, bell);

      p.applyOutline(golden ? '#2e1b04' : '#1b1624', golden ? '#2e1b04' : '#1b1624');

      // Orbiting sparkles for Golden Minchu
      if (golden) {
        const sp = [
          [3, 4],
          [27, 6],
          [26, 25],
          [4, 23],
        ];
        const [sx, sy] = sp[f];
        p.fillRect(sx, sy - 1, 1, 3, '#ffffff');
        p.fillRect(sx - 1, sy, 3, 1, '#ffffff');
      }
      atlas.blit(p, f * C, row * C);
    }
  };

  drawMinchuTile(3, false);
  drawMinchuTile(4, true);

  atlas.save(path.join(OUT_SNAKE, 'snake-atlas.png'));
}

buildTerrainAtlas();
buildCreaturesAtlas();
buildFxAtlas();
buildGroundTiles();
buildSnakeAtlas();
console.log(
  '[build-game-atlases] Generated terrain-biomes.png, creatures-biomes.png, fx-projectiles-pickups.png, tiles-ground.png, and snake-atlas.png'
);
