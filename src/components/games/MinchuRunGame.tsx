import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  dbGet,
  dbSet,
  DEFAULT_RUNNER_PROGRESS,
  type RunnerProgress,
} from '../../storage/pixelDb';
import {
  pixelAudio,
  playBossDefeatSfx,
  playClickSfx,
  playClinkSfx,
  playComboSfx,
  playDiscoverySfx,
  playEnemyPopSfx,
  playHopSfx,
  playHurtSfx,
  playShieldAcquireSfx,
  playShieldCrackSfx,
  playShootSfx,
  playSlamSfx,
} from '../../audio/pixelAudio';
import { achievementStore } from '../../achievements/achievementStore';

type RunStatus = 'ready' | 'playing' | 'gameover';
type MenuView = 'main' | 'howto' | 'worlds';

interface BiomeDef {
  id: number;
  name: string;
  skyTop: string;
  skyBot: string;
  farColor: string;
  midColor: string;
  hazeRgb: [number, number, number];
  hazeAlpha: number;
  parapetColor: string;
  accent: string;
  overheadObs: string;
  featuredCreature: string;
}

export const BIOMES: BiomeDef[] = [
  {
    id: 1,
    name: 'Bedroom Hallway',
    skyTop: '#241c33',
    skyBot: '#3d304d',
    farColor: '#2c223b',
    midColor: '#362a47',
    hazeRgb: [58, 42, 68],
    hazeAlpha: 0.38,
    parapetColor: '#543c32',
    accent: '#f7c17c',
    overheadObs: 'shelf-beam',
    featuredCreature: 'Tin Mecha-Teddy',
  },
  {
    id: 2,
    name: 'Pampanga Sunset',
    skyTop: '#331942',
    skyBot: '#d96c4c',
    farColor: '#4c2247',
    midColor: '#662f4b',
    hazeRgb: [217, 108, 76],
    hazeAlpha: 0.34,
    parapetColor: '#473036',
    accent: '#ffdf73',
    overheadObs: 'awning-beam',
    featuredCreature: 'Bronze Carabao-Bot',
  },
  {
    id: 3,
    name: 'Neon Cyber Grid',
    skyTop: '#080821',
    skyBot: '#25134d',
    farColor: '#130c33',
    midColor: '#1e1447',
    hazeRgb: [37, 19, 77],
    hazeAlpha: 0.44,
    parapetColor: '#2c2659',
    accent: '#38e8ff',
    overheadObs: 'laser-gate',
    featuredCreature: 'Aegis Riot-Mech',
  },
  {
    id: 4,
    name: 'Starlight Rooftops',
    skyTop: '#0a1226',
    skyBot: '#1d3054',
    farColor: '#121d38',
    midColor: '#1b2b4a',
    hazeRgb: [29, 48, 84],
    hazeAlpha: 0.4,
    parapetColor: '#313d52',
    accent: '#a3ebff',
    overheadObs: 'pipe-beam',
    featuredCreature: 'Iron Gargoyle Hound',
  },
  {
    id: 5,
    name: 'Cloud Kingdom',
    skyTop: '#3472bd',
    skyBot: '#9ed7fa',
    farColor: '#63a1d9',
    midColor: '#7eb7e6',
    hazeRgb: [158, 215, 250],
    hazeAlpha: 0.32,
    parapetColor: '#c9a65b',
    accent: '#ffe47d',
    overheadObs: 'stalactite-arch',
    featuredCreature: 'Aurelia Sky-Golem',
  },
  {
    id: 6,
    name: 'Pastel Arcade Street',
    skyTop: '#4c3d75',
    skyBot: '#cc8eb3',
    farColor: '#5c4a85',
    midColor: '#705896',
    hazeRgb: [154, 108, 168],
    hazeAlpha: 0.45,
    parapetColor: '#574675',
    accent: '#7bf0e3',
    overheadObs: 'arcade-awning',
    featuredCreature: 'Claw-Crane Juggernaut',
  },
  {
    id: 7,
    name: 'Sunset Mesa Canyon',
    skyTop: '#2b1e3b',
    skyBot: '#cf7242',
    farColor: '#63302b',
    midColor: '#87432e',
    hazeRgb: [196, 104, 58],
    hazeAlpha: 0.38,
    parapetColor: '#5c2d1f',
    accent: '#ffd875',
    overheadObs: 'rock-arch',
    featuredCreature: 'Obsidian Scorpion-Tank',
  },
  {
    id: 8,
    name: 'Enchanted Dungeon Keep',
    skyTop: '#0c0817',
    skyBot: '#241738',
    farColor: '#171026',
    midColor: '#211736',
    hazeRgb: [36, 22, 56],
    hazeAlpha: 0.48,
    parapetColor: '#332847',
    accent: '#ff9640',
    overheadObs: 'rune-portcullis',
    featuredCreature: 'Crimson Warlock-Knight',
  },
  {
    id: 9,
    name: 'Synthwave Crystal Coast',
    skyTop: '#0b0824',
    skyBot: '#381557',
    farColor: '#1b1040',
    midColor: '#291657',
    hazeRgb: [58, 22, 89],
    hazeAlpha: 0.46,
    parapetColor: '#311f66',
    accent: '#ff52b8',
    overheadObs: 'waterfall-arch',
    featuredCreature: 'Amethyst Sea-Titan',
  },
];

// Logical physics coordinates stay 600x240 while the backing canvas renders at exact 2x (1200x480)
// so our chunky 2x PNG sprite sheets blit 1:1 with zero mixels and zero physics regression!
const LOGIC_W = 600;
const LOGIC_H = 240;
const SCALE = 2;
const CANVAS_W = LOGIC_W * SCALE; // 1200
const CANVAS_H = LOGIC_H * SCALE; // 480
const GROUND_Y = 196;
const PLAYER_X = 78;
const GRAVITY = 1820;
const JUMP_VEL = -635;
const SLAM_VEL = 1080;

// Rebalanced endless biome growth: Worlds 6–9 reachable in ~2.5m at 1x while looping infinitely!
const BASE_BIOME_SPAN = 550;
const BIOME_GROWTH = 1.16;
const MAX_BIOME_SPAN = 1650;

export const HEAVEN_MIN_SCORE = 1013;
export const HEAVEN_SESSION_CHANCE = 0.25; // 25% chance per run after 1,013 pts
export const HEAVEN_SCORE_MULT = 2.5;

// Vitality & Star-Bolt Combat Constants
const MAX_HEARTS = 2;
const MAX_ENERGY = 5;
const SHOOT_COOLDOWN = 0.18;
const ENERGY_RECHARGE_DELAY = 0.28;
const ENERGY_RECHARGE_RATE = 1 / 0.42; // 1 pip every 0.42s
const PLAYER_BULLET_SPEED = 560;

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return `rgb(${Math.round(ar + (br - ar) * t)}, ${Math.round(ag + (bg - ag) * t)}, ${Math.round(ab + (bb - ab) * t)})`;
}

function blendBiomePalette(from: BiomeDef, to: BiomeDef, rawT: number): BiomeDef {
  if (rawT >= 1) return to;
  if (rawT <= 0) return from;
  const t = rawT * rawT * (3 - 2 * rawT);
  return {
    ...to,
    skyTop: lerpHex(from.skyTop, to.skyTop, t),
    skyBot: lerpHex(from.skyBot, to.skyBot, t),
    farColor: lerpHex(from.farColor, to.farColor, t),
    midColor: lerpHex(from.midColor, to.midColor, t),
    parapetColor: lerpHex(from.parapetColor, to.parapetColor, t),
    accent: lerpHex(from.accent, to.accent, t),
    hazeRgb: [
      Math.round(from.hazeRgb[0] + (to.hazeRgb[0] - from.hazeRgb[0]) * t),
      Math.round(from.hazeRgb[1] + (to.hazeRgb[1] - from.hazeRgb[1]) * t),
      Math.round(from.hazeRgb[2] + (to.hazeRgb[2] - from.hazeRgb[2]) * t),
    ],
    hazeAlpha: from.hazeAlpha + (to.hazeAlpha - from.hazeAlpha) * t,
  };
}

/**
 * Endless 9-world biome progression with capped gentle growth (+16% up to 1,650 pts/world).
 * Loops infinitely: Loop 1 -> Loop 2 -> Loop 3 ...
 */
export function getBiomeProgress(score: number): {
  stepIndex: number;
  biomeIdx: number;
  loopNum: number;
  inBiome: number;
  biomeSpan: number;
} {
  let stepIndex = 0;
  let remaining = Math.max(0, score);
  let span = BASE_BIOME_SPAN;
  while (remaining >= span) {
    remaining -= span;
    stepIndex += 1;
    span = Math.min(MAX_BIOME_SPAN, Math.round(BASE_BIOME_SPAN * Math.pow(BIOME_GROWTH, stepIndex)));
  }
  return {
    stepIndex,
    biomeIdx: stepIndex % BIOMES.length,
    loopNum: Math.floor(stepIndex / BIOMES.length) + 1,
    inBiome: remaining,
    biomeSpan: span,
  };
}

// Indestructible terrain obstacles (MUST jump or duck — bullets clink off harmlessly!)
interface TerrainObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  biomeRow: number;
  spriteColBase: number; // 0 = low hazard, 2 = tall hazard
  overhead: boolean;
  overheadKind: string;
  phase: number;
}

// Destructible dynamic enemies (DODGE or SHOOT!)
type EnemyKind = 'patroller' | 'hopper' | 'flyer' | 'brute';
interface Enemy {
  id: number;
  x: number;
  y: number;
  baseY: number;
  vy: number;
  w: number;
  h: number;
  kind: EnemyKind;
  biomeRow: number;
  hp: number;
  maxHp: number;
  speedMult: number;
  hopState: 'run' | 'telegraph' | 'air';
  hopTimer: number;
  hitFlash: number;
  phase: number;
  closeCallAwarded: boolean;
}

interface MiniBoss {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  timer: number;
  fireCooldown: number;
  hitFlash: number;
  retreating: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  heavenTwin: boolean;
  dmg: number;
}

interface ExplosionFx {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
}

interface ShockwaveFx {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
}

interface HeavenPickup {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  heart?: boolean;
  shape?: 'square' | 'heart' | 'hex' | 'star';
  gravity?: number;
  rot?: number;
}

interface Collectible {
  x: number;
  y: number;
  kind: 'gem' | 'shield';
  phase: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface TransitionPortal {
  x: number;
  color: string;
  triggered: boolean;
}

interface RunnerSprites {
  hero: HTMLImageElement | null;
  heaven: HTMLImageElement | null;
  terrain: HTMLImageElement | null;
  creatures: HTMLImageElement | null;
  fx: HTMLImageElement | null;
  ground: HTMLImageElement | null;
}

function loadSprite(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// ============================================================================
// LAYERED ART DIRECTION RENDERERS (5-Layer Depth Stack with Haze Veil!)
// ============================================================================

function drawPixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy += 2) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) / 2) * 2;
    ctx.fillRect(Math.round(cx - span), Math.round(cy + dy), span * 2, 2);
  }
}

function drawSkyLayer(ctx: CanvasRenderingContext2D, biome: BiomeDef) {
  const gy = GROUND_Y * SCALE; // 392
  const sky = ctx.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, biome.skyTop);
  sky.addColorStop(1, biome.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, gy);
}

function drawBiomeScenery(
  ctx: CanvasRenderingContext2D,
  biome: BiomeDef,
  scrollX: number,
  animTime: number
) {
  const gy = GROUND_Y * SCALE; // 392
  const biomeId = biome.id;

  // Subtle twinkling stars on dark skies
  if ([3, 4, 8, 9].includes(biomeId)) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 18; i++) {
      const sx = (((i * 173 - scrollX * 0.08) % CANVAS_W) + CANVAS_W) % CANVAS_W;
      const sy = 20 + (i % 6) * 28;
      const tw = (Math.floor(animTime * 2 + i) % 3) === 0 ? 4 : 2;
      ctx.fillRect(Math.round(sx), sy, tw, 2);
    }
  }

  // True pixel circular sun / moon (NEVER squares or box cutouts!)
  if (biomeId === 2) {
    drawPixelCircle(ctx, 940, 118, 44, 'rgba(255, 218, 128, 0.22)');
    drawPixelCircle(ctx, 940, 118, 30, '#ffe899');
  } else if (biomeId === 4) {
    // True pixel crescent moon via crisp pixel scanline arc
    ctx.fillStyle = '#fff5cc';
    const cx = 180;
    const cy = 78;
    const r = 24;
    for (let dy = -r; dy <= r; dy += 2) {
      const span = Math.sqrt(Math.max(0, r * r - dy * dy));
      const cutSpan = Math.sqrt(Math.max(0, 20 * 20 - (dy + 4) * (dy + 4)));
      for (let dx = -span; dx <= span; dx += 2) {
        if (dx - 8 > -cutSpan && dx - 8 < cutSpan && Math.abs(dy + 4) < 20) continue;
        ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 2, 2);
      }
    }
  } else if (biomeId === 9) {
    // Striped retro synthwave circular moon
    drawPixelCircle(ctx, 980, 96, 38, 'rgba(255, 224, 120, 0.16)');
    ctx.fillStyle = '#ffe582';
    const cx = 980;
    const cy = 96;
    const r = 28;
    for (let dy = -r; dy <= r; dy += 2) {
      if (dy > 4 && dy % 6 === 0) continue; // iconic synthwave horizontal stripes!
      const span = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) / 2) * 2;
      ctx.fillRect(cx - span, cy + dy, span * 2, 2);
    }
  }

  // --- LAYER 1: Bespoke Far Parallax Silhouettes (0.12x scroll, Sat <= 30%, Un-outlined) ---
  ctx.fillStyle = biome.farColor;
  if (biomeId === 1) {
    // Indoor Bedroom Wallpaper Vertical Stripes + Wainscot Molding (NO outdoor skyline hills!)
    const stripeOff = -((scrollX * 0.2) % 64);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let x = stripeOff - 64; x < CANVAS_W + 64; x += 64) {
      ctx.fillRect(Math.round(x), 0, 24, gy);
    }
    // Lower wainscoted wall paneling
    ctx.fillStyle = '#2d233d';
    ctx.fillRect(0, gy - 110, CANVAS_W, 110);
    ctx.fillStyle = '#47365c';
    ctx.fillRect(0, gy - 112, CANVAS_W, 4);
  } else if (biomeId === 2) {
    // Iconic Mt. Arayat sweeping volcanic silhouette ridge!
    const span = 420;
    const off = -((scrollX * 0.12) % span);
    for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
      const x = Math.round(bx);
      for (let step = 0; step < 12; step++) {
        const w = 360 - step * 26;
        const h = 14;
        ctx.fillRect(x + 20 + step * 13, gy - 14 - step * 11, w, h);
      }
    }
  } else if (biomeId === 5) {
    // Rounded sunlit cumulus mountain clouds!
    const span = 280;
    const off = -((scrollX * 0.14) % span);
    for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
      const x = Math.round(bx);
      drawPixelCircle(ctx, x + 70, gy - 44, 52, biome.farColor);
      drawPixelCircle(ctx, x + 135, gy - 66, 62, biome.farColor);
      drawPixelCircle(ctx, x + 210, gy - 36, 46, biome.farColor);
    }
  } else if (biomeId === 7) {
    // Sweeping stepped Monument Valley canyon plateaus
    const span = 340;
    const off = -((scrollX * 0.14) % span);
    for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
      const x = Math.round(bx);
      ctx.fillRect(x + 24, gy - 134, 112, 134);
      ctx.fillRect(x + 4, gy - 84, 152, 84);
      ctx.fillRect(x + 190, gy - 102, 86, 102);
      ctx.fillRect(x + 170, gy - 58, 130, 58);
    }
  } else if (biomeId === 8) {
    // Vaulted pointed Gothic cathedral stone arches
    const span = 220;
    const off = -((scrollX * 0.18) % span);
    for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
      const x = Math.round(bx);
      ctx.fillRect(x, 0, 32, gy);
      ctx.fillRect(x + 32, 0, 188, 56);
      ctx.fillRect(x + 32, 56, 30, 32);
      ctx.fillRect(x + 190, 56, 30, 32);
    }
  } else {
    // Cyber / Rooftop / Pastel / Synthwave varied skyline silhouettes
    const span = 260;
    const off = -((scrollX * 0.14) % span);
    for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
      const x = Math.round(bx);
      ctx.fillRect(x + 8, gy - 122, 74, 122);
      ctx.fillRect(x + 92, gy - 164, 62, 164);
      ctx.fillRect(x + 118, gy - 196, 10, 32);
      ctx.fillRect(x + 168, gy - 94, 80, 94);
    }
  }

  // --- LAYER 2: Muted Mid Scenery (0.28x scroll, Desaturated & Seated Behind Parapet!) ---
  const blink = Math.floor(animTime * 2.4) % 2 === 0;
  const railY = gy - 26;

  switch (biomeId) {
    case 1: {
      // Bedroom: Soft ceiling fairy-light garlands + framed posters high on wall (lower lane stays spotless!)
      const span = 240;
      const off = -((scrollX * 0.28) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        // Hanging fairy light wire + gentle warm glow bulbs near top
        ctx.fillStyle = '#4f3d66';
        ctx.fillRect(x, 38, 240, 2);
        for (let i = 0; i < 6; i++) {
          const dip = Math.round(Math.sin((i / 5) * Math.PI) * 18);
          ctx.fillStyle = (i + (blink ? 1 : 0)) % 2 === 0 ? 'rgba(255, 224, 148, 0.72)' : 'rgba(247, 193, 124, 0.45)';
          ctx.fillRect(x + 18 + i * 38, 40 + dip, 6, 6);
        }
        // Soft framed art on upper wall
        ctx.fillStyle = '#403154';
        ctx.fillRect(x + 76, 114, 62, 48);
        ctx.fillStyle = '#53416b';
        ctx.fillRect(x + 82, 120, 50, 36);
      }
      break;
    }
    case 2: {
      // Pampanga Sunset: Distant rooftop silhouettes + muted dark hanging parols HIGH in sky
      const span = 280;
      const off = -((scrollX * 0.28) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        ctx.fillStyle = biome.midColor;
        ctx.fillRect(x + 20, railY - 56, 86, 56);
        ctx.fillRect(x + 140, railY - 40, 100, 40);
        // Subtle distant utility pole
        ctx.fillRect(x + 118, railY - 110, 6, 110);
        ctx.fillRect(x + 102, railY - 102, 38, 4);
        // Muted distant star lantern high up (never competes with foreground bright parol!)
        const sway = Math.round(Math.sin(animTime * 2 + bx * 0.01) * 4);
        ctx.fillStyle = 'rgba(130, 56, 72, 0.7)';
        ctx.fillRect(x + 210 + sway, 72, 14, 14);
        ctx.fillStyle = 'rgba(255, 212, 130, 0.42)';
        ctx.fillRect(x + 214 + sway, 76, 6, 6);
      }
      break;
    }
    case 3: {
      // Cyber Grid: Muted violet towers + subtle neon signage behind steel guardrail + fine rain
      const span = 280;
      const off = -((scrollX * 0.28) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        ctx.fillStyle = biome.midColor;
        ctx.fillRect(x + 22, railY - 106, 64, 106);
        ctx.fillRect(x + 130, railY - 82, 82, 82);
        // Muted vertical cyber sign (low alpha so foreground neon spikes/lasers dominate!)
        ctx.fillStyle = 'rgba(210, 72, 148, 0.36)';
        ctx.fillRect(x + 36, railY - 94, 14, 48);
        ctx.fillStyle = 'rgba(56, 200, 232, 0.32)';
        ctx.fillRect(x + 148, railY - 68, 34, 16);
      }
      ctx.fillStyle = 'rgba(56, 232, 255, 0.16)';
      for (let i = 0; i < 12; i++) {
        const rx = (((i * 113 - animTime * 280) % CANVAS_W) + CANVAS_W) % CANVAS_W;
        const ry = (((i * 67 + animTime * 380) % (gy - 20)) + (gy - 20)) % (gy - 20);
        ctx.fillRect(Math.round(rx), Math.round(ry), 2, 14);
      }
      break;
    }
    case 4: {
      // Starlight Rooftops: Soft distant windows (30% alpha max) & blinking red beacons high up
      const span = 240;
      const off = -((scrollX * 0.26) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        ctx.fillStyle = biome.midColor;
        ctx.fillRect(x + 18, railY - 88, 76, 88);
        ctx.fillRect(x + 116, railY - 64, 88, 64);
        ctx.fillStyle = 'rgba(255, 224, 145, 0.28)';
        ctx.fillRect(x + 32, railY - 70, 10, 10);
        ctx.fillRect(x + 54, railY - 70, 10, 10);
        ctx.fillRect(x + 136, railY - 48, 10, 10);
        if (blink) {
          ctx.fillStyle = 'rgba(255, 84, 112, 0.65)';
          ctx.fillRect(x + 52, railY - 122, 6, 6);
        }
      }
      break;
    }
    case 5: {
      // Cloud Kingdom: Distant floating ruins & gentle drifting cloud airship
      const span = 340;
      const off = -((scrollX * 0.22) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        ctx.fillStyle = 'rgba(104, 152, 206, 0.45)';
        ctx.fillRect(x + 140, railY - 96, 16, 96);
        ctx.fillRect(x + 206, railY - 96, 16, 96);
        ctx.fillRect(x + 130, railY - 108, 102, 16);
      }
      const shipX = CANVAS_W - (((animTime * 36) % (CANVAS_W + 160)) - 40);
      const shipY = 76 + Math.round(Math.sin(animTime * 2) * 6);
      drawPixelCircle(ctx, shipX + 24, shipY, 16, 'rgba(255, 250, 240, 0.72)');
      ctx.fillStyle = 'rgba(148, 98, 62, 0.68)';
      ctx.fillRect(Math.round(shipX + 14), shipY + 14, 20, 8);
      break;
    }
    case 6: {
      // Pastel Arcade Street: MUTED plum shopfronts & tiny distant vans strictly behind sidewalk rail!
      const span = 300;
      const off = -((scrollX * 0.26) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        // Desaturated pastel shopfront silhouette (ZERO bright white / ZERO RGB blinking bars!)
        ctx.fillStyle = '#6c5691';
        ctx.fillRect(x + 26, railY - 76, 96, 76);
        ctx.fillStyle = '#996d9e';
        ctx.fillRect(x + 22, railY - 82, 104, 12);
        // Muted distant van behind railing (0.7x scale, desaturated slate-blue)
        ctx.fillStyle = '#7382ad';
        ctx.fillRect(x + 168, railY - 34, 62, 34);
        ctx.fillStyle = '#9ca8cc';
        ctx.fillRect(x + 176, railY - 28, 46, 12);
      }
      break;
    }
    case 7: {
      // Sunset Mesa Canyon: Muted terracotta arches & canyon rim silhouettes
      const span = 300;
      const off = -((scrollX * 0.26) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        ctx.fillStyle = biome.midColor;
        ctx.fillRect(x + 36, railY - 90, 26, 90);
        ctx.fillRect(x + 116, railY - 90, 26, 90);
        ctx.fillRect(x + 30, railY - 102, 118, 22);
        ctx.fillRect(x + 196, railY - 54, 68, 54);
      }
      break;
    }
    case 8: {
      // Enchanted Dungeon: Recessed dark stone pilasters, muted banners & dim warm torch halos!
      const span = 280;
      const off = -((scrollX * 0.28) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        ctx.fillStyle = '#271c3d';
        ctx.fillRect(x + 24, 24, 24, railY - 24);
        // Subtle muted torch glow (kept low alpha so violet shadow-slime & crimson mage pop!)
        ctx.fillStyle = 'rgba(255, 148, 56, 0.14)';
        drawPixelCircle(ctx, x + 36, 152, 22, 'rgba(255, 148, 56, 0.14)');
        ctx.fillStyle = '#b85b28';
        ctx.fillRect(x + 33, 144, 6, 10);
        ctx.fillStyle = '#e0a546';
        ctx.fillRect(x + 34, 146, 4, 5);
        // Recessed dark guild banner
        ctx.fillStyle = '#3c2559';
        ctx.fillRect(x + 132, 76, 32, 68);
        ctx.fillStyle = '#7d6338';
        ctx.fillRect(x + 132, 76, 32, 4);
        ctx.fillRect(x + 144, 96, 8, 18);
      }
      break;
    }
    case 9: {
      // Synthwave Crystal Coast: Distant upper floating islands & dark plum palms strictly behind boardwalk rail!
      const span = 340;
      const off = -((scrollX * 0.22) % span);
      for (let bx = off - span; bx < CANVAS_W + span; bx += span) {
        const x = Math.round(bx);
        const floatY = 92 + Math.round(Math.sin(animTime * 1.8 + bx * 0.01) * 6);
        // Distant floating sky island (small scale, muted alpha, waterfall fades BEFORE railY!)
        ctx.fillStyle = 'rgba(66, 150, 120, 0.5)';
        ctx.fillRect(x + 42, floatY, 64, 8);
        ctx.fillStyle = 'rgba(84, 54, 108, 0.55)';
        ctx.fillRect(x + 48, floatY + 8, 52, 16);
        ctx.fillStyle = 'rgba(72, 198, 232, 0.26)';
        ctx.fillRect(x + 68, floatY + 8, 12, Math.max(0, railY - (floatY + 8)));
        // Muted synth-plum swaying palm silhouettes behind boardwalk rail (NEVER neon foreground hues!)
        const sway = Math.round(Math.sin(animTime * 2.5 + bx * 0.02) * 4);
        ctx.fillStyle = '#3b1c6e';
        ctx.fillRect(x + 216, railY - 82, 8, 82);
        ctx.fillStyle = '#5c2882';
        ctx.fillRect(x + 186 + sway, railY - 88, 68, 8);
        ctx.fillRect(x + 196 + sway, railY - 96, 48, 8);
      }
      break;
    }
    default:
      break;
  }
}

function drawHazeAndParapet(ctx: CanvasRenderingContext2D, biome: BiomeDef) {
  const gy = GROUND_Y * SCALE; // 392
  const railY = gy - 26;

  // --- LAYER 3: MANDATORY ATMOSPHERIC HAZE VEIL + SUB-HORIZON PARAPET/RAILING ---
  // Immediately separates ALL background scenery from the interactive gameplay track!
  const [hr, hg, hb] = biome.hazeRgb;
  const haze = ctx.createLinearGradient(0, gy - 190, 0, gy);
  haze.addColorStop(0, `rgba(${hr}, ${hg}, ${hb}, 0)`);
  haze.addColorStop(1, `rgba(${hr}, ${hg}, ${hb}, ${biome.hazeAlpha.toFixed(2)})`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, gy - 190, CANVAS_W, 190);

  // Subtle midground parapet/railing line sealing the background behind the running lane
  ctx.fillStyle = biome.parapetColor;
  ctx.fillRect(0, railY, CANVAS_W, 4);
  ctx.fillStyle = 'rgba(10, 8, 18, 0.32)';
  ctx.fillRect(0, railY + 4, CANVAS_W, gy - (railY + 4));
}

function drawHexEnergySphere(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  activeDuck: boolean,
  heavenRescued: boolean,
  animTime: number,
  acquireTimer: number
) {
  // Adaptive ellipsoid geometry covering Solo / Heaven Tandem x Standing / Ducking
  const cx = heavenRescued ? (activeDuck ? px + 36 : px + 38) : activeDuck ? px + 48 : px + 46;
  const cy = activeDuck ? py - 31 : py - 49;
  const baseRx = heavenRescued ? (activeDuck ? 68 : 68) : activeDuck ? 60 : 58;
  const baseRy = heavenRescued ? (activeDuck ? 36 : 55) : activeDuck ? 36 : 52;

  // Gentle breathing pulse + spring-in overshoot during acquire animation
  let scale = 1 + Math.sin(animTime * 5.2) * 0.025;
  if (acquireTimer > 0) {
    const p = 1 - acquireTimer / 0.48; // 0 -> 1
    scale *= p < 0.6 ? 0.42 + (p / 0.6) * 0.72 : 1.14 - ((p - 0.6) / 0.4) * 0.14;
  }
  const rx = baseRx * scale;
  const ry = baseRy * scale;

  ctx.save();

  // 1) Soft Outer Corona Glow
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const corona = ctx.createRadialGradient(0, 0, rx * 0.85, 0, 0, rx * 1.18);
  corona.addColorStop(0, 'rgba(56, 232, 255, 0.28)');
  corona.addColorStop(1, 'rgba(56, 232, 255, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2) Clipped 3D Sphere Interior (Fresnel Gradient + Spherical-Warped Hex Honeycomb + Specular)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Fresnel energy gradient (clear center -> glowing cyan grazing rim)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const fresnel = ctx.createRadialGradient(-rx * 0.16, -rx * 0.18, rx * 0.08, 0, 0, rx);
  fresnel.addColorStop(0, 'rgba(72, 232, 255, 0.03)');
  fresnel.addColorStop(0.58, 'rgba(56, 232, 255, 0.12)');
  fresnel.addColorStop(0.84, 'rgba(72, 232, 255, 0.34)');
  fresnel.addColorStop(1, 'rgba(180, 252, 255, 0.68)');
  ctx.fillStyle = fresnel;
  ctx.fillRect(-rx - 2, -rx - 2, rx * 2 + 4, rx * 2 + 4);
  ctx.restore();

  // Spherical-warped rotating flat-topped hexagonal honeycomb grid
  const hexR = 13;
  const hexW = hexR * 1.5;
  const hexH = hexR * Math.sqrt(3);
  const scrollU = (animTime * 22) % (hexR * 3);
  const scrollV = Math.sin(animTime * 1.4) * 6;
  const warpPt = (ux: number, uy: number): [number, number] => {
    const nx = Math.max(-1.1, Math.min(1.1, ux / rx));
    const ny = Math.max(-1.1, Math.min(1.1, uy / ry));
    const d2 = Math.min(1.25, nx * nx + ny * ny);
    const k = 1 - 0.14 * d2;
    return [cx + ux * k, cy + uy * k];
  };

  ctx.lineWidth = 1.5;
  const cols = Math.ceil((rx * 2.4) / hexW);
  const rows = Math.ceil((ry * 2.4) / hexH);
  for (let gx = -cols; gx <= cols; gx++) {
    for (let gyIdx = -rows; gyIdx <= rows; gyIdx++) {
      const hx = gx * hexW + scrollU - hexR * 1.5;
      const hy = gyIdx * hexH + (gx & 1 ? hexH * 0.5 : 0) + scrollV;
      const nx = hx / rx;
      const ny = hy / ry;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1.25) continue;

      const shimmerHash = Math.sin(gx * 12.7 + gyIdx * 31.3 + Math.floor(animTime * 3.5) * 1.9);
      const isTwinkle = shimmerHash > 0.84;

      ctx.beginPath();
      for (let v = 0; v < 6; v++) {
        const ang = (Math.PI / 3) * v;
        const [wx, wy] = warpPt(hx + Math.cos(ang) * (hexR - 0.6), hy + Math.sin(ang) * (hexR - 0.6));
        if (v === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.closePath();

      if (isTwinkle) {
        ctx.fillStyle = 'rgba(186, 252, 255, 0.28)';
        ctx.fill();
      }
      const edgeAlpha = Math.min(0.68, 0.22 + 0.44 * Math.min(1, d2));
      ctx.strokeStyle = `rgba(112, 244, 255, ${edgeAlpha.toFixed(2)})`;
      ctx.stroke();
    }
  }

  // 3D Top-Left Specular Highlight Crescent + Crisp Pixel Glint
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.84, ry * 0.84, 0, Math.PI * 1.14, Math.PI * 1.44);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(cx - rx * 0.48), Math.round(cy - ry * 0.48), 6, 4);
  ctx.fillRect(Math.round(cx - rx * 0.48 + 2), Math.round(cy - ry * 0.48 - 2), 4, 8);

  // Subtle Bottom-Right Cool Indigo Rim Bounce
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.88, ry * 0.88, 0, Math.PI * 0.14, Math.PI * 0.44);
  ctx.strokeStyle = 'rgba(130, 178, 255, 0.48)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.restore(); // End clipped interior

  // 3) Crisp Dual-Tone 3D Rim Perimeter (deep teal shadow + electric cyan Fresnel edge)
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 1.5, ry + 1.5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(14, 73, 110, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(107, 246, 255, 0.94)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Expanding cyan hex-shockwave ring on fresh Shield Acquire!
  if (acquireTimer > 0) {
    const p = 1 - acquireTimer / 0.48;
    const ringR = 26 + p * 92;
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = '#9cf9ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let v = 0; v < 6; v++) {
      const ang = (Math.PI / 3) * v + p * 0.5;
      const vx = cx + Math.cos(ang) * ringR;
      const vy = cy + Math.sin(ang) * ringR * 0.82;
      if (v === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

function drawOverheadBarrier(
  ctx: CanvasRenderingContext2D,
  obs: TerrainObstacle,
  accent: string,
  animTime: number
) {
  const x = Math.round(obs.x * SCALE);
  const w = Math.round(obs.w * SCALE);
  const bottom = Math.round((obs.y + obs.h) * SCALE);
  const blink = Math.floor(animTime * 5) % 2 === 0;

  // Dark 1px sel-out perimeter on every overhead barrier so the safe duck slot is unmistakable!
  ctx.fillStyle = '#140f1f';
  ctx.fillRect(x - 4, 0, w + 8, bottom + 2);

  switch (obs.overheadKind) {
    case 'shelf-beam':
      ctx.fillStyle = '#6b3e26';
      ctx.fillRect(x, 0, w, bottom);
      ctx.fillStyle = '#8f5738';
      ctx.fillRect(x + 6, 0, w - 12, bottom - 12);
      ctx.fillStyle = '#d94c4c';
      ctx.fillRect(x - 2, bottom - 20, w + 4, 20);
      ctx.fillStyle = blink ? '#ffdf73' : '#fff5bf';
      for (let lx = x + 8; lx < x + w - 8; lx += 20) {
        ctx.fillRect(lx, bottom - 8, 8, 6);
      }
      break;
    case 'awning-beam':
      ctx.fillStyle = '#3b2438';
      ctx.fillRect(x, 0, w, bottom - 26);
      ctx.fillStyle = '#e04f3e';
      ctx.fillRect(x - 2, bottom - 26, w + 4, 26);
      ctx.fillStyle = '#fff1d6';
      for (let sx = x; sx < x + w; sx += 24) ctx.fillRect(sx, bottom - 26, 12, 26);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 2, bottom - 6, w + 4, 6);
      break;
    case 'laser-gate':
      ctx.fillStyle = '#20264a';
      ctx.fillRect(x - 2, 0, w + 4, 48);
      ctx.fillStyle = blink ? 'rgba(255, 61, 139, 0.65)' : 'rgba(255, 61, 139, 0.44)';
      ctx.fillRect(x + 4, 48, w - 8, bottom - 48);
      ctx.fillStyle = '#ff4da6';
      ctx.fillRect(x + Math.floor(w / 2) - 8, 48, 16, bottom - 48);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + Math.floor(w / 2) - 2, 48, 4, bottom - 48);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(x - 2, bottom - 10, w + 4, 10);
      break;
    case 'arcade-awning':
      ctx.fillStyle = '#5f4987';
      ctx.fillRect(x, 0, w, bottom - 26);
      ctx.fillStyle = '#ff72ad';
      ctx.fillRect(x - 2, bottom - 26, w + 4, 26);
      ctx.fillStyle = '#7bf0e3';
      for (let sx = x; sx < x + w; sx += 24) ctx.fillRect(sx, bottom - 26, 12, 26);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 2, bottom - 6, w + 4, 6);
      break;
    case 'rock-arch':
      ctx.fillStyle = '#7a3c24';
      ctx.fillRect(x, 0, w, bottom);
      ctx.fillStyle = '#c96f38';
      ctx.fillRect(x + 6, 0, w - 12, bottom - 16);
      ctx.fillStyle = '#f0a75b';
      ctx.fillRect(x + 12, bottom - 34, w - 24, 18);
      ctx.fillStyle = '#5ec452';
      ctx.fillRect(x + 8, bottom - 10, 16, 10);
      break;
    case 'rune-portcullis':
      ctx.fillStyle = '#241c36';
      ctx.fillRect(x, 0, w, bottom - 10);
      ctx.fillStyle = '#62567d';
      for (let bx = x + 8; bx < x + w - 4; bx += 20) ctx.fillRect(bx, 0, 8, bottom - 8);
      ctx.fillStyle = '#3b2e59';
      ctx.fillRect(x - 2, bottom - 26, w + 4, 18);
      ctx.fillStyle = blink ? '#ff62b8' : '#c98aff';
      for (let rx = x + 10; rx < x + w - 10; rx += 20) ctx.fillRect(rx, bottom - 20, 8, 8);
      ctx.fillStyle = '#d4d9e8';
      for (let sx = x + 8; sx < x + w - 8; sx += 20) ctx.fillRect(sx, bottom - 8, 8, 8);
      break;
    case 'waterfall-arch':
      ctx.fillStyle = '#38225e';
      ctx.fillRect(x, 0, w, bottom - 26);
      ctx.fillStyle = '#4ad982';
      ctx.fillRect(x - 2, bottom - 30, w + 4, 10);
      ctx.fillStyle = '#52e8ff';
      ctx.fillRect(x + 4, bottom - 20, w - 8, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 12 + (blink ? 4 : 0), bottom - 16, 8, 12);
      break;
    case 'pipe-beam':
      ctx.fillStyle = '#47556b';
      ctx.fillRect(x, 0, w, bottom);
      ctx.fillStyle = '#6b7e99';
      ctx.fillRect(x + 8, 0, w - 16, bottom - 22);
      ctx.fillStyle = '#f2be38';
      ctx.fillRect(x - 2, bottom - 20, w + 4, 20);
      ctx.fillStyle = '#181c26';
      for (let sx = x; sx < x + w; sx += 20) ctx.fillRect(sx, bottom - 20, 10, 20);
      break;
    default: // stalactite-arch
      ctx.fillStyle = '#4f6d9e';
      ctx.fillRect(x, 0, w, bottom - 22);
      ctx.fillStyle = '#7fe9ff';
      ctx.fillRect(x + 4, bottom - 34, w - 8, 26);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 12, bottom - 28, 8, 18);
      break;
  }

  // Crisp downward DUCK chevron cue
  ctx.fillStyle = '#ffe27a';
  const mid = x + Math.floor(w / 2);
  ctx.fillRect(mid - 10, bottom - 32, 20, 4);
  ctx.fillRect(mid - 6, bottom - 28, 12, 4);
  ctx.fillRect(mid - 2, bottom - 24, 4, 4);
}

interface MinchuRunGameProps {
  controlsHost: HTMLElement | null;
  isTouch: boolean;
}

export function MinchuRunGame({ controlsHost, isTouch }: MinchuRunGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spritesRef = useRef<RunnerSprites>({
    hero: null,
    heaven: null,
    terrain: null,
    creatures: null,
    fx: null,
    ground: null,
  });

  const [status, setStatus] = useState<RunStatus>('ready');
  const [menuView, setMenuView] = useState<MenuView>('main');
  const [playHover, setPlayHover] = useState(false);
  const [sfxOn, setSfxOn] = useState(() => pixelAudio.isEnabled());
  const [score, setScore] = useState(0);
  const [kills, setKills] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [hurtPulse, setHurtPulse] = useState(0);
  const [shieldPulse, setShieldPulse] = useState(0);
  const [energyPips, setEnergyPips] = useState(MAX_ENERGY);
  const [biomeIndex, setBiomeIndex] = useState(0);
  const [loopCount, setLoopCount] = useState(1);
  const [isAirborne, setIsAirborne] = useState(false);
  const [isDucking, setIsDucking] = useState(false);
  const [heavenRescued, setHeavenRescued] = useState(false);
  const [hasShield, setHasShield] = useState(false);
  const [progress, setProgress] = useState<RunnerProgress>(DEFAULT_RUNNER_PROGRESS);

  const statusRef = useRef<RunStatus>('ready');
  const menuViewRef = useRef<MenuView>('main');
  menuViewRef.current = menuView;
  const playHoverRef = useRef(false);
  playHoverRef.current = playHover;
  const progressRef = useRef<RunnerProgress>(DEFAULT_RUNNER_PROGRESS);
  progressRef.current = progress;

  const simRef = useRef({
    y: GROUND_Y,
    vy: 0,
    onGround: true,
    wasSlamming: false,
    duckHeld: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    shootCooldown: 0,
    shootAnimTimer: 0,
    energy: MAX_ENERGY,
    energyDelay: 0,
    scoreFloat: 0,
    score: 0,
    scoreMultiplier: 1,
    killsThisRun: 0,
    airshotsThisRun: 0,
    killStreak: 0,
    killStreakTimer: 0,
    hearts: MAX_HEARTS,
    hasShield: false,
    shieldAcquireTimer: 0,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    hurtRecoilTimer: 0,
    stompGraceTimer: 0,
    biomeIdx: 0,
    prevBiomeIdx: 0,
    biomeBlendT: 1,
    groundFromBiomeIdx: 0,
    groundSeamX: -1,
    loopNum: 1,
    slamsThisRun: 0,
    heavenEligible: false,
    heavenSpawned: false,
    heavenRescued: false,
    heavenPickup: null as HeavenPickup | null,
    bannerText: '',
    bannerTimer: 0,
    bannerGold: false,
    shakeTimer: 0,
    hitstopTimer: 0,
    speed: 245,
    nextSpawnDist: 300,
    nextEnemyId: 1,
    obstacles: [] as TerrainObstacle[],
    enemies: [] as Enemy[],
    boss: null as MiniBoss | null,
    projectiles: [] as Projectile[],
    explosions: [] as ExplosionFx[],
    shockwaves: [] as ShockwaveFx[],
    collectibles: [] as Collectible[],
    portal: null as TransitionPortal | null,
    particles: [] as FxParticle[],
    floatingTexts: [] as FloatingText[],
    heartTrailTimer: 0,
    attractTimer: 0,
    animTime: 0,
    scrollX: 0,
  });

  // Load all 6 custom PNG sprite sheets once
  useEffect(() => {
    let alive = true;
    void Promise.all([
      loadSprite('./assets/games/minchu-run/hero-yato-minchu.png'),
      loadSprite('./assets/games/minchu-run/princess-heaven.png'),
      loadSprite('./assets/games/minchu-run/terrain-biomes.png'),
      loadSprite('./assets/games/minchu-run/creatures-biomes.png'),
      loadSprite('./assets/games/minchu-run/fx-projectiles-pickups.png'),
      loadSprite('./assets/games/minchu-run/tiles-ground.png'),
    ]).then(([hero, heaven, terrain, creatures, fx, ground]) => {
      if (!alive) return;
      spritesRef.current = { hero, heaven, terrain, creatures, fx, ground };
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    void dbGet('runner').then((saved) => {
      if (saved) setProgress(saved);
    });
  }, []);

  const persistProgress = useCallback(
    (finalScore: number, maxBiomeReached: number, finalKills: number) => {
      const cur = progressRef.current;
      const updated: RunnerProgress = {
        bestScore: Math.max(cur.bestScore, finalScore),
        maxBiome: Math.max(cur.maxBiome, maxBiomeReached),
        bestKills: Math.max(cur.bestKills ?? 0, finalKills),
      };
      if (
        updated.bestScore !== cur.bestScore ||
        updated.maxBiome !== cur.maxBiome ||
        updated.bestKills !== cur.bestKills
      ) {
        setProgress(updated);
        void dbSet('runner', updated);
      }
    },
    []
  );

  const startGame = useCallback(() => {
    simRef.current = {
      y: GROUND_Y,
      vy: 0,
      onGround: true,
      wasSlamming: false,
      duckHeld: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      shootCooldown: 0,
      shootAnimTimer: 0,
      energy: MAX_ENERGY,
      energyDelay: 0,
      scoreFloat: 0,
      score: 0,
      scoreMultiplier: 1,
      killsThisRun: 0,
      airshotsThisRun: 0,
      killStreak: 0,
      killStreakTimer: 0,
      hearts: MAX_HEARTS,
      hasShield: false,
      shieldAcquireTimer: 0,
      invulnTimer: 0,
      hurtFlashTimer: 0,
      hurtRecoilTimer: 0,
      stompGraceTimer: 0,
      biomeIdx: 0,
      prevBiomeIdx: 0,
      biomeBlendT: 1,
      groundFromBiomeIdx: 0,
      groundSeamX: -1,
      loopNum: 1,
      slamsThisRun: 0,
      heavenEligible: Math.random() < HEAVEN_SESSION_CHANCE,
      heavenSpawned: false,
      heavenRescued: false,
      heavenPickup: null,
      bannerText: 'WORLD 1 · BEDROOM HALLWAY',
      bannerTimer: 2.0,
      bannerGold: false,
      shakeTimer: 0,
      hitstopTimer: 0,
      speed: 245,
      nextSpawnDist: 280,
      nextEnemyId: 1,
      obstacles: [],
      enemies: [],
      boss: null,
      projectiles: [],
      explosions: [],
      shockwaves: [],
      collectibles: [],
      portal: null,
      particles: [],
      floatingTexts: [],
      heartTrailTimer: 0,
      attractTimer: 0,
      animTime: 0,
      scrollX: 0,
    };
    statusRef.current = 'playing';
    setMenuView('main');
    setPlayHover(false);
    setScore(0);
    setKills(0);
    setCombo(0);
    setHearts(MAX_HEARTS);
    setEnergyPips(MAX_ENERGY);
    setBiomeIndex(0);
    setLoopCount(1);
    setIsAirborne(false);
    setIsDucking(false);
    setHeavenRescued(false);
    setHasShield(false);
    setStatus('playing');
    playClickSfx();
  }, []);

  const returnToMenu = useCallback(() => {
    const s = simRef.current;
    s.y = GROUND_Y;
    s.vy = 0;
    s.onGround = true;
    s.wasSlamming = false;
    s.duckHeld = false;
    s.obstacles = [];
    s.enemies = [];
    s.boss = null;
    s.projectiles = [];
    s.explosions = [];
    s.shockwaves = [];
    s.collectibles = [];
    s.heavenPickup = null;
    s.heavenRescued = false;
    s.hasShield = false;
    s.shieldAcquireTimer = 0;
    s.hurtFlashTimer = 0;
    s.hurtRecoilTimer = 0;
    s.invulnTimer = 0;
    s.bannerTimer = 0;
    s.portal = null;
    s.groundSeamX = -1;
    s.biomeBlendT = 1;
    s.prevBiomeIdx = s.biomeIdx;
    s.attractTimer = 0;
    statusRef.current = 'ready';
    setIsAirborne(false);
    setIsDucking(false);
    setHeavenRescued(false);
    setHasShield(false);
    setHearts(MAX_HEARTS);
    setMenuView('main');
    setStatus('ready');
    setSfxOn(pixelAudio.isEnabled());
    playClickSfx();
  }, []);

  const toggleSfx = useCallback(() => {
    const next = pixelAudio.toggle();
    setSfxOn(next);
  }, []);

  const triggerJump = useCallback(() => {
    if (statusRef.current !== 'playing') {
      if (statusRef.current === 'gameover') {
        startGame();
      }
      return;
    }
    const s = simRef.current;
    if (s.onGround || s.coyoteTimer > 0) {
      s.vy = JUMP_VEL;
      s.onGround = false;
      s.wasSlamming = false;
      s.coyoteTimer = 0;
      s.jumpBufferTimer = 0;
      setIsAirborne(true);
      playHopSfx();
      for (let i = 0; i < 5; i++) {
        s.particles.push({
          x: PLAYER_X + 12 + Math.random() * 16,
          y: GROUND_Y - 2,
          vx: -50 - Math.random() * 60,
          vy: -20 - Math.random() * 45,
          life: 0.3,
          maxLife: 0.3,
          size: 3,
          color: '#e8eef8',
        });
      }
    } else {
      s.jumpBufferTimer = 0.09;
    }
  }, [startGame]);

  // Variable jump height: releasing jump early gives a crisp short hop!
  const releaseJump = useCallback(() => {
    const s = simRef.current;
    if (!s.onGround && s.vy < -280) {
      s.vy = -280;
    }
  }, []);

  const triggerSlamDown = useCallback(() => {
    if (statusRef.current !== 'playing') return;
    const s = simRef.current;
    if (s.onGround) return;
    s.wasSlamming = true;
    s.vy = Math.max(s.vy, SLAM_VEL);
    playSlamSfx();
  }, []);

  const setDuckState = useCallback(
    (down: boolean) => {
      if (down && statusRef.current === 'playing' && !simRef.current.onGround) {
        // Unified desktop + mobile ergonomic rule: pressing Duck mid-air slams down!
        triggerSlamDown();
      }
      simRef.current.duckHeld = down;
      setIsDucking(down);
    },
    [triggerSlamDown]
  );

  // Star-Bolt Shooter (+ Princess Heaven Twin Star-Heart Bolts = 2 dmg!)
  const triggerShoot = useCallback(() => {
    if (statusRef.current !== 'playing') return;
    const s = simRef.current;
    if (s.shootCooldown > 0 || s.energy < 1) return;

    s.energy = Math.max(0, s.energy - 1);
    s.energyDelay = ENERGY_RECHARGE_DELAY;
    s.shootCooldown = SHOOT_COOLDOWN;
    s.shootAnimTimer = 0.22;
    setEnergyPips(Math.floor(s.energy));

    const ducking = s.duckHeld && s.onGround;
    const boltY = s.y - (ducking ? 16 : 29);

    s.projectiles.push({
      x: PLAYER_X + 38,
      y: boltY,
      vx: PLAYER_BULLET_SPEED,
      vy: 0,
      fromPlayer: true,
      heavenTwin: s.heavenRescued,
      dmg: s.heavenRescued ? 2 : 1,
    });

    playShootSfx(s.heavenRescued);
  }, []);

  // Dev-only verification hook (stripped completely from production bundles)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const dbg = {
      setBiome: (idx: number) => {
        const clamped = ((idx % BIOMES.length) + BIOMES.length) % BIOMES.length;
        let targetScore = 0;
        for (let i = 0; i < clamped; i++) {
          targetScore += Math.min(MAX_BIOME_SPAN, Math.round(BASE_BIOME_SPAN * Math.pow(BIOME_GROWTH, i)));
        }
        const s = simRef.current;
        s.scoreFloat = targetScore + 10;
        s.score = targetScore + 10;
        s.prevBiomeIdx = clamped;
        s.biomeIdx = clamped;
        s.biomeBlendT = 1;
        s.groundFromBiomeIdx = clamped;
        s.groundSeamX = -1;
        s.portal = null;
        s.bannerText = `WORLD ${BIOMES[clamped].id} · ${BIOMES[clamped].name.toUpperCase()}`;
        s.bannerGold = false;
        s.bannerTimer = 1.8;
        setScore(s.score);
        setBiomeIndex(clamped);
      },
      triggerBiomeTransition: (nextIdx: number) => {
        const clamped = ((nextIdx % BIOMES.length) + BIOMES.length) % BIOMES.length;
        let targetScore = 0;
        for (let i = 0; i < clamped; i++) {
          targetScore += Math.min(MAX_BIOME_SPAN, Math.round(BASE_BIOME_SPAN * Math.pow(BIOME_GROWTH, i)));
        }
        const s = simRef.current;
        s.scoreFloat = targetScore + 10;
        s.score = targetScore + 10;
        s.prevBiomeIdx = s.biomeIdx;
        s.groundFromBiomeIdx = s.biomeIdx;
        s.biomeIdx = clamped;
        s.biomeBlendT = 0;
        s.groundSeamX = LOGIC_W + 39;
        const b = BIOMES[clamped];
        s.portal = {
          x: LOGIC_W + 20,
          color: b.id % 2 === 0 ? '#ff4db8' : '#4beeff',
          triggered: false,
        };
        s.bannerText = `WORLD ${b.id} · ${b.name.toUpperCase()}`;
        s.bannerGold = false;
        s.bannerTimer = 2.6;
        setScore(s.score);
        setBiomeIndex(clamped);
      },
      grantShield: () => {
        const s = simRef.current;
        s.hasShield = true;
        s.shieldAcquireTimer = 0.48;
        setHasShield(true);
        setShieldPulse((p) => p + 1);
        s.floatingTexts.push({
          x: PLAYER_X + 24,
          y: s.y - 46,
          text: '⬡ HEX SHIELD ONLINE!',
          color: '#6bf6ff',
          life: 0.95,
          maxLife: 0.95,
        });
      },
      damagePlayer: () => {
        const s = simRef.current;
        s.invulnTimer = 0;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: PLAYER_X + 12,
          y: GROUND_Y - 26,
          baseY: GROUND_Y - 26,
          vy: 0,
          w: 26,
          h: 26,
          kind: 'patroller',
          biomeRow: s.biomeIdx % BIOMES.length,
          hp: 1,
          maxHp: 1,
          speedMult: 0.5,
          hopState: 'run',
          hopTimer: 0,
          hitFlash: 0,
          phase: 0,
          closeCallAwarded: false,
        });
      },
      spawnHeavenNow: () => {
        const s = simRef.current;
        s.scoreFloat = Math.max(s.scoreFloat, HEAVEN_MIN_SCORE + 2);
        s.score = Math.floor(s.scoreFloat);
        setScore(s.score);
        s.heavenEligible = true;
        s.heavenSpawned = true;
        s.obstacles = [];
        s.enemies = [];
        s.nextSpawnDist = 420;
        s.heavenPickup = { x: PLAYER_X + 74, y: GROUND_Y - 40, w: 28, h: 40 };
      },
      spawnPatrollerNow: (offsetX = 48) => {
        const s = simRef.current;
        s.obstacles = [];
        s.nextSpawnDist = 380;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: PLAYER_X + offsetX,
          y: GROUND_Y - 26,
          baseY: GROUND_Y - 26,
          vy: 0,
          w: 28,
          h: 26,
          kind: 'patroller',
          biomeRow: s.biomeIdx % BIOMES.length,
          hp: 1,
          maxHp: 1,
          speedMult: 1.0,
          hopState: 'run',
          hopTimer: 0,
          hitFlash: 0,
          phase: 0,
          closeCallAwarded: false,
        });
      },
      spawnBruteNow: (offsetX = 140) => {
        const s = simRef.current;
        s.obstacles = [];
        s.nextSpawnDist = 380;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: PLAYER_X + offsetX,
          y: GROUND_Y - 34,
          baseY: GROUND_Y - 34,
          vy: 0,
          w: 30,
          h: 34,
          kind: 'brute',
          biomeRow: s.biomeIdx % BIOMES.length,
          hp: 2,
          maxHp: 2,
          speedMult: 0.96,
          hopState: 'run',
          hopTimer: 0,
          hitFlash: 0,
          phase: 0,
          closeCallAwarded: false,
        });
      },
      spawnHopperNow: () => {
        const s = simRef.current;
        s.obstacles = [];
        s.nextSpawnDist = 380;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: PLAYER_X + 220,
          y: GROUND_Y - 26,
          baseY: GROUND_Y - 26,
          vy: 0,
          w: 28,
          h: 26,
          kind: 'hopper',
          biomeRow: s.biomeIdx % BIOMES.length,
          hp: 1,
          maxHp: 1,
          speedMult: 1.05,
          hopState: 'telegraph',
          hopTimer: 0.12,
          hitFlash: 0,
          phase: 0,
          closeCallAwarded: false,
        });
      },
      spawnBossNow: () => {
        const s = simRef.current;
        s.obstacles = [];
        s.enemies = [];
        s.boss = {
          x: LOGIC_W - 88,
          y: GROUND_Y - 72,
          hp: 4,
          maxHp: 4,
          timer: 7,
          fireCooldown: 1.4,
          hitFlash: 0,
          retreating: false,
        };
      },
      shoot: () => triggerShoot(),
      jump: () => triggerJump(),
      slam: () => triggerSlamDown(),
      setDuck: (down: boolean) => setDuckState(down),
      forceHeavenTandem: () => {
        const s = simRef.current;
        s.heavenPickup = null;
        s.heavenRescued = true;
        s.scoreMultiplier = HEAVEN_SCORE_MULT;
        setHeavenRescued(true);
      },
      returnToMenu: () => returnToMenu(),
      openMenuView: (view: MenuView) => setMenuView(view),
      getState: () => ({
        status: statusRef.current,
        menuView: menuViewRef.current,
        score: simRef.current.score,
        scoreMultiplier: simRef.current.scoreMultiplier,
        heavenRescued: simRef.current.heavenRescued,
        biomeIdx: simRef.current.biomeIdx,
        biomeBlendT: simRef.current.biomeBlendT,
        groundSeamX: simRef.current.groundSeamX,
        biomeCount: BIOMES.length,
        hearts: simRef.current.hearts,
        kills: simRef.current.killsThisRun,
        airshots: simRef.current.airshotsThisRun,
        energy: simRef.current.energy,
        hasShield: simRef.current.hasShield,
        hasBoss: simRef.current.boss !== null,
      }),
    };
    (window as unknown as Record<string, unknown>).__pwRunnerDebug = dbg;
    return () => {
      delete (window as unknown as Record<string, unknown>).__pwRunnerDebug;
    };
  }, [triggerShoot, triggerJump, triggerSlamDown, setDuckState, returnToMenu]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const activeTag = document.activeElement?.tagName;
      const isFocusedBtn = activeTag === 'BUTTON';

      if (statusRef.current === 'ready') {
        if (menuViewRef.current !== 'main') {
          if (e.key === 'Escape' || e.key === 'Backspace') {
            e.preventDefault();
            e.stopPropagation();
            playClickSfx();
            setMenuView('main');
          }
          return;
        }
        // Main Menu view: let Enter/Space activate focused buttons naturally; Enter outside buttons starts game
        if (e.key === 'Enter' && !isFocusedBtn) {
          e.preventDefault();
          e.stopPropagation();
          startGame();
        }
        return;
      }

      if (statusRef.current === 'gameover') {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          returnToMenu();
        } else if ((e.key === 'Enter' || e.key === ' ') && !isFocusedBtn) {
          e.preventDefault();
          e.stopPropagation();
          startGame();
        }
        return;
      }

      // Playing state controls
      if (k === 'w' || e.key === 'ArrowUp' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) triggerJump();
      } else if (k === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setDuckState(true);
      } else if (k === 'f' || k === 'j' || k === 'z' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        triggerShoot();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        triggerShoot();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (statusRef.current !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp' || e.key === ' ') {
        releaseJump();
      } else if (k === 's' || e.key === 'ArrowDown') {
        setDuckState(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [triggerJump, releaseJump, setDuckState, triggerShoot, startGame, returnToMenu]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnPattern = (s: typeof simRef.current, biome: BiomeDef): number => {
      const spawnX = LOGIC_W + 30;
      const biomeRow = biome.id - 1;
      const difficulty = Math.min(1, s.score / 3200);
      const roll = Math.random();

      // Pattern 1: TRUE DUCK-REQUIRED OVERHEAD BARRIER (Indestructible Terrain!)
      if (s.score >= 40 && roll < 0.22 + difficulty * 0.05) {
        const w = 44 + Math.floor(Math.random() * 22);
        s.obstacles.push({
          x: spawnX,
          y: 0,
          w,
          h: GROUND_Y - 27,
          biomeRow,
          spriteColBase: 0,
          overhead: true,
          overheadKind: biome.overheadObs,
          phase: 0,
        });
        if (Math.random() < 0.65) {
          s.collectibles.push(
            { x: spawnX + 10, y: GROUND_Y - 14, kind: 'gem', phase: 0 },
            { x: spawnX + w - 14, y: GROUND_Y - 14, kind: 'gem', phase: 0.4 }
          );
        }
        return w;
      }

      // Pattern 2: HOPPING / JUMPING ENEMY (Dodge under/over OR Shoot mid-air for AIRSHOT!)
      if (s.score >= 160 && roll < 0.42 + difficulty * 0.08) {
        s.enemies.push({
          id: s.nextEnemyId++,
          x: spawnX,
          y: GROUND_Y - 26,
          baseY: GROUND_Y - 26,
          vy: 0,
          w: 28,
          h: 26,
          kind: 'hopper',
          biomeRow,
          hp: 1,
          maxHp: 1,
          speedMult: 1.06,
          hopState: 'run',
          hopTimer: 0.55 + Math.random() * 0.35,
          hitFlash: 0,
          phase: 0,
          closeCallAwarded: false,
        });
        return 42;
      }

      // Pattern 3: SWOOPING FLYING ENEMY (Dodge OR Shoot!)
      if (s.score >= 120 && roll < 0.58) {
        const baseY = GROUND_Y - (Math.random() < 0.55 ? 46 : 56);
        s.enemies.push({
          id: s.nextEnemyId++,
          x: spawnX,
          y: baseY,
          baseY,
          vy: 0,
          w: 30,
          h: 22,
          kind: 'flyer',
          biomeRow,
          hp: 1,
          maxHp: 1,
          speedMult: 1.14,
          hopState: 'run',
          hopTimer: 0,
          hitFlash: 0,
          phase: Math.random() * 6,
          closeCallAwarded: false,
        });
        return 38;
      }

      // Pattern 4: ARMORED 2-HP BRUTE or GROUND PATROLLER (Dodge OR Shoot!)
      if (s.score >= 90 && roll < 0.72) {
        const isBrute = s.score >= 650 && Math.random() < 0.42;
        s.enemies.push({
          id: s.nextEnemyId++,
          x: spawnX,
          y: GROUND_Y - (isBrute ? 32 : 26),
          baseY: GROUND_Y - (isBrute ? 32 : 26),
          vy: 0,
          w: isBrute ? 28 : 26,
          h: isBrute ? 32 : 26,
          kind: isBrute ? 'brute' : 'patroller',
          biomeRow,
          hp: isBrute ? 2 : 1,
          maxHp: isBrute ? 2 : 1,
          speedMult: isBrute ? 0.98 : 1.12,
          hopState: 'run',
          hopTimer: 0,
          hitFlash: 0,
          phase: 0,
          closeCallAwarded: false,
        });
        return 36;
      }

      // Pattern 5: MULTI-OBSTACLE TERRAIN CLUSTER (2-3x jumpable + Gem arc or Shield orb!)
      if (s.score >= 80 && roll < 0.88) {
        const count = s.score >= 300 && Math.random() < 0.4 ? 3 : 2;
        const unitW = count === 3 ? 21 : 24;
        const innerGap = 5;
        for (let i = 0; i < count; i++) {
          const h = count === 3 ? 23 + (i === 1 ? 6 : 0) : 25 + (i % 2) * 5;
          s.obstacles.push({
            x: spawnX + i * (unitW + innerGap),
            y: GROUND_Y - h,
            w: unitW,
            h,
            biomeRow,
            spriteColBase: i % 2 === 0 ? 0 : 2,
            overhead: false,
            overheadKind: '',
            phase: 0,
          });
        }
        const clusterW = count * unitW + (count - 1) * innerGap;
        if (Math.random() < 0.72) {
          const isShield = !s.hasShield && s.score >= 130 && Math.random() < 0.14;
          if (isShield) {
            s.collectibles.push({
              x: spawnX + Math.floor(clusterW / 2) - 4,
              y: GROUND_Y - 76,
              kind: 'shield',
              phase: 0,
            });
          } else {
            s.collectibles.push(
              { x: spawnX + 4, y: GROUND_Y - 62, kind: 'gem', phase: 0 },
              { x: spawnX + Math.floor(clusterW / 2), y: GROUND_Y - 78, kind: 'gem', phase: 0.25 },
              { x: spawnX + clusterW - 8, y: GROUND_Y - 62, kind: 'gem', phase: 0.5 }
            );
          }
        }
        return clusterW;
      }

      // Pattern 6: Single classic terrain obstacle
      const tall = Math.random() < 0.45;
      const h = tall ? 34 : 25;
      const w = 26;
      s.obstacles.push({
        x: spawnX,
        y: GROUND_Y - h,
        w,
        h,
        biomeRow,
        spriteColBase: tall ? 2 : 0,
        overhead: false,
        overheadKind: '',
        phase: 0,
      });
      return w;
    };

    const drawFrame = (ctx: CanvasRenderingContext2D) => {
      const s = simRef.current;
      const sp = spritesRef.current;
      const fromBiome = BIOMES[s.prevBiomeIdx % BIOMES.length];
      const toBiome = BIOMES[s.biomeIdx % BIOMES.length];
      const biome = blendBiomePalette(fromBiome, toBiome, s.biomeBlendT);

      ctx.imageSmoothingEnabled = false;
      ctx.save();
      if (s.shakeTimer > 0) {
        const mag = Math.min(5, s.shakeTimer * 30);
        ctx.translate(
          Math.round((Math.random() - 0.5) * mag * 2),
          Math.round((Math.random() - 0.5) * mag * 2)
        );
      }

      // Layers 0–3: Seamless 3-Pass Smoothstep Crossfade (Sky -> Crossfaded Scenery -> Blended Haze & Parapet)
      drawSkyLayer(ctx, biome);
      if (s.biomeBlendT < 1 && fromBiome.id !== toBiome.id) {
        const smoothT = s.biomeBlendT * s.biomeBlendT * (3 - 2 * s.biomeBlendT);
        ctx.save();
        ctx.globalAlpha = 1 - smoothT;
        drawBiomeScenery(ctx, fromBiome, s.scrollX, s.animTime);
        ctx.globalAlpha = smoothT;
        drawBiomeScenery(ctx, toBiome, s.scrollX, s.animTime);
        ctx.restore();
      } else {
        drawBiomeScenery(ctx, toBiome, s.scrollX, s.animTime);
      }
      drawHazeAndParapet(ctx, biome);

      // High-speed motion streaks
      if (statusRef.current === 'playing' && s.speed > 340) {
        const streakAlpha = Math.min(0.24, (s.speed - 340) / 650);
        ctx.fillStyle = `rgba(255, 255, 255, ${streakAlpha.toFixed(2)})`;
        for (let i = 0; i < 4; i++) {
          const lx = (((i * 397 - s.animTime * 1240) % CANVAS_W) + CANVAS_W) % CANVAS_W;
          const ly = 72 + i * 74;
          ctx.fillRect(Math.round(lx), ly, 48, 3);
        }
      }

      // --- LAYER 4: SEAMLESS TEXTURED GROUND TRACK (Spatial Portal Wipe + Alpha Fallback) ---
      const gy = GROUND_Y * SCALE; // 392
      if (sp.ground) {
        const tileW = 64;
        const tileOff = -Math.floor((s.scrollX * SCALE) % tileW);
        const drawGroundStrip = (biomeRowIdx: number) => {
          const srcX = (biomeRowIdx % BIOMES.length) * 64;
          for (let tx = tileOff; tx < CANVAS_W + tileW; tx += tileW) {
            ctx.drawImage(sp.ground!, srcX, 0, 64, 96, tx, gy, 64, CANVAS_H - gy);
          }
        };

        if (s.groundSeamX > 0 && s.groundFromBiomeIdx !== s.biomeIdx) {
          const seamPx = Math.max(0, Math.min(CANVAS_W, Math.round(s.groundSeamX * SCALE)));
          if (seamPx > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, gy, seamPx, CANVAS_H - gy);
            ctx.clip();
            drawGroundStrip(s.groundFromBiomeIdx);
            ctx.restore();
          }
          if (seamPx < CANVAS_W) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(seamPx, gy, CANVAS_W - seamPx, CANVAS_H - gy);
            ctx.clip();
            drawGroundStrip(s.biomeIdx);
            ctx.restore();
          }
          // Glowing 6px vertical portal energy seam slicing the floor cleanly
          const seamColor = s.portal?.color ?? toBiome.accent;
          ctx.save();
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = seamColor;
          ctx.fillRect(seamPx - 3, gy, 6, CANVAS_H - gy);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(seamPx - 1, gy, 2, CANVAS_H - gy);
          ctx.restore();
        } else if (s.biomeBlendT < 1 && fromBiome.id !== toBiome.id) {
          const smoothT = s.biomeBlendT * s.biomeBlendT * (3 - 2 * s.biomeBlendT);
          drawGroundStrip(s.prevBiomeIdx);
          ctx.save();
          ctx.globalAlpha = smoothT;
          drawGroundStrip(s.biomeIdx);
          ctx.restore();
        } else {
          drawGroundStrip(s.biomeIdx);
        }
      } else {
        ctx.fillStyle = '#332842';
        ctx.fillRect(0, gy, CANVAS_W, CANVAS_H - gy);
      }

      // Dimension Warp Portal Arch on biome transitions
      if (s.portal) {
        const px = Math.round(s.portal.x * SCALE);
        const py = gy - 126;
        const pBlink = Math.floor(s.animTime * 8) % 2 === 0;
        ctx.fillStyle = '#181224';
        ctx.fillRect(px - 2, py - 12, 80, 138);
        ctx.fillStyle = '#524b6e';
        ctx.fillRect(px, py, 16, 126);
        ctx.fillRect(px + 60, py, 16, 126);
        ctx.fillRect(px + 6, py - 10, 64, 16);
        ctx.fillStyle = '#4ad982';
        ctx.fillRect(px - 4, gy - 12, 84, 12);
        ctx.fillStyle = s.portal.color;
        ctx.globalAlpha = pBlink ? 0.56 : 0.36;
        ctx.fillRect(px + 16, py + 4, 44, 114);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.72;
        ctx.fillRect(px + 34 + (pBlink ? 2 : -2), py + 16, 8, 92);
        ctx.globalAlpha = 1;
      }

      // Collectible Floating Gems & Shield Crystal Orbs (from fx-projectiles-pickups.png)
      for (const col of s.collectibles) {
        const cx = Math.round(col.x * SCALE);
        const cy = Math.round((col.y + Math.sin(s.animTime * 6 + col.phase * 6) * 3) * SCALE);
        const f = Math.floor(s.animTime * 8 + col.phase * 4) % 4;
        if (sp.fx) {
          if (col.kind === 'shield') {
            ctx.drawImage(sp.fx, f * 32, 3 * 32, 32, 32, cx - 6, cy - 6, 36, 36);
          } else {
            const colOffset = s.heavenRescued ? 4 : 0;
            ctx.drawImage(sp.fx, (colOffset + f) * 32, 2 * 32, 32, 32, cx - 4, cy - 4, 30, 30);
          }
        }
      }

      // Waiting Princess Heaven Pickup (pixelated PNG Col 0 + subtle rescue halo!)
      if (s.heavenPickup) {
        const hp = s.heavenPickup;
        const hx = Math.round(hp.x * SCALE);
        const bob = Math.round(Math.sin(s.animTime * 5) * 3);
        // Grounded contact shadow
        ctx.fillStyle = 'rgba(8, 10, 20, 0.5)';
        ctx.fillRect(hx + 6, gy - 3, 44, 6);
        // Floating bobbing ♥ HEAVEN tag
        const tagY = gy - 108 + bob;
        ctx.fillStyle = 'rgba(22, 10, 34, 0.88)';
        ctx.fillRect(hx - 14, tagY - 16, 84, 18);
        ctx.strokeStyle = '#ff85b8';
        ctx.lineWidth = 2;
        ctx.strokeRect(hx - 14, tagY - 16, 84, 18);
        ctx.fillStyle = '#ffe27a';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('♥ HEAVEN', hx + 28, tagY - 3);
        if (sp.heaven) {
          ctx.drawImage(sp.heaven, 0, 0, 96, 96, hx - 16, gy - 90 + bob, 92, 92);
        }
      }

      // Indestructible Terrain Obstacles (100% inanimate props from terrain-biomes.png)
      for (const obs of s.obstacles) {
        if (obs.overhead) {
          drawOverheadBarrier(ctx, obs, biome.accent, s.animTime);
          continue;
        }
        const ox = Math.round(obs.x * SCALE);
        const oy = Math.round(obs.y * SCALE);
        const ow = Math.round(obs.w * SCALE);
        const oh = Math.round(obs.h * SCALE);
        // Grounded contact shadow
        ctx.fillStyle = 'rgba(8, 10, 20, 0.48)';
        ctx.fillRect(ox + 4, gy - 3, ow - 8, 6);
        if (sp.terrain) {
          const animCol = obs.spriteColBase + (Math.floor(s.animTime * 4 + obs.phase) % 2);
          ctx.drawImage(
            sp.terrain,
            animCol * 64,
            obs.biomeRow * 64,
            64,
            64,
            ox + Math.floor((ow - 64) / 2),
            gy - 62,
            64,
            64
          );
        } else {
          ctx.fillStyle = biome.accent;
          ctx.fillRect(ox, oy, ow, oh);
        }
      }

      // Dynamic Destructible Living/Robotic Creatures (from creatures-biomes.png 80x80 cells!)
      for (const en of s.enemies) {
        const ex = Math.round(en.x * SCALE);
        const ey = Math.round(en.y * SCALE);
        const ew = Math.round(en.w * SCALE);
        const eh = Math.round(en.h * SCALE);

        // Grounded contact shadow (scales cleanly as Hopping Jumper leaps!)
        const distFromFloor = Math.max(0, GROUND_Y - (en.y + en.h));
        const shScale = Math.max(0.35, 1 - distFromFloor / 95);
        ctx.fillStyle = 'rgba(8, 10, 20, 0.5)';
        ctx.fillRect(
          Math.round(ex + ew / 2 - (ew * 0.48) * shScale),
          gy - 3,
          Math.round(ew * 0.96 * shScale),
          6
        );

        let col = 0;
        if (en.kind === 'hopper') {
          col = en.hopState === 'air' ? 4 : en.hopState === 'telegraph' ? 3 : 2;
        } else if (en.kind === 'flyer') {
          col = 5 + (Math.floor(s.animTime * 8 + en.phase) % 2);
        } else if (en.kind === 'brute') {
          col = en.hp === 1 ? 9 : 7 + (Math.floor(s.animTime * 5) % 2);
        } else {
          col = Math.floor(s.animTime * 6) % 2;
        }

        if (sp.creatures) {
          ctx.save();
          if (en.hitFlash > 0) ctx.filter = 'brightness(2.2)';
          const drawY = en.kind === 'flyer' ? ey + Math.floor((eh - 80) / 2) : ey + eh - 76;
          ctx.drawImage(
            sp.creatures,
            col * 80,
            en.biomeRow * 80,
            80,
            80,
            ex + Math.floor((ew - 80) / 2),
            drawY,
            80,
            80
          );
          ctx.restore();
        }

        // Crisp mini HP bar on 2-HP Armored Brutes
        if (en.maxHp > 1) {
          ctx.fillStyle = '#120e1c';
          ctx.fillRect(ex + 4, ey - 14, ew - 8, 6);
          ctx.fillStyle = en.hp === en.maxHp ? '#38e8ff' : '#ff5478';
          ctx.fillRect(ex + 6, ey - 12, Math.round(((ew - 12) * en.hp) / en.maxHp), 2);
        }
      }

      // Biome Transition Mini-Boss Sentinel (Hovering at right edge!)
      if (s.boss) {
        const b = s.boss;
        const bx = Math.round(b.x * SCALE);
        const by = Math.round((b.y + Math.sin(s.animTime * 4) * 8) * SCALE);
        const bf = Math.floor(s.animTime * 6) % 2;
        if (sp.fx) {
          ctx.save();
          if (b.hitFlash > 0) ctx.filter = 'brightness(2.2)';
          ctx.drawImage(sp.fx, (6 + bf) * 32, 3 * 32, 32, 32, bx - 16, by - 16, 96, 96);
          ctx.restore();
        }
        // Mini-Boss HP bar
        ctx.fillStyle = 'rgba(10, 8, 22, 0.88)';
        ctx.fillRect(bx - 12, by - 28, 88, 12);
        ctx.strokeStyle = '#ff5478';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 12, by - 28, 88, 12);
        ctx.fillStyle = '#ff5478';
        ctx.fillRect(bx - 10, by - 26, Math.round((84 * b.hp) / b.maxHp), 8);
      }

      // --- PLAYER: HIGH-FIDELITY PIXELATED YATO + MINCHU (+ PRINCESS HEAVEN TANDEM!) ---
      const px = Math.round(PLAYER_X * SCALE);
      const py = Math.round(s.y * SCALE);
      const activeDuck = statusRef.current === 'playing' && s.duckHeld && s.onGround;
      const heightAbove = Math.max(0, GROUND_Y - s.y);
      const pShScale = Math.max(0.32, 1 - heightAbove / 145);

      // Grounded contact shadow beneath Minchu's paws
      ctx.fillStyle = 'rgba(8, 10, 20, 0.52)';
      ctx.fillRect(
        Math.round(px + 44 - 38 * pShScale),
        gy - 4,
        Math.round(76 * pShScale),
        8
      );
      if (s.heavenRescued) {
        ctx.fillStyle = 'rgba(255, 216, 112, 0.34)';
        ctx.fillRect(px + 4, gy - 4, 82, 4);
      }

      // Slam-Down Ground Shockwave Arc FX (from fx-projectiles-pickups.png Row 1 Cols 5-7)
      for (const sw of s.shockwaves) {
        const ratio = 1 - sw.timer / sw.maxTimer;
        const sf = Math.min(2, Math.floor(ratio * 3));
        if (sp.fx) {
          ctx.save();
          ctx.globalAlpha = Math.max(0.15, 1 - ratio * 0.75);
          const swW = Math.round(130 + ratio * 94);
          const swH = Math.round(30 + ratio * 18);
          ctx.drawImage(
            sp.fx,
            (5 + sf) * 32,
            32,
            32,
            32,
            Math.round(sw.x * SCALE) - Math.round(swW * 0.34),
            Math.round(sw.y * SCALE) - swH + 4,
            swW,
            swH
          );
          ctx.restore();
        }
      }

      // Translucent 16Hz ghost-blink during invuln (stays visible during initial 0.14s recoil burst!)
      const inRecoilBurst = s.hurtRecoilTimer > 0.24;
      const ghostBlink =
        !inRecoilBurst && s.invulnTimer > 0 && Math.floor(s.animTime * 16) % 2 === 0;

      ctx.save();
      if (ghostBlink) {
        ctx.globalAlpha = 0.35;
      }
      if (s.hurtRecoilTimer > 0) {
        const p = Math.sin((s.hurtRecoilTimer / 0.38) * Math.PI);
        const pivotX = px + 44;
        const pivotY = py - 24;
        ctx.translate(pivotX - Math.round(10 * p), pivotY);
        ctx.rotate(-0.14 * p);
        ctx.translate(-pivotX, -pivotY);
        if (s.hurtRecoilTimer > 0.2) {
          ctx.filter = 'brightness(1.45) sepia(0.75) hue-rotate(-38deg) saturate(4.2)';
        }
      }

      const gallopIdx = Math.floor(s.animTime * (statusRef.current === 'ready' ? 6 : 10)) % 2;

      // 1) Princess Heaven composited perched ON Minchu's saddle directly behind Yato!
      // Exact 64x64 scale (0.667x of 96x96) matches Yato's seated height (~59px vs ~62px)
      // and keeps her hips anchored to Minchu's spine/rump across every pose (never on the floor!).
      if (s.heavenRescued && sp.heaven) {
        let hCol = 1; // Col 1: Seated Thumbs-Up
        let hDrawX = px - 4;
        let hDrawY = py - 84 + (gallopIdx === 1 ? -3 : 0);

        if (statusRef.current === 'gameover') {
          hCol = 1; // Seated Thumbs-Up alongside Yato's idle thumbs-up!
          hDrawX = px - 2;
          hDrawY = py - 84;
        } else if (!s.onGround) {
          if (s.wasSlamming) {
            // Slam-Down Dive: Minchu tilts nose-down, hindquarters lift -> Heaven leans forward on saddle!
            hCol = 3;
            hDrawX = px - 2;
            hDrawY = py - 90;
          } else {
            // Jump Rise: lifts cleanly with Minchu's leaping spine!
            hCol = s.shootAnimTimer > 0 ? 2 : 1;
            hDrawX = px - 3;
            hDrawY = py - 86;
          }
        } else if (activeDuck) {
          // Flat Aerodynamic Duck: crown aligned with Yato's low duck head, knees squarely on Minchu's back!
          hCol = 3;
          hDrawX = px - 6;
          hDrawY = py - 80 + (gallopIdx === 1 ? -2 : 0);
        } else if (s.shootAnimTimer > 0) {
          // Twin Heart-Star Shoot Assist: seated squarely on Minchu's back behind Yato!
          hCol = 2;
          hDrawX = px - 6;
          hDrawY = py - 86;
        }

        ctx.drawImage(sp.heaven, hCol * 96, 0, 96, 96, hDrawX, hDrawY, 64, 64);
      }

      // 2) Hero Yato riding Minchu (512x192 -> 4 cols x 2 rows of 128x96)
      if (sp.hero) {
        let hRow = 0;
        let hCol = gallopIdx;
        if (statusRef.current === 'ready') {
          if (playHoverRef.current) {
            hRow = 1;
            hCol = 3; // Playful Thumbs-Up wave when hovering PLAY!
          } else {
            hRow = 0;
            hCol = gallopIdx; // Smooth attract-mode trot!
          }
        } else if (statusRef.current === 'gameover') {
          hRow = 1;
          hCol = 3;
        } else if (!s.onGround) {
          hRow = 0;
          hCol = s.wasSlamming ? 3 : 2; // Slam-Down Meteor Dive vs Jump Rise!
        } else if (activeDuck) {
          hRow = 1;
          hCol = gallopIdx; // Flat Aerodynamic Duck 1 & 2!
        } else if (s.shootAnimTimer > 0) {
          hRow = 1;
          hCol = 2; // Shoot/Cast Star-Bolt Pose!
        }
        ctx.drawImage(sp.hero, hCol * 128, hRow * 96, 128, 96, px - 14, py - 94, 128, 96);
      }
      ctx.restore();

      // Upgraded 3D Hexagonal Energy Sphere Shield around Hero!
      if (s.hasShield) {
        drawHexEnergySphere(
          ctx,
          px,
          py,
          activeDuck,
          s.heavenRescued,
          s.animTime,
          s.shieldAcquireTimer
        );
      }

      // Projectiles (Player Star-Bolts, Heaven Twin Heart-Star Bolts, Enemy Hazard Orbs)
      for (const pr of s.projectiles) {
        const bx = Math.round(pr.x * SCALE);
        const by = Math.round(pr.y * SCALE);
        const pf = Math.floor(s.animTime * 14) % 2;
        if (sp.fx) {
          if (pr.fromPlayer) {
            ctx.drawImage(sp.fx, pf * 32, 0, 32, 32, bx - 16, by - 16, 32, 32);
            if (pr.heavenTwin) {
              ctx.drawImage(sp.fx, (2 + pf) * 32, 0, 32, 32, bx - 26, by - 28, 32, 32);
            }
          } else {
            ctx.drawImage(sp.fx, (4 + pf) * 32, 0, 32, 32, bx - 16, by - 16, 32, 32);
          }
        }
      }

      // Comic 5-frame Pixel Explosions
      for (const ex of s.explosions) {
        const progressRatio = 1 - ex.timer / ex.maxTimer;
        const ef = Math.min(4, Math.floor(progressRatio * 5));
        if (sp.fx) {
          ctx.drawImage(
            sp.fx,
            ef * 32,
            32,
            32,
            32,
            Math.round(ex.x * SCALE) - 24,
            Math.round(ex.y * SCALE) - 24,
            48,
            48
          );
        }
      }

      // Particles (Dust puffs, Slam sparks, Tumbling Hex-Shards, Hurt Stars, Princess Heaven hearts)
      for (const pt of s.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        const ptx = Math.round(pt.x * SCALE);
        const pty = Math.round(pt.y * SCALE);
        if ((pt.heart || pt.shape === 'heart') && sp.fx) {
          ctx.drawImage(sp.fx, 4 * 32, 3 * 32, 32, 32, ptx - 8, pty - 8, 18, 18);
        } else if (pt.shape === 'hex') {
          const r = pt.size * SCALE;
          const rot = (pt.rot ?? 0) + (1 - a) * 5;
          ctx.beginPath();
          for (let v = 0; v < 6; v++) {
            const ang = rot + (Math.PI / 3) * v;
            const vx = ptx + Math.cos(ang) * r;
            const vy = pty + Math.sin(ang) * r;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (pt.shape === 'star') {
          const r = pt.size * SCALE;
          ctx.fillRect(ptx - r, pty - 1, r * 2, 2);
          ctx.fillRect(ptx - 1, pty - r, 2, r * 2);
        } else {
          ctx.fillRect(ptx, pty, pt.size * SCALE, pt.size * SCALE);
        }
      }
      ctx.globalAlpha = 1;

      // Visceral Crimson Screen-Edge Vignette & Danger Border on Hurt!
      if (s.hurtFlashTimer > 0) {
        const ha = Math.min(1, s.hurtFlashTimer / 0.3);
        ctx.save();
        const vig = ctx.createRadialGradient(
          CANVAS_W / 2,
          CANVAS_H / 2,
          CANVAS_W * 0.24,
          CANVAS_W / 2,
          CANVAS_H / 2,
          CANVAS_W * 0.56
        );
        vig.addColorStop(0, 'rgba(225, 24, 58, 0)');
        vig.addColorStop(1, `rgba(225, 24, 58, ${(0.62 * ha).toFixed(2)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        if (s.hurtFlashTimer > 0.16) {
          ctx.strokeStyle = `rgba(255, 68, 102, ${(0.92 * ha).toFixed(2)})`;
          ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, CANVAS_W - 8, CANVAS_H - 8);
        }
        ctx.restore();
      }

      // Crisp Floating Arcade Popups (+15, AIRSHOT! +40, CLOSE! +20, SLAM! +10, WARP!)
      for (const ft of s.floatingTexts) {
        const a = Math.max(0, ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#070a14';
        ctx.fillText(ft.text, Math.round(ft.x * SCALE) + 2, Math.round(ft.y * SCALE) + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x * SCALE), Math.round(ft.y * SCALE));
        ctx.restore();
      }

      // Top 6px biome progress bar
      if (statusRef.current === 'playing') {
        const bp = getBiomeProgress(s.score);
        const pct = Math.min(1, bp.inBiome / Math.max(1, bp.biomeSpan));
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fillRect(0, 0, CANVAS_W, 6);
        ctx.fillStyle = s.heavenRescued ? '#ff85b8' : biome.accent;
        ctx.fillRect(0, 0, Math.round(CANVAS_W * pct), 6);
      }

      // Biome / Rescue / Boss Banner
      if (s.bannerTimer > 0 && s.bannerText) {
        const alpha = Math.min(1, s.bannerTimer * 1.5);
        ctx.save();
        ctx.globalAlpha = alpha;
        const bw = s.bannerGold ? 690 : 590;
        ctx.fillStyle = s.bannerGold ? 'rgba(34, 14, 38, 0.92)' : 'rgba(8, 14, 26, 0.86)';
        ctx.fillRect(CANVAS_W / 2 - bw / 2, 26, bw, 46);
        ctx.strokeStyle = s.bannerGold ? '#ffd86b' : biome.accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(CANVAS_W / 2 - bw / 2, 26, bw, 46);
        ctx.fillStyle = s.bannerGold ? '#ffe994' : '#ffffff';
        ctx.font = 'bold 21px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(s.bannerText, CANVAS_W / 2, 57);
        ctx.restore();
      }

      ctx.restore();
    };

    const grantHexShield = (s: typeof simRef.current) => {
      s.hasShield = true;
      s.shieldAcquireTimer = 0.48;
      setHasShield(true);
      setShieldPulse((p) => p + 1);
      playShieldAcquireSfx();
      s.floatingTexts.push({
        x: PLAYER_X + 26,
        y: s.y - 46,
        text: '⬡ HEX SHIELD ONLINE!',
        color: '#6bf6ff',
        life: 0.95,
        maxLife: 0.95,
      });
      for (let k = 0; k < 10; k++) {
        const ang = (Math.PI * 2 * k) / 10;
        s.particles.push({
          x: PLAYER_X + 22,
          y: s.y - 24,
          vx: Math.cos(ang) * (55 + Math.random() * 55),
          vy: Math.sin(ang) * (55 + Math.random() * 55),
          life: 0.42,
          maxLife: 0.42,
          size: 3,
          color: k % 2 === 0 ? '#6bf6ff' : '#ffffff',
          shape: 'hex',
          rot: ang,
        });
      }
    };

    const crushEnemiesInBox = (
      s: typeof simRef.current,
      left: number,
      right: number,
      top: number,
      bottom: number
    ): number => {
      let killed = 0;
      let totalPts = 0;
      let hadBrute = false;
      for (let j = s.enemies.length - 1; j >= 0; j--) {
        const en = s.enemies[j];
        if (
          right > en.x &&
          left < en.x + en.w &&
          bottom > en.y &&
          top < en.y + en.h
        ) {
          const isBrute = en.kind === 'brute';
          if (isBrute) hadBrute = true;
          killed += 1;
          s.enemies.splice(j, 1);
          s.explosions.push({
            x: en.x + en.w / 2,
            y: en.y + en.h / 2,
            timer: 0.34,
            maxTimer: 0.34,
          });
          s.killsThisRun += 1;
          setKills(s.killsThisRun);

          s.killStreak = Math.min(5, s.killStreak + 1);
          s.killStreakTimer = 3.5;
          setCombo(s.killStreak);

          // Stomp kill refunds +1 FULL Star-Bolt energy pip!
          s.energy = Math.min(MAX_ENERGY, s.energy + 1);
          setEnergyPips(Math.floor(s.energy));

          const basePts = isBrute ? 50 : 40;
          const streakMult = 1 + 0.25 * (s.killStreak - 1);
          const totalMult = Math.min(3.5, streakMult * s.scoreMultiplier);
          const pts = Math.round(basePts * totalMult);
          totalPts += pts;
          s.scoreFloat += pts;

          if (s.killsThisRun >= 15) achievementStore.unlock('runner-sharpshooter');
          if (s.killStreak >= 5) achievementStore.unlock('runner-combo-fury');
        }
      }

      if (killed > 0) {
        s.hitstopTimer = Math.max(s.hitstopTimer, hadBrute ? 0.045 : 0.032);
        s.shakeTimer = Math.max(s.shakeTimer, 0.18);
        playEnemyPopSfx(true);
        if (s.killStreak >= 2) playComboSfx(s.killStreak);
        s.floatingTexts.push({
          x: PLAYER_X + 34,
          y: s.y - 44,
          text:
            killed >= 2
              ? `MULTI-STOMP! +${totalPts}`
              : hadBrute
                ? `BRUTE CRUSH! +${totalPts}`
                : `STOMP KO! +${totalPts}`,
          color: hadBrute ? '#ff8547' : '#ffe27a',
          life: 0.9,
          maxLife: 0.9,
        });
      }
      return killed;
    };

    const handlePlayerHit = (s: typeof simRef.current): boolean => {
      if (s.invulnTimer > 0) return false;
      // 1) Hex Shield absorbs first (0 heart loss!)
      if (s.hasShield) {
        s.hasShield = false;
        s.shieldAcquireTimer = 0;
        setHasShield(false);
        s.invulnTimer = 1.0;
        s.hitstopTimer = 0.025;
        s.shakeTimer = 0.22;
        s.killStreak = 0;
        s.killStreakTimer = 0;
        setCombo(0);
        playShieldCrackSfx();
        s.floatingTexts.push({
          x: PLAYER_X + 26,
          y: s.y - 48,
          text: '⬡ SHIELD ABSORBED!',
          color: '#6bf6ff',
          life: 0.95,
          maxLife: 0.95,
        });
        for (let k = 0; k < 14; k++) {
          const ang = (Math.PI * 2 * k) / 14 + Math.random() * 0.2;
          const spd = 85 + Math.random() * 95;
          s.particles.push({
            x: PLAYER_X + 22,
            y: s.y - 24,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 45,
            life: 0.62,
            maxLife: 0.62,
            size: 4,
            color: k % 2 === 0 ? '#6bf6ff' : '#ffffff',
            shape: 'hex',
            gravity: 320,
            rot: ang,
          });
        }
        return false;
      }

      // 2) Lose 1 Heart (2 -> 1): Visceral hurt recoil, crimson vignette, 1.4s invuln & cluster clear!
      if (s.hearts > 1) {
        s.hearts -= 1;
        setHearts(s.hearts);
        setHurtPulse((p) => p + 1);
        s.invulnTimer = 1.4;
        s.hitstopTimer = 0.045;
        s.shakeTimer = 0.24;
        s.hurtFlashTimer = 0.3;
        s.hurtRecoilTimer = 0.38;
        s.killStreak = 0;
        s.killStreakTimer = 0;
        setCombo(0);
        playHurtSfx();

        // Anti-double-death cluster clearing (clear overlapping non-overhead terrain/enemies)
        for (let i = s.obstacles.length - 1; i >= 0; i--) {
          const obs = s.obstacles[i];
          if (!obs.overhead && obs.x + obs.w >= PLAYER_X - 10 && obs.x <= PLAYER_X + 90) {
            s.obstacles.splice(i, 1);
          }
        }
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const en = s.enemies[i];
          if (en.x + en.w >= PLAYER_X - 10 && en.x <= PLAYER_X + 90) {
            s.enemies.splice(i, 1);
          }
        }

        s.floatingTexts.push({
          x: PLAYER_X + 26,
          y: s.y - 48,
          text: '-1 ♥ OUCH!',
          color: '#ff5c7c',
          life: 1.05,
          maxLife: 1.05,
        });

        // Startled sparks & sweat droplets arcing backward
        for (let k = 0; k < 8; k++) {
          const isStar = k < 4;
          s.particles.push({
            x: PLAYER_X + 18 + (Math.random() - 0.5) * 14,
            y: s.y - 26 + (Math.random() - 0.5) * 12,
            vx: -70 - Math.random() * 85,
            vy: -75 - Math.random() * 75,
            life: 0.52,
            maxLife: 0.52,
            size: isStar ? 4 : 3,
            color: isStar ? (k % 2 === 0 ? '#ffe859' : '#ffffff') : k % 2 === 0 ? '#ff5c7c' : '#7bf0ff',
            shape: isStar ? 'star' : 'square',
            gravity: 260,
          });
        }
        return false;
      }

      // 3) Fatal Hit (1 -> 0): Game Over
      s.hearts = 0;
      setHearts(0);
      s.hurtFlashTimer = 0.35;
      s.shakeTimer = 0.28;
      playHurtSfx();
      // Also clear duckHeld cleanly on gameover so hurt/death poses never stick crouched
      s.duckHeld = false;
      setIsDucking(false);
      statusRef.current = 'gameover';
      setStatus('gameover');
      setIsAirborne(false);
      const reachedBiomes = Math.min(BIOMES.length, getBiomeProgress(s.score).stepIndex + 1);
      persistProgress(s.score, reachedBiomes, s.killsThisRun);
      return true;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = simRef.current;

      if (statusRef.current === 'playing') {
        if (s.hitstopTimer > 0) {
          s.hitstopTimer = Math.max(0, s.hitstopTimer - dt);
          const ctx = canvasRef.current?.getContext('2d');
          if (ctx) drawFrame(ctx);
          rafId = requestAnimationFrame(tick);
          return;
        }

        s.animTime += dt;
        if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.hurtFlashTimer > 0) s.hurtFlashTimer = Math.max(0, s.hurtFlashTimer - dt);
        if (s.hurtRecoilTimer > 0) s.hurtRecoilTimer = Math.max(0, s.hurtRecoilTimer - dt);
        if (s.stompGraceTimer > 0) s.stompGraceTimer = Math.max(0, s.stompGraceTimer - dt);
        if (s.shieldAcquireTimer > 0) s.shieldAcquireTimer = Math.max(0, s.shieldAcquireTimer - dt);
        if (s.shootCooldown > 0) s.shootCooldown = Math.max(0, s.shootCooldown - dt);
        if (s.shootAnimTimer > 0) s.shootAnimTimer = Math.max(0, s.shootAnimTimer - dt);
        if (s.killStreakTimer > 0) {
          s.killStreakTimer = Math.max(0, s.killStreakTimer - dt);
          if (s.killStreakTimer === 0 && s.killStreak > 0) {
            s.killStreak = 0;
            setCombo(0);
          }
        }

        // 5-Pip Energy Recharge
        if (s.energyDelay > 0) {
          s.energyDelay = Math.max(0, s.energyDelay - dt);
        } else if (s.energy < MAX_ENERGY) {
          const prevPips = Math.floor(s.energy);
          s.energy = Math.min(MAX_ENERGY, s.energy + ENERGY_RECHARGE_RATE * dt);
          if (Math.floor(s.energy) !== prevPips) {
            setEnergyPips(Math.floor(s.energy));
          }
        }

        if (s.biomeBlendT < 1) {
          s.biomeBlendT = Math.min(1, s.biomeBlendT + dt / 2.8);
        }

        // Particles, Explosions, Shockwaves, Floating Texts
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          if (pt.gravity) pt.vy += pt.gravity * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) s.particles.splice(i, 1);
        }
        for (let i = s.explosions.length - 1; i >= 0; i--) {
          s.explosions[i].timer -= dt;
          if (s.explosions[i].timer <= 0) s.explosions.splice(i, 1);
        }
        for (let i = s.shockwaves.length - 1; i >= 0; i--) {
          s.shockwaves[i].timer -= dt;
          if (s.shockwaves[i].timer <= 0) s.shockwaves.splice(i, 1);
        }
        for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
          const ft = s.floatingTexts[i];
          ft.y -= 28 * dt;
          ft.life -= dt;
          if (ft.life <= 0) s.floatingTexts.splice(i, 1);
        }

        // Trailing pixel hearts when Princess Heaven rides
        if (s.heavenRescued) {
          s.heartTrailTimer -= dt;
          if (s.heartTrailTimer <= 0) {
            s.heartTrailTimer = 0.28;
            s.particles.push({
              x: PLAYER_X - 8,
              y: s.y - (s.duckHeld && s.onGround ? 24 : 40),
              vx: -68 - Math.random() * 25,
              vy: -14 - Math.random() * 14,
              life: 0.65,
              maxLife: 0.65,
              size: 4,
              color: '#ff7ab2',
              heart: true,
            });
          }
        }

        // Endless smooth speed ramp
        s.speed = Math.min(530, 245 + s.score * 0.055);
        const dx = s.speed * dt;
        s.scrollX += dx;
        if (s.groundSeamX > 0) {
          s.groundSeamX -= dx;
          if (s.groundSeamX <= 0) s.groundSeamX = -1;
        }

        // Score increments by ×2.5 once Princess Heaven is riding
        s.scoreFloat += (dx / 12) * s.scoreMultiplier;
        const nextScore = Math.floor(s.scoreFloat);
        if (nextScore !== s.score) {
          s.score = nextScore;
          setScore(nextScore);
          const bp = getBiomeProgress(nextScore);
          if (bp.stepIndex >= 4) achievementStore.unlock('runner-world-tour');
          if (bp.stepIndex >= 8) achievementStore.unlock('runner-all-worlds');
          if (nextScore >= 20000) achievementStore.unlock('runner-20k-legend');

          if (bp.biomeIdx !== s.biomeIdx || bp.loopNum !== s.loopNum) {
            s.prevBiomeIdx = s.biomeIdx;
            s.groundFromBiomeIdx = s.biomeIdx;
            s.biomeIdx = bp.biomeIdx;
            s.biomeBlendT = 0;
            s.groundSeamX = LOGIC_W + 39;
            s.loopNum = bp.loopNum;
            setBiomeIndex(bp.biomeIdx);
            setLoopCount(bp.loopNum);
            const b = BIOMES[bp.biomeIdx];
            s.bannerText =
              bp.loopNum > 1
                ? `LOOP ${bp.loopNum} · WORLD ${b.id} · ${b.name.toUpperCase()}`
                : `WORLD ${b.id} · ${b.name.toUpperCase()}`;
            s.bannerGold = false;
            s.bannerTimer = 2.6;
            s.portal = {
              x: LOGIC_W + 20,
              color: b.id % 2 === 0 ? '#ff4db8' : '#4beeff',
              triggered: false,
            };
            // Every 2nd world transition spawns an exciting Mini-Boss Sentinel encounter!
            if (bp.stepIndex > 0 && bp.stepIndex % 2 === 0 && !s.boss) {
              const bossHp = Math.min(5, 3 + Math.floor(bp.stepIndex / 4));
              s.boss = {
                x: LOGIC_W + 40,
                y: GROUND_Y - 72,
                hp: bossHp,
                maxHp: bossHp,
                timer: 6.5,
                fireCooldown: 1.5,
                hitFlash: 0,
                retreating: false,
              };
              s.nextSpawnDist = Math.max(s.nextSpawnDist, 420);
            }
            playDiscoverySfx();
          }
        }

        // 25% per-run Princess Heaven rescue encounter after 1,013 pts!
        if (
          s.heavenEligible &&
          !s.heavenSpawned &&
          !s.heavenRescued &&
          s.score >= HEAVEN_MIN_SCORE &&
          !s.boss &&
          s.nextSpawnDist > 80
        ) {
          s.heavenSpawned = true;
          s.heavenPickup = { x: LOGIC_W + 46, y: GROUND_Y - 40, w: 28, h: 40 };
          s.nextSpawnDist = Math.max(s.nextSpawnDist, 270);
        }

        // Vertical physics + coyote time + jump buffer + Two-Phase Combat Slam Stomp!
        if (s.onGround) s.coyoteTimer = 0.06;
        else s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
        if (s.jumpBufferTimer > 0) s.jumpBufferTimer = Math.max(0, s.jumpBufferTimer - dt);

        if (!s.onGround) {
          const prevY = s.y;
          s.vy += GRAVITY * dt;
          s.y += s.vy * dt;

          // Phase A — Swept Mid-Air Meteor Stomp (strictly before lethal enemy AABB!)
          if (s.wasSlamming && s.vy > 0) {
            const crushedMidAir = crushEnemiesInBox(
              s,
              PLAYER_X + 2,
              PLAYER_X + 46,
              Math.min(prevY, s.y) - 20,
              s.y + 8
            );
            if (crushedMidAir > 0) {
              s.stompGraceTimer = 0.14;
            }
          }

          if (s.y >= GROUND_Y) {
            s.y = GROUND_Y;
            const impactSlam = s.wasSlamming;
            s.vy = 0;
            s.onGround = true;
            s.wasSlamming = false;
            setIsAirborne(false);

            const puffCount = impactSlam ? 10 : 5;
            if (impactSlam) {
              s.shakeTimer = Math.max(s.shakeTimer, 0.12);
              s.slamsThisRun += 1;
              if (s.slamsThisRun >= 5) {
                achievementStore.unlock('runner-slam-duck');
              }
              s.shockwaves.push({
                x: PLAYER_X + 24,
                y: GROUND_Y,
                timer: 0.22,
                maxTimer: 0.22,
              });
              // Phase B — Ground-Impact Shockwave Blast (0 pts on empty floor; +40/+50 ONLY on kills!)
              const crushedGround = crushEnemiesInBox(
                s,
                PLAYER_X - 18,
                PLAYER_X + 94,
                GROUND_Y - 46,
                GROUND_Y + 4
              );
              if (crushedGround > 0) {
                s.stompGraceTimer = 0.14;
              }
            }
            for (let i = 0; i < puffCount; i++) {
              s.particles.push({
                x: PLAYER_X + 10 + Math.random() * 24,
                y: GROUND_Y - 3,
                vx: (Math.random() - 0.65) * (impactSlam ? 170 : 95),
                vy: -25 - Math.random() * (impactSlam ? 90 : 40),
                life: impactSlam ? 0.36 : 0.24,
                maxLife: impactSlam ? 0.36 : 0.24,
                size: impactSlam ? 4 : 3,
                color: impactSlam ? '#ffe27a' : '#dbe6f5',
              });
            }
            if (s.jumpBufferTimer > 0) {
              s.vy = JUMP_VEL;
              s.onGround = false;
              s.jumpBufferTimer = 0;
              setIsAirborne(true);
              playHopSfx();
            }
          }
        }

        // Pattern spawning (paused during Mini-Boss Sentinel skirmishes so sightline stays 100% fair!)
        if (!s.boss) {
          s.nextSpawnDist -= dx;
          if (s.nextSpawnDist <= 0) {
            const biome = BIOMES[s.biomeIdx % BIOMES.length];
            const patternSpan = spawnPattern(s, biome);
            const minRecovery = Math.max(170, s.speed * 0.62 + 72);
            const jitter = Math.max(85, 190 - s.score * 0.025);
            s.nextSpawnDist = patternSpan + minRecovery + Math.random() * jitter;
          }
        }

        // Player forgiving hitbox
        const ducking = s.duckHeld && s.onGround;
        const pBox = {
          left: PLAYER_X + 8,
          right: PLAYER_X + (ducking ? 42 : 38),
          top: s.y - (ducking ? 21 : 40),
          bottom: s.y - 2,
        };

        // Princess Heaven rescue touch check
        if (s.heavenPickup) {
          s.heavenPickup.x -= dx;
          const hp = s.heavenPickup;
          if (
            PLAYER_X + 48 > hp.x - 6 &&
            PLAYER_X - 6 < hp.x + hp.w + 6 &&
            s.y + 4 > hp.y - 6 &&
            s.y - 46 < hp.y + hp.h + 4
          ) {
            s.heavenPickup = null;
            s.heavenRescued = true;
            s.scoreMultiplier = HEAVEN_SCORE_MULT;
            setHeavenRescued(true);
            s.bannerText = '♥ PRINCESS HEAVEN RESCUED! ×2.5 + TWIN BOLTS ♥';
            s.bannerGold = true;
            s.bannerTimer = 3.2;
            playDiscoverySfx();
            achievementStore.unlock('princess-heaven');
            for (let i = 0; i < 14; i++) {
              const ang = (Math.PI * 2 * i) / 14;
              s.particles.push({
                x: PLAYER_X + 18,
                y: s.y - 26,
                vx: Math.cos(ang) * (60 + Math.random() * 75),
                vy: Math.sin(ang) * (55 + Math.random() * 65) - 35,
                life: 0.85,
                maxLife: 0.85,
                size: 4,
                color: '#ff6ea8',
                heart: true,
              });
            }
          } else if (hp.x + hp.w < -40) {
            s.heavenPickup = null;
          }
        }

        // Warp Portal pass-through
        if (s.portal) {
          s.portal.x -= dx;
          if (!s.portal.triggered && s.portal.x < PLAYER_X + 26) {
            s.portal.triggered = true;
            s.floatingTexts.push({
              x: PLAYER_X + 24,
              y: s.y - 46,
              text: '★ WARP! ★',
              color: s.portal.color,
              life: 0.85,
              maxLife: 0.85,
            });
          }
          if (s.portal.x < -60) s.portal = null;
        }

        // Collectibles (Gems & Shield Orbs)
        for (let i = s.collectibles.length - 1; i >= 0; i--) {
          const col = s.collectibles[i];
          col.x -= dx;
          if (col.x < -30) {
            s.collectibles.splice(i, 1);
            continue;
          }
          if (
            pBox.right + 6 > col.x &&
            pBox.left - 6 < col.x + 14 &&
            pBox.bottom + 6 > col.y &&
            pBox.top - 6 < col.y + 14
          ) {
            s.collectibles.splice(i, 1);
            if (col.kind === 'shield') {
              grantHexShield(s);
            } else {
              const pts = Math.round(15 * s.scoreMultiplier);
              s.scoreFloat += pts;
              playClickSfx();
              s.floatingTexts.push({
                x: col.x + 6,
                y: col.y - 4,
                text: `+${pts}`,
                color: s.heavenRescued ? '#ffe27a' : '#7bf0ff',
                life: 0.65,
                maxLife: 0.65,
              });
            }
          }
        }

        // Update Mini-Boss Sentinel
        if (s.boss) {
          const b = s.boss;
          if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
          if (!b.retreating) {
            if (b.x > LOGIC_W - 88) b.x -= 160 * dt;
            else {
              b.timer -= dt;
              b.fireCooldown -= dt;
              if (b.fireCooldown <= 0) {
                b.fireCooldown = 1.65;
                const aimLow = Math.random() < 0.55;
                s.projectiles.push({
                  x: b.x - 6,
                  y: aimLow ? GROUND_Y - 18 : GROUND_Y - 38,
                  vx: -(s.speed * 0.9 + 115),
                  vy: 0,
                  fromPlayer: false,
                  heavenTwin: false,
                  dmg: 1,
                });
                playShootSfx(false);
              }
              if (b.timer <= 0) b.retreating = true;
            }
          } else {
            b.x += 220 * dt;
            if (b.x > LOGIC_W + 70) s.boss = null;
          }
        }

        // Update Projectiles & Check Bullet Collisions
        for (let i = s.projectiles.length - 1; i >= 0; i--) {
          const pr = s.projectiles[i];
          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          if (pr.x > LOGIC_W + 24 || pr.x < -24) {
            s.projectiles.splice(i, 1);
            continue;
          }

          if (!pr.fromPlayer) {
            // Enemy orb hitting player
            if (
              pr.x + 6 > pBox.left &&
              pr.x - 6 < pBox.right &&
              pr.y + 6 > pBox.top &&
              pr.y - 6 < pBox.bottom
            ) {
              s.projectiles.splice(i, 1);
              if (handlePlayerHit(s)) break;
            }
            continue;
          }

          // Player Star-Bolt vs Indestructible Terrain (clinks off harmlessly!)
          let consumed = false;
          for (const obs of s.obstacles) {
            if (
              pr.x + 8 > obs.x &&
              pr.x - 4 < obs.x + obs.w &&
              pr.y + 5 > obs.y &&
              pr.y - 5 < obs.y + obs.h
            ) {
              consumed = true;
              playClinkSfx();
              for (let k = 0; k < 4; k++) {
                s.particles.push({
                  x: pr.x,
                  y: pr.y,
                  vx: -70 - Math.random() * 60,
                  vy: (Math.random() - 0.5) * 90,
                  life: 0.2,
                  maxLife: 0.2,
                  size: 2,
                  color: '#dbe6f5',
                });
              }
              break;
            }
          }
          if (consumed) {
            s.projectiles.splice(i, 1);
            continue;
          }

          // Player Star-Bolt vs Mini-Boss Sentinel
          if (s.boss && !s.boss.retreating) {
            const b = s.boss;
            if (
              pr.x + 10 > b.x - 10 &&
              pr.x - 6 < b.x + 38 &&
              pr.y + 10 > b.y - 16 &&
              pr.y - 10 < b.y + 38
            ) {
              s.projectiles.splice(i, 1);
              b.hp -= pr.dmg;
              b.hitFlash = 0.12;
              playEnemyPopSfx(false);
              if (b.hp <= 0) {
                s.explosions.push({ x: b.x + 14, y: b.y + 14, timer: 0.42, maxTimer: 0.42 });
                s.hitstopTimer = 0.035;
                s.shakeTimer = 0.24;
                const bossPts = Math.round(250 * Math.min(3.5, s.scoreMultiplier));
                s.scoreFloat += bossPts;
                s.boss = null;
                playBossDefeatSfx();
                achievementStore.unlock('runner-boss-slayer');

                // Smart Conditional Sentinel Reward: +1 Heart if injured, else Hex Shield, else +150 Overcharge!
                if (s.hearts < MAX_HEARTS) {
                  s.hearts = MAX_HEARTS;
                  setHearts(MAX_HEARTS);
                  s.bannerText = `★ SENTINEL SHATTERED! +${bossPts} & +1 ♥ ★`;
                  s.floatingTexts.push({
                    x: PLAYER_X + 26,
                    y: s.y - 48,
                    text: '+1 ♥ RESTORED!',
                    color: '#ff6ea8',
                    life: 1.05,
                    maxLife: 1.05,
                  });
                  for (let k = 0; k < 10; k++) {
                    const ang = (Math.PI * 2 * k) / 10;
                    s.particles.push({
                      x: PLAYER_X + 22,
                      y: s.y - 24,
                      vx: Math.cos(ang) * 70,
                      vy: Math.sin(ang) * 70 - 30,
                      life: 0.7,
                      maxLife: 0.7,
                      size: 4,
                      color: '#ff6ea8',
                      heart: true,
                    });
                  }
                } else if (!s.hasShield) {
                  grantHexShield(s);
                  s.bannerText = `★ SENTINEL SHATTERED! +${bossPts} & HEX SHIELD ★`;
                } else {
                  const overcharge = Math.round(150 * Math.min(3.5, s.scoreMultiplier));
                  s.scoreFloat += overcharge;
                  s.bannerText = `★ SENTINEL OVERCHARGE! +${bossPts + overcharge} ★`;
                }
                s.bannerGold = true;
                s.bannerTimer = 2.6;
              }
              continue;
            }
          }

          // Player Star-Bolt vs Destructible Enemies (only once visible on screen!)
          for (let j = s.enemies.length - 1; j >= 0; j--) {
            const en = s.enemies[j];
            if (en.x > LOGIC_W - 4) continue;
            const yForgive = pr.heavenTwin ? 12 : 7;
            if (
              pr.x + 10 > en.x &&
              pr.x - 6 < en.x + en.w &&
              pr.y + yForgive > en.y &&
              pr.y - yForgive < en.y + en.h
            ) {
              s.projectiles.splice(i, 1);
              en.hp -= pr.dmg;
              en.hitFlash = 0.12;
              if (en.hp > 0) {
                // Armored Brute knockback & shield crack!
                en.x += 18;
                playClinkSfx();
                s.floatingTexts.push({
                  x: en.x + en.w / 2,
                  y: en.y - 6,
                  text: 'CRACK!',
                  color: '#7bf0ff',
                  life: 0.5,
                  maxLife: 0.5,
                });
              } else {
                // Enemy defeated!
                const isAirshot = en.kind === 'hopper' && en.hopState === 'air';
                s.enemies.splice(j, 1);
                s.explosions.push({ x: en.x + en.w / 2, y: en.y + en.h / 2, timer: 0.32, maxTimer: 0.32 });
                s.killsThisRun += 1;
                setKills(s.killsThisRun);
                if (isAirshot) s.airshotsThisRun += 1;

                // Kill-Streak Combo + 0.5 Pip Energy Refund!
                s.killStreak = Math.min(5, s.killStreak + 1);
                s.killStreakTimer = 3.5;
                setCombo(s.killStreak);
                s.energy = Math.min(MAX_ENERGY, s.energy + 0.5);
                setEnergyPips(Math.floor(s.energy));

                const basePts =
                  en.kind === 'brute' ? 60 : isAirshot ? 40 : en.kind === 'hopper' ? 35 : en.kind === 'flyer' ? 30 : 25;
                const streakMult = 1 + 0.25 * (s.killStreak - 1);
                const totalMult = Math.min(3.5, streakMult * s.scoreMultiplier);
                const killPts = Math.round(basePts * totalMult);
                s.scoreFloat += killPts;

                if (en.kind === 'brute') s.hitstopTimer = 0.025;
                playEnemyPopSfx(isAirshot);
                if (s.killStreak >= 2) playComboSfx(s.killStreak);

                s.floatingTexts.push({
                  x: en.x + en.w / 2,
                  y: en.y - 8,
                  text: isAirshot
                    ? `AIRSHOT! +${killPts}`
                    : s.killStreak >= 2
                      ? `×${s.killStreak} +${killPts}`
                      : `+${killPts}`,
                  color: isAirshot ? '#e0a6ff' : '#ffe27a',
                  life: 0.78,
                  maxLife: 0.78,
                });

                // Achievement triggers
                if (s.killsThisRun >= 15) achievementStore.unlock('runner-sharpshooter');
                if (s.airshotsThisRun >= 5) achievementStore.unlock('runner-skeet-shot');
                if (s.killStreak >= 5) achievementStore.unlock('runner-combo-fury');
              }
              break;
            }
          }
        }

        // Advance Destructible Enemies (Including Hopping Jumpers!) & Check Collision / Close-Call
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const en = s.enemies[i];
          en.x -= dx * en.speedMult;
          en.phase += dt * 4;
          if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);

          if (en.kind === 'flyer') {
            en.y = en.baseY + Math.sin(en.phase * 1.4) * 12;
          } else if (en.kind === 'hopper') {
            if (en.hopState === 'run') {
              en.hopTimer -= dt;
              if (en.hopTimer <= 0 && en.x < LOGIC_W - 60 && en.x > PLAYER_X + 70) {
                en.hopState = 'telegraph';
                en.hopTimer = 0.18;
              }
            } else if (en.hopState === 'telegraph') {
              en.hopTimer -= dt;
              if (en.hopTimer <= 0) {
                en.hopState = 'air';
                en.vy = -440;
              }
            } else if (en.hopState === 'air') {
              en.vy += 1280 * dt;
              en.y += en.vy * dt;
              if (en.y >= en.baseY) {
                en.y = en.baseY;
                en.vy = 0;
                en.hopState = 'run';
                en.hopTimer = 0.85;
              }
            }
          }

          if (en.x + en.w < -50) {
            s.enemies.splice(i, 1);
            continue;
          }

          // Forgiving AABB check vs player (skip during brief mid-stomp enemy-contact grace!)
          if (
            s.stompGraceTimer <= 0 &&
            pBox.right > en.x + 4 &&
            pBox.left < en.x + en.w - 4 &&
            pBox.bottom > en.y + 4 &&
            pBox.top < en.y + en.h - 4
          ) {
            if (handlePlayerHit(s)) break;
            s.enemies.splice(i, 1);
            continue;
          }

          // Pacifist Close-Call Dodge Bonus when cleanly jumping over or ducking under an enemy!
          if (!en.closeCallAwarded && en.x + en.w < pBox.left) {
            const verticalGap = Math.min(
              Math.abs(pBox.bottom - en.y),
              Math.abs(en.y + en.h - pBox.top)
            );
            if (verticalGap <= 20) {
              en.closeCallAwarded = true;
              const bonus = Math.round(20 * s.scoreMultiplier);
              s.scoreFloat += bonus;
              s.floatingTexts.push({
                x: PLAYER_X + 20,
                y: s.y - 46,
                text: `CLOSE! +${bonus}`,
                color: '#6bf0b4',
                life: 0.72,
                maxLife: 0.72,
              });
            }
          }
        }

        // Advance Indestructible Terrain Obstacles & Check Collision
        for (let i = s.obstacles.length - 1; i >= 0; i--) {
          const obs = s.obstacles[i];
          obs.x -= dx;
          obs.phase += dt * 4;
          if (obs.x + obs.w < -60) {
            s.obstacles.splice(i, 1);
            continue;
          }
          const insetX = 3;
          const insetTop = obs.overhead ? 0 : 4;
          const insetBot = obs.overhead ? 2 : 3;
          if (
            pBox.right > obs.x + insetX &&
            pBox.left < obs.x + obs.w - insetX &&
            pBox.bottom > obs.y + insetTop &&
            pBox.top < obs.y + obs.h - insetBot
          ) {
            if (handlePlayerHit(s)) break;
            if (!obs.overhead) s.obstacles.splice(i, 1);
          }
        }
      } else if (statusRef.current === 'ready') {
        // Live Attract-Mode Showcase on Main Menu: gently scroll & smoothly crossfade biomes!
        s.animTime += dt;
        const attractDx = 65 * dt;
        s.scrollX += attractDx;
        if (s.biomeBlendT < 1) {
          s.biomeBlendT = Math.min(1, s.biomeBlendT + dt / 2.8);
        }
        if (s.groundSeamX > 0) {
          s.groundSeamX -= attractDx;
          if (s.groundSeamX <= 0) s.groundSeamX = -1;
        }
        if (s.portal) {
          s.portal.x -= attractDx;
          if (s.portal.x < -60) s.portal = null;
        }
        s.attractTimer += dt;
        if (s.attractTimer >= 6.5) {
          s.attractTimer = 0;
          const showcaseMax = Math.min(BIOMES.length, Math.max(3, progressRef.current.maxBiome));
          const nextIdx = (s.biomeIdx + 1) % showcaseMax;
          if (nextIdx !== s.biomeIdx) {
            s.prevBiomeIdx = s.biomeIdx;
            s.groundFromBiomeIdx = s.biomeIdx;
            s.biomeIdx = nextIdx;
            s.biomeBlendT = 0;
            s.groundSeamX = LOGIC_W + 39;
            const nb = BIOMES[nextIdx];
            s.portal = {
              x: LOGIC_W + 20,
              color: nb.id % 2 === 0 ? '#ff4db8' : '#4beeff',
              triggered: true,
            };
            setBiomeIndex(nextIdx);
          }
        }
      } else {
        s.animTime += dt * 0.5;
        if (s.hurtFlashTimer > 0) s.hurtFlashTimer = Math.max(0, s.hurtFlashTimer - dt);
        if (s.shakeTimer > 0) s.shakeTimer = Math.max(0, s.shakeTimer - dt);
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawFrame(ctx);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [persistProgress]);

  const currentBiome = BIOMES[biomeIndex % BIOMES.length];

  // Unified single-row 2-Thumb Gamepad on Mobile (Left: Duck/Slam | Center: 5-Pip Energy & Combo | Right: B=Shoot / A=Jump)
  const externalControls = isTouch ? (
    <div className="ext-ctrl ext-ctrl--runner-pad" role="group" aria-label="Minchu Run gamepad controls">
      <button
        type="button"
        className={`runner-btn runner-btn--duck ${isDucking ? 'runner-btn--pressed' : ''} ${isAirborne ? 'runner-btn--slam-ready' : ''}`}
        onPointerDown={(e) => {
          e.preventDefault();
          setDuckState(true);
        }}
        onPointerUp={() => setDuckState(false)}
        onPointerLeave={() => setDuckState(false)}
        onPointerCancel={() => setDuckState(false)}
      >
        {isAirborne ? '⚡ SLAM' : '⬇ DUCK'}
      </button>

      <div
        className="runner-pad__mid"
        aria-label={`Hearts ${hearts} of ${MAX_HEARTS}, Shield ${hasShield ? 'active' : 'inactive'}, Star-Bolt energy ${energyPips} of ${MAX_ENERGY}`}
      >
        <div className="runner-pad__vital">
          <span className={`runner-hearts runner-hearts--compact ${hurtPulse > 0 ? 'runner-hearts--hurt' : ''}`} key={hurtPulse}>
            {Array.from({ length: MAX_HEARTS }, (_, i) => (
              <span key={i} className={`runner-heart ${i < hearts ? 'runner-heart--full' : 'runner-heart--empty'}`}>
                ♥
              </span>
            ))}
          </span>
          <span
            className={`runner-shield-dot ${hasShield ? 'runner-shield-dot--on' : ''}`}
            title={hasShield ? 'Hex Shield Active' : 'No Shield'}
          >
            ⬡
          </span>
        </div>
        <div className="runner-energy-pips">
          {Array.from({ length: MAX_ENERGY }, (_, i) => (
            <span
              key={i}
              className={`runner-pip ${i < energyPips ? 'runner-pip--on' : ''} ${heavenRescued ? 'runner-pip--heaven' : ''}`}
            />
          ))}
        </div>
        {combo >= 2 && <span className="runner-combo-tag">×{combo} COMBO</span>}
      </div>

      <div className="runner-pad__ab">
        <button
          type="button"
          className={`runner-btn runner-btn--shoot ${energyPips === 0 ? 'runner-btn--empty' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            triggerShoot();
          }}
          disabled={status !== 'playing' || energyPips === 0}
        >
          ✦ SHOOT
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--jump"
          onPointerDown={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          onPointerUp={() => releaseJump()}
          onPointerCancel={() => releaseJump()}
        >
          ⬆ JUMP
        </button>
      </div>
    </div>
  ) : (
    <div className="ext-ctrl ext-ctrl--hint">
      <span>
        <strong>W / ↑ / Space</strong> = Jump &nbsp;·&nbsp; <strong>S / ↓</strong> = Duck / Slam &nbsp;·&nbsp;{' '}
        <strong>F / J / Z / → / Click</strong> = Shoot Star-Bolt &nbsp;·&nbsp; Endless 9-World Loop
      </span>
    </div>
  );

  return (
    <div className="runner-game">
      <div className={`mini-hud ${status === 'ready' ? 'mini-hud--menu' : ''}`}>
        {status === 'ready' ? (
          <>
            <span className="mini-hud__stat">
              SHOWCASE{' '}
              <strong>
                W{currentBiome.id}/{BIOMES.length} · {currentBiome.name}
              </strong>
            </span>
            <span className="mini-hud__stat">
              WORLDS <strong>{progress.maxBiome}/{BIOMES.length}</strong>
            </span>
            <span className="mini-hud__stat mini-hud__stat--best">
              BEST <strong>{progress.bestScore}</strong>
            </span>
          </>
        ) : (
          <>
            <span className="mini-hud__stat">
              SCORE <strong>{score}</strong>
            </span>
            <span className="mini-hud__stat" title="Star-Bolt Energy">
              ⚡
              <span className="runner-hud-pips">
                {Array.from({ length: MAX_ENERGY }, (_, i) => (
                  <span
                    key={i}
                    className={`runner-pip ${i < energyPips ? 'runner-pip--on' : ''} ${heavenRescued ? 'runner-pip--heaven' : ''}`}
                  />
                ))}
              </span>
            </span>
            {combo >= 2 && (
              <span className="mini-hud__pill mini-hud__pill--gold">×{combo} COMBO</span>
            )}
            {heavenRescued && (
              <span className="mini-hud__pill mini-hud__pill--heaven" data-runner="heaven-pill">
                ♥ HEAVEN ×2.5
              </span>
            )}
            <span className="mini-hud__stat">
              {loopCount > 1 ? `L${loopCount} · ` : ''}W
              <strong>
                {currentBiome.id}/{BIOMES.length} · {currentBiome.name}
              </strong>
            </span>
            <span className="mini-hud__stat mini-hud__stat--best">
              BEST <strong>{progress.bestScore}</strong>
            </span>
          </>
        )}
      </div>

      <div className="runner-game__stage">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="pixel-art runner-game__canvas"
          aria-label="Minchu Run endless action runner canvas"
          onPointerDown={(e) => {
            if (e.button === 0 && !isTouch && statusRef.current === 'playing') {
              triggerShoot();
            }
          }}
        />

        {status !== 'ready' && (
          <div
            className="runner-stage-vitality"
            aria-label={`${hearts} of ${MAX_HEARTS} hearts, Shield ${hasShield ? 'active' : 'inactive'}`}
          >
            <span
              key={`h-${hurtPulse}`}
              className={`runner-hearts runner-hearts--stage ${hurtPulse > 0 ? 'runner-hearts--hurt' : ''}`}
              data-runner="hearts"
              data-hearts={hearts}
            >
              {Array.from({ length: MAX_HEARTS }, (_, i) => (
                <span
                  key={i}
                  className={`runner-heart ${i < hearts ? 'runner-heart--full' : 'runner-heart--empty'}`}
                >
                  ♥
                </span>
              ))}
            </span>
            <span
              key={`s-${shieldPulse}`}
              className={`runner-shield-slot runner-shield-slot--stage ${hasShield ? 'runner-shield-slot--active' : ''} ${shieldPulse > 0 && hasShield ? 'runner-shield-slot--flash' : ''}`}
              data-runner="shield-pill"
              data-active={hasShield ? 'true' : 'false'}
            >
              <span className="runner-shield-slot__hex" aria-hidden="true">⬡</span>
              <span className="runner-shield-slot__label">SHIELD</span>
            </span>
          </div>
        )}

        {status === 'ready' && (
          <div className="runner-menu" data-runner="main-menu" data-view={menuView}>
            {menuView === 'main' && (
              <div className="runner-menu__panel runner-menu__panel--main">
                <div className="runner-menu__brand">
                  <div className="runner-menu__eyebrow">ENDLESS · 9 WORLDS</div>
                  <h3 className="runner-menu__title">MINCHU RUN</h3>
                  <div className="runner-menu__stats">
                    <span>BEST <strong>{progress.bestScore}</strong></span>
                    <span>WORLDS <strong>{progress.maxBiome}/9</strong></span>
                    <span>BEST KOs <strong>{progress.bestKills ?? 0}</strong></span>
                  </div>
                </div>
                <div className="runner-menu__actions">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--accent runner-menu__play"
                    data-runner="menu-play"
                    onMouseEnter={() => setPlayHover(true)}
                    onMouseLeave={() => setPlayHover(false)}
                    onClick={startGame}
                  >
                    ▶ PLAY
                  </button>
                  <div className="runner-menu__subrow">
                    <button
                      type="button"
                      className="pixel-btn runner-menu__subbtn"
                      data-runner="menu-howto"
                      onClick={() => {
                        playClickSfx();
                        setMenuView('howto');
                      }}
                    >
                      RULES
                    </button>
                    <button
                      type="button"
                      className="pixel-btn runner-menu__subbtn"
                      data-runner="menu-worlds"
                      onClick={() => {
                        playClickSfx();
                        setMenuView('worlds');
                      }}
                    >
                      WORLDS ({progress.maxBiome}/9)
                    </button>
                    <button
                      type="button"
                      className={`pixel-btn runner-menu__subbtn ${sfxOn ? 'runner-menu__subbtn--on' : ''}`}
                      data-runner="menu-sfx"
                      onClick={toggleSfx}
                    >
                      {sfxOn ? '🔊 SFX' : '🔇 SFX'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {menuView === 'howto' && (
              <div className="runner-menu__panel runner-menu__panel--wide" data-runner="howto-panel">
                <div className="runner-menu__header">
                  <h3 className="runner-menu__subtitle">CONTROLS &amp; COMBAT RULES</h3>
                  <button
                    type="button"
                    className="pixel-btn runner-menu__back"
                    onClick={() => {
                      playClickSfx();
                      setMenuView('main');
                    }}
                  >
                    ← BACK
                  </button>
                </div>
                <div className="runner-menu__howto-grid">
                  <div className="runner-menu__col">
                    <div className="runner-menu__col-title">{isTouch ? 'TOUCH GAMEPAD' : 'KEYBOARD & MOUSE'}</div>
                    <ul>
                      <li><strong>{isTouch ? '⬆ JUMP' : 'W / ↑ / Space'}</strong> — Variable Jump</li>
                      <li><strong>{isTouch ? '⬇ DUCK / ⚡ SLAM' : 'S / ↓'}</strong> — Duck · Mid-air Slam Stomp (+40/+50 KO &amp; +1⚡; 0 on empty floor)</li>
                      <li><strong>{isTouch ? '✦ SHOOT' : 'F / J / Z / → / Click'}</strong> — Star-Bolt (5⚡)</li>
                    </ul>
                  </div>
                  <div className="runner-menu__col">
                    <div className="runner-menu__col-title">SURVIVAL &amp; SECRETS</div>
                    <ul>
                      <li><strong>♥ ♥ 2 Hearts + ⬡ Hex Shield</strong> absorbs 1st hit</li>
                      <li><strong>Creatures</strong> = Shoot/Stomp · <strong>Terrain</strong> = Jump/Duck</li>
                      <li><strong>Mini-Boss</strong> every 2 worlds → +1♥ or ⬡ Shield</li>
                      <li><strong>Princess Heaven</strong> (25% past 1,013) → ×2.5 + Twin Bolts</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {menuView === 'worlds' && (
              <div className="runner-menu__panel runner-menu__panel--wide" data-runner="worlds-panel">
                <div className="runner-menu__header">
                  <h3 className="runner-menu__subtitle">9-WORLD CODEX ({progress.maxBiome}/9 UNLOCKED)</h3>
                  <button
                    type="button"
                    className="pixel-btn runner-menu__back"
                    onClick={() => {
                      playClickSfx();
                      setMenuView('main');
                    }}
                  >
                    ← BACK
                  </button>
                </div>
                <div className="runner-menu__worlds-grid">
                  {BIOMES.map((b) => {
                    const unlocked = b.id <= Math.max(1, progress.maxBiome);
                    return (
                      <div
                        key={b.id}
                        className={`runner-world-tile ${unlocked ? 'runner-world-tile--open' : 'runner-world-tile--locked'}`}
                      >
                        <span
                          className="runner-world-tile__swatch"
                          style={{ background: unlocked ? b.accent : '#2a3752' }}
                          aria-hidden="true"
                        />
                        <div className="runner-world-tile__info">
                          <span className="runner-world-tile__name">
                            W{b.id} · {unlocked ? b.name : '???'}
                          </span>
                          <span className="runner-world-tile__foe">
                            {unlocked ? b.featuredCreature : 'LOCKED'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {status === 'gameover' && (
          <div className="mini-overlay">
            <div className="mini-overlay__card">
              <h3 className="mini-overlay__title">BONKED!</h3>
              <p className="mini-overlay__desc">
                {`Score: ${score} · KOs: ${kills}${heavenRescued ? ' (♥ ×2.5 Heaven)' : ''} · ${loopCount > 1 ? `Loop ${loopCount} ` : ''}${currentBiome.name} · Best: ${Math.max(progress.bestScore, score)}`}
              </p>
              <div className="runner-gameover__actions">
                <button
                  type="button"
                  className="pixel-btn pixel-btn--accent"
                  onClick={startGame}
                >
                  Run Again ↻
                </button>
                <button
                  type="button"
                  className="pixel-btn"
                  data-runner="gameover-menu"
                  onClick={returnToMenu}
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {controlsHost ? createPortal(externalControls, controlsHost) : externalControls}
    </div>
  );
}
