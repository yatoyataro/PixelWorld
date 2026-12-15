import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  dbGet,
  dbSet,
  DEFAULT_SNAKE_PROGRESS,
  type SnakeProgress,
} from '../../storage/pixelDb';
import {
  playClickSfx,
  playComboSfx,
  playDiscoverySfx,
  playPurrSfx,
} from '../../audio/pixelAudio';
import { achievementStore } from '../../achievements/achievementStore';

interface MinchuSnakeGameProps {
  controlsHost: HTMLElement | null;
  isTouch: boolean;
}

interface Point {
  x: number;
  y: number;
}

export interface SnakeFoodItem extends Point {
  golden: boolean;
}

interface BonusTreat extends Point {
  kind: 'catnip' | 'ghost';
  ticksLeft: number;
}

interface SnakePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SnakeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type GameStatus = 'ready' | 'playing' | 'gameover' | 'won';
type SnakeMode = 'classic' | 'wrap';

const COLS = 18;
const ROWS = 14;
const CELL = 32; // Upgraded to native 32x32 sprite tiles (576x448 canvas)
const CANVAS_W = COLS * CELL; // 576
const CANVAS_H = ROWS * CELL; // 448
const INITIAL_LEN = 3;
// Max length 35 on a 252-cell board leaves 217 free cells and enforces >= 5-cell
// Manhattan clearance between every Minchu spawn and the snake's tail.
const MAX_LENGTH = 35;
const MIN_TAIL_CLEARANCE = 5;
export const DOUBLE_MINCHU_CHANCE = 0.2; // 20% chance to spawn 2 Minchus at once
export const GOLDEN_MINCHU_CHANCE = 0.0001; // 0.01% (1 in 10,000) chance for Golden Minchu
const REGULAR_FOOD_POINTS = 10;
const GOLDEN_FOOD_POINTS = 100;
const DOUBLE_FEAST_TICKS = 14;

const DIR_VEC: Record<Dir, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

function tickMsForEaten(eaten: number): number {
  return Math.max(68, Math.round(175 - eaten * 3.35));
}

function manhattan(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Spawns a fresh Minchu wave (ONLY invoked when all previous board Minchus have been eaten):
 * - 20% chance to spawn 2 Minchus simultaneously, 80% chance to spawn 1.
 * - Each spawned Minchu independently rolls a 0.01% (0.0001) chance to be a Golden Minchu.
 * - Enforces >= 5-cell Manhattan clearance from the snake's tail and distinct tiles.
 */
export function spawnFoodWave(
  snake: Point[],
  rng: () => number = Math.random
): SnakeFoodItem[] {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const tail = snake[snake.length - 1];
  const preferred: Point[] = [];
  const fallback: Point[] = [];

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (occupied.has(`${x},${y}`)) continue;
      const pt = { x, y };
      if (manhattan(pt, tail) >= MIN_TAIL_CLEARANCE) {
        preferred.push(pt);
      } else {
        fallback.push(pt);
      }
    }
  }

  const desiredCount = rng() < DOUBLE_MINCHU_CHANCE ? 2 : 1;
  const pool = preferred.length >= desiredCount ? [...preferred] : [...preferred, ...fallback];
  const items: SnakeFoodItem[] = [];

  for (let i = 0; i < desiredCount && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const chosen = pool.splice(idx, 1)[0];
    items.push({
      x: chosen.x,
      y: chosen.y,
      golden: rng() < GOLDEN_MINCHU_CHANCE,
    });
  }

  return items.length > 0 ? items : [{ x: 0, y: 0, golden: false }];
}

function spawnBonusTreat(snake: Point[], foods: SnakeFoodItem[]): BonusTreat | null {
  if (Math.random() >= 0.18) return null;
  const occupied = new Set([
    ...snake.map((p) => `${p.x},${p.y}`),
    ...foods.map((f) => `${f.x},${f.y}`),
  ]);
  const tail = snake[snake.length - 1];
  const candidates: Point[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (occupied.has(`${x},${y}`)) continue;
      const pt = { x, y };
      if (manhattan(pt, tail) >= MIN_TAIL_CLEARANCE) candidates.push(pt);
    }
  }
  if (candidates.length === 0) return null;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  return {
    x: chosen.x,
    y: chosen.y,
    kind: Math.random() < 0.62 ? 'catnip' : 'ghost',
    ticksLeft: 28,
  };
}

function stepDir(from: Point, to: Point): 'U' | 'D' | 'L' | 'R' {
  let dx = to.x - from.x;
  let dy = to.y - from.y;
  // Handle wrap-around adjacency cleanly
  if (dx > 1) dx = -1;
  else if (dx < -1) dx = 1;
  if (dy > 1) dy = -1;
  else if (dy < -1) dy = 1;
  if (dx > 0) return 'R';
  if (dx < 0) return 'L';
  if (dy > 0) return 'D';
  return 'U';
}

export function MinchuSnakeGame({ controlsHost, isTouch }: MinchuSnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const atlasRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<GameStatus>('ready');
  const [mode, setMode] = useState<SnakeMode>('classic');
  const [score, setScore] = useState(0);
  const [length, setLength] = useState(INITIAL_LEN);
  const [speedMult, setSpeedMult] = useState(1.0);
  const [activeWaveCount, setActiveWaveCount] = useState(1);
  const [hasGoldenOnBoard, setHasGoldenOnBoard] = useState(false);
  const [goldenBanner, setGoldenBanner] = useState(false);
  const [doubleComboTicks, setDoubleComboTicks] = useState(0);
  const [activeBuff, setActiveBuff] = useState<'none' | 'catnip' | 'ghost'>('none');
  const [dashHeld, setDashHeld] = useState(false);
  const [progress, setProgress] = useState<SnakeProgress>(DEFAULT_SNAKE_PROGRESS);

  const snakeRef = useRef<Point[]>([
    { x: 6, y: 7 },
    { x: 5, y: 7 },
    { x: 4, y: 7 },
  ]);
  const dirRef = useRef<Dir>('RIGHT');
  const queueRef = useRef<Dir[]>([]);
  const foodsRef = useRef<SnakeFoodItem[]>([{ x: 13, y: 7, golden: false }]);
  const bonusRef = useRef<BonusTreat | null>(null);
  const scoreRef = useRef(0);
  const statusRef = useRef<GameStatus>('ready');
  const modeRef = useRef<SnakeMode>('classic');
  modeRef.current = mode;
  const dashRef = useRef(false);
  const doubleComboTicksRef = useRef(0);
  const doubleFeastStreakRef = useRef(0);
  const doubleFeastTotalRef = useRef(0);
  const slowMoUntilRef = useRef(0);
  const ghostUntilRef = useRef(0);
  const particlesRef = useRef<SnakeParticle[]>([]);
  const popupsRef = useRef<SnakePopup[]>([]);
  const goldenFlashTimerRef = useRef<number | null>(null);
  const progressRef = useRef<SnakeProgress>(DEFAULT_SNAKE_PROGRESS);
  progressRef.current = progress;

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      atlasRef.current = img;
    };
    img.src = './assets/games/minchu-snake/snake-atlas.png';
  }, []);

  useEffect(() => {
    void dbGet('snake').then((saved) => {
      if (saved) setProgress(saved);
    });
    return () => {
      if (goldenFlashTimerRef.current !== null) {
        window.clearTimeout(goldenFlashTimerRef.current);
      }
    };
  }, []);

  const persistProgress = useCallback((nextScore: number, nextLen: number, won: boolean) => {
    const cur = progressRef.current;
    const updated: SnakeProgress = {
      bestScore: Math.max(cur.bestScore, nextScore),
      bestLength: Math.max(cur.bestLength, nextLen),
      wins: cur.wins + (won ? 1 : 0),
    };
    if (
      updated.bestScore !== cur.bestScore ||
      updated.bestLength !== cur.bestLength ||
      updated.wins !== cur.wins
    ) {
      setProgress(updated);
      void dbSet('snake', updated);
    }
  }, []);

  const spawnBurst = (cellX: number, cellY: number, color: string, text: string) => {
    const cx = cellX * CELL + CELL / 2;
    const cy = cellY * CELL + CELL / 2;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * (50 + Math.random() * 65),
        vy: Math.sin(ang) * (50 + Math.random() * 65),
        life: 0.42,
        maxLife: 0.42,
        size: 4,
        color,
      });
    }
    popupsRef.current.push({
      x: cx,
      y: cy - 8,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  };

  const resetAndStart = useCallback(() => {
    const startSnake: Point[] = [
      { x: 6, y: 7 },
      { x: 5, y: 7 },
      { x: 4, y: 7 },
    ];
    snakeRef.current = startSnake;
    dirRef.current = 'RIGHT';
    queueRef.current = [];
    const wave = spawnFoodWave(startSnake);
    foodsRef.current = wave;
    bonusRef.current = null;
    doubleComboTicksRef.current = 0;
    doubleFeastStreakRef.current = 0;
    doubleFeastTotalRef.current = 0;
    slowMoUntilRef.current = 0;
    ghostUntilRef.current = 0;
    particlesRef.current = [];
    popupsRef.current = [];
    setActiveWaveCount(wave.length);
    setHasGoldenOnBoard(wave.some((f) => f.golden));
    setGoldenBanner(false);
    setDoubleComboTicks(0);
    setActiveBuff('none');
    scoreRef.current = 0;
    statusRef.current = 'playing';
    setScore(0);
    setLength(INITIAL_LEN);
    setSpeedMult(1.0);
    setStatus('playing');
    playClickSfx();
  }, []);

  const queueDirection = useCallback(
    (next: Dir) => {
      if (statusRef.current === 'ready') {
        resetAndStart();
      }
      if (statusRef.current !== 'playing') return;
      const last =
        queueRef.current.length > 0
          ? queueRef.current[queueRef.current.length - 1]
          : dirRef.current;
      if (next === last || next === OPPOSITE[last]) return;
      if (queueRef.current.length < 2) {
        queueRef.current.push(next);
      }
    },
    [resetAndStart]
  );

  // Keyboard controls (WASD + Arrows + Shift/Space Turbo Dash)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        queueDirection('UP');
      } else if (k === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        queueDirection('DOWN');
      } else if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        queueDirection('LEFT');
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        queueDirection('RIGHT');
      } else if (e.key === 'Shift' || (e.key === ' ' && statusRef.current === 'playing')) {
        e.preventDefault();
        e.stopPropagation();
        dashRef.current = true;
        setDashHeld(true);
      } else if (
        (e.key === ' ' || e.key === 'Enter') &&
        (statusRef.current === 'ready' ||
          statusRef.current === 'gameover' ||
          statusRef.current === 'won')
      ) {
        e.preventDefault();
        e.stopPropagation();
        resetAndStart();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.key === ' ') {
        dashRef.current = false;
        setDashHeld(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [queueDirection, resetAndStart]);

  // 60fps Visual Render Loop (decoupled from deterministic grid tick for butter-smooth animations & particles!)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Update particles & popups
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const pt = particlesRef.current[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particlesRef.current.splice(i, 1);
      }
      for (let i = popupsRef.current.length - 1; i >= 0; i--) {
        const pop = popupsRef.current[i];
        pop.y -= 30 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popupsRef.current.splice(i, 1);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        const atlas = atlasRef.current;
        const animFrame = Math.floor(now / 190) % 4;
        const isSlowMo = now < slowMoUntilRef.current;
        const isGhost = now < ghostUntilRef.current;

        // Subtle checkerboard grid
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#0c1422' : '#111d2e';
            ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
          }
        }

        // Subtle board rim glow for active Slow-Mo or Ghost buff or Wrap mode
        if (isGhost || isSlowMo) {
          ctx.strokeStyle = isGhost ? 'rgba(90, 232, 255, 0.75)' : 'rgba(82, 240, 170, 0.7)';
          ctx.lineWidth = 4;
          ctx.strokeRect(2, 2, CANVAS_W - 4, CANVAS_H - 4);
        } else if (modeRef.current === 'wrap') {
          ctx.strokeStyle = 'rgba(130, 175, 255, 0.35)';
          ctx.setLineDash([8, 8]);
          ctx.lineWidth = 3;
          ctx.strokeRect(2, 2, CANVAS_W - 4, CANVAS_H - 4);
          ctx.setLineDash([]);
        }

        // Draw optional Timed Bonus Treat (Mint Catnip or Ghost Yarn)
        const bonus = bonusRef.current;
        if (bonus && atlas) {
          const blinkHide = bonus.ticksLeft <= 6 && Math.floor(now / 100) % 2 === 0;
          if (!blinkHide) {
            const col = (bonus.kind === 'catnip' ? 4 : 6) + (animFrame % 2);
            ctx.drawImage(atlas, col * 32, 2 * 32, 32, 32, bonus.x * CELL, bonus.y * CELL, CELL, CELL);
          }
        }

        // Draw Active Minchu Food(s) + Double-Feast Countdown Ring!
        for (const item of foodsRef.current) {
          const fx = item.x * CELL;
          const fy = item.y * CELL;
          if (doubleComboTicksRef.current > 0 && foodsRef.current.length === 1) {
            // Pulsing emerald-gold Double-Feast target ring!
            const pct = doubleComboTicksRef.current / DOUBLE_FEAST_TICKS;
            ctx.strokeStyle = '#ffe26b';
            ctx.lineWidth = 2;
            ctx.strokeRect(fx + 1, fy + 1, CELL - 2, CELL - 2);
            ctx.fillStyle = '#ffe26b';
            ctx.fillRect(fx + 2, fy + CELL - 3, Math.round((CELL - 4) * pct), 2);
          }
          if (atlas) {
            const row = item.golden ? 4 : 3;
            ctx.drawImage(atlas, animFrame * 32, row * 32, 32, 32, fx, fy, CELL, CELL);
          } else {
            ctx.fillStyle = item.golden ? '#ffd23f' : '#c4cbd4';
            ctx.fillRect(fx + 4, fy + 4, CELL - 8, CELL - 8);
          }
        }

        // Draw Seamless Connected Pixel Serpent from snake-atlas.png
        const snake = snakeRef.current;
        const head = snake[0];
        const nearFood = foodsRef.current.some((f) => manhattan(head, f) <= 2);

        ctx.save();
        if (isGhost) ctx.globalAlpha = 0.62;

        for (let i = snake.length - 1; i >= 0; i--) {
          const seg = snake[i];
          const px = seg.x * CELL;
          const py = seg.y * CELL;

          if (!atlas) {
            ctx.fillStyle = i === 0 ? '#52e3a4' : '#2dbd84';
            ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
            continue;
          }

          if (i === 0) {
            // Head: normal (cols 0-3) or open-mouth anticipation (cols 4-7)
            const dIdx = { RIGHT: 0, LEFT: 1, UP: 2, DOWN: 3 }[dirRef.current];
            const col = (nearFood ? 4 : 0) + dIdx;
            ctx.drawImage(atlas, col * 32, 0, 32, 32, px, py, CELL, CELL);
          } else if (i === snake.length - 1) {
            // Tapered tail oriented toward previous segment
            const prev = snake[i - 1];
            const d = stepDir(seg, prev);
            const tIdx = { R: 0, L: 1, U: 2, D: 3 }[d];
            ctx.drawImage(atlas, tIdx * 32, 2 * 32, 32, 32, px, py, CELL, CELL);
          } else {
            // Body straight or rounded corner elbow!
            const prev = snake[i - 1];
            const next = snake[i + 1];
            const d1 = stepDir(seg, prev);
            const d2 = stepDir(seg, next);
            const pair = [d1, d2].sort().join('');
            let col = 0;
            if (pair === 'LR') col = 0; // Horizontal straight
            else if (pair === 'DU') col = 1; // Vertical straight
            else if (pair === 'RU') col = 2; // NE elbow
            else if (pair === 'LU') col = 3; // NW elbow
            else if (pair === 'DR') col = 4; // SE elbow
            else if (pair === 'DL') col = 5; // SW elbow
            ctx.drawImage(atlas, col * 32, 1 * 32, 32, 32, px, py, CELL, CELL);
          }
        }
        ctx.restore();

        // Particles & Floating Popups
        for (const pt of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = pt.color;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        }
        ctx.globalAlpha = 1;

        for (const pop of popupsRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
          ctx.font = 'bold 13px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#070a14';
          ctx.fillText(pop.text, Math.round(pop.x) + 1, Math.round(pop.y) + 1);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Main variable-speed deterministic Snake logic loop
  useEffect(() => {
    if (status !== 'playing') return;

    let timerId = 0;

    const step = () => {
      if (statusRef.current !== 'playing') return;

      const now = performance.now();
      const isSlowMo = now < slowMoUntilRef.current;
      const isGhost = now < ghostUntilRef.current;
      const nextBuff: 'none' | 'catnip' | 'ghost' = isGhost
        ? 'ghost'
        : isSlowMo
          ? 'catnip'
          : 'none';
      setActiveBuff((prev) => (prev === nextBuff ? prev : nextBuff));

      if (queueRef.current.length > 0) {
        dirRef.current = queueRef.current.shift()!;
      }

      const snake = snakeRef.current;
      const vec = DIR_VEC[dirRef.current];
      let nx = snake[0].x + vec.x;
      let ny = snake[0].y + vec.y;

      // Wall collision (Classic = fatal, Wrap = clean teleport across edges!)
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        if (modeRef.current === 'wrap') {
          nx = (nx + COLS) % COLS;
          ny = (ny + ROWS) % ROWS;
        } else {
          statusRef.current = 'gameover';
          setStatus('gameover');
          persistProgress(scoreRef.current, snake.length, false);
          return;
        }
      }
      const nextHead: Point = { x: nx, y: ny };

      // Decrement Double-Feast combo timer & Bonus Treat timer
      if (doubleComboTicksRef.current > 0) {
        doubleComboTicksRef.current -= 1;
        setDoubleComboTicks(doubleComboTicksRef.current);
        if (doubleComboTicksRef.current === 0) {
          doubleFeastStreakRef.current = 0;
        }
      }
      if (bonusRef.current) {
        bonusRef.current.ticksLeft -= 1;
        if (bonusRef.current.ticksLeft <= 0) bonusRef.current = null;
      }

      const eatenIdx = foodsRef.current.findIndex(
        (f) => f.x === nextHead.x && f.y === nextHead.y
      );
      const ateFood = eatenIdx !== -1;

      // Self collision check (Ghost Yarn lets you weave safely through your own coils!)
      const bodyToCheck = ateFood ? snake : snake.slice(0, snake.length - 1);
      const hitSelf = bodyToCheck.some((p) => p.x === nextHead.x && p.y === nextHead.y);
      if (hitSelf) {
        if (isGhost) {
          achievementStore.unlock('snake-phantom-weave');
        } else {
          statusRef.current = 'gameover';
          setStatus('gameover');
          persistProgress(scoreRef.current, snake.length, false);
          return;
        }
      }

      // Check Optional Bonus Treat (Mint Catnip / Ghost Yarn — does NOT grow snake!)
      if (
        bonusRef.current &&
        bonusRef.current.x === nextHead.x &&
        bonusRef.current.y === nextHead.y
      ) {
        const picked = bonusRef.current;
        bonusRef.current = null;
        if (picked.kind === 'catnip') {
          scoreRef.current += 20;
          slowMoUntilRef.current = now + 4000;
          setActiveBuff('catnip');
          playDiscoverySfx();
          spawnBurst(nextHead.x, nextHead.y, '#6bf0b4', 'CATNIP SLOW-MO +20!');
        } else {
          scoreRef.current += 25;
          ghostUntilRef.current = now + 3500;
          setActiveBuff('ghost');
          playDiscoverySfx();
          spawnBurst(nextHead.x, nextHead.y, '#59e0ff', 'GHOST TAIL +25!');
        }
        setScore(scoreRef.current);
      }

      const nextSnake = [nextHead, ...snake];
      if (!ateFood) {
        nextSnake.pop();
      } else {
        const wasDoubleWave = foodsRef.current.length === 2;
        const eatenItem = foodsRef.current.splice(eatenIdx, 1)[0];
        const dashBonus = dashRef.current ? 2 : 0;
        let pts = (eatenItem.golden ? GOLDEN_FOOD_POINTS : REGULAR_FOOD_POINTS) + dashBonus;

        // Double-Feast Combo Bonus when grabbing the 2nd Minchu in time!
        if (!wasDoubleWave && doubleComboTicksRef.current > 0 && foodsRef.current.length === 0) {
          doubleFeastStreakRef.current += 1;
          doubleFeastTotalRef.current += 1;
          const comboBonus = 25 + (doubleFeastStreakRef.current - 1) * 5;
          pts += comboBonus;
          doubleComboTicksRef.current = 0;
          setDoubleComboTicks(0);
          playComboSfx(doubleFeastStreakRef.current + 1);
          spawnBurst(nextHead.x, nextHead.y, '#ffe26b', `DOUBLE FEAST! +${pts}`);
          if (doubleFeastTotalRef.current >= 3) {
            achievementStore.unlock('snake-double-feast');
          }
        } else if (eatenItem.golden) {
          spawnBurst(nextHead.x, nextHead.y, '#ffd859', `★ GOLDEN +${pts}!`);
        } else {
          spawnBurst(nextHead.x, nextHead.y, '#7bf5c4', `+${pts}`);
        }

        // If 2 Minchus were on board and we just ate #1, start the 14-step Double-Feast ring!
        if (wasDoubleWave && foodsRef.current.length === 1) {
          doubleComboTicksRef.current = DOUBLE_FEAST_TICKS;
          setDoubleComboTicks(DOUBLE_FEAST_TICKS);
        }

        scoreRef.current += pts;
        const nextLen = nextSnake.length;
        const eatenCount = nextLen - INITIAL_LEN;
        const baseMs = tickMsForEaten(eatenCount);
        const nextSpeedMult = Number((175 / baseMs).toFixed(1));
        setScore(scoreRef.current);
        setLength(nextLen);
        setSpeedMult(nextSpeedMult);

        if (eatenItem.golden) {
          playDiscoverySfx();
          achievementStore.unlock('golden-minchu');
          setGoldenBanner(true);
          if (goldenFlashTimerRef.current !== null) {
            window.clearTimeout(goldenFlashTimerRef.current);
          }
          goldenFlashTimerRef.current = window.setTimeout(() => {
            setGoldenBanner(false);
          }, 2600);
        } else {
          playPurrSfx();
        }

        if (scoreRef.current >= 150) achievementStore.unlock('snake-glutton');
        if (nextSpeedMult >= 2.0) achievementStore.unlock('snake-speed-demon');

        if (nextLen >= MAX_LENGTH) {
          snakeRef.current = nextSnake;
          foodsRef.current = [];
          setActiveWaveCount(0);
          setHasGoldenOnBoard(false);
          statusRef.current = 'won';
          setStatus('won');
          playDiscoverySfx();
          achievementStore.unlock('snake-max-length');
          persistProgress(scoreRef.current, nextLen, true);
          return;
        }

        // CRITICAL WAVE RULE: If 2 Minchus spawned, NO new Minchu spawns until BOTH are eaten!
        if (foodsRef.current.length === 0) {
          const nextWave = spawnFoodWave(nextSnake);
          foodsRef.current = nextWave;
          if (!bonusRef.current) {
            bonusRef.current = spawnBonusTreat(nextSnake, nextWave);
          }
        }
        setActiveWaveCount(foodsRef.current.length);
        setHasGoldenOnBoard(foodsRef.current.some((f) => f.golden));
      }

      snakeRef.current = nextSnake;

      const eatenNow = nextSnake.length - INITIAL_LEN;
      let nextTickMs = tickMsForEaten(eatenNow);
      if (isSlowMo) nextTickMs = Math.round(nextTickMs * 1.35);
      else if (dashRef.current) nextTickMs = Math.max(54, Math.round(nextTickMs * 0.68));
      timerId = window.setTimeout(step, nextTickMs);
    };

    const eatenInit = snakeRef.current.length - INITIAL_LEN;
    timerId = window.setTimeout(step, tickMsForEaten(eatenInit));
    return () => window.clearTimeout(timerId);
  }, [status, persistProgress]);

  const externalControls = isTouch ? (
    <div className="ext-ctrl ext-ctrl--snake" role="group" aria-label="Snake directional controls">
      <div className="snake-dpad snake-dpad--compact">
        <button
          type="button"
          className="snake-dpad__btn snake-dpad__up"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('UP');
          }}
          aria-label="Move Up"
        >
          ▲
        </button>
        <button
          type="button"
          className="snake-dpad__btn snake-dpad__left"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('LEFT');
          }}
          aria-label="Move Left"
        >
          ◀
        </button>
        <button
          type="button"
          className="snake-dpad__btn snake-dpad__down"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('DOWN');
          }}
          aria-label="Move Down"
        >
          ▼
        </button>
        <button
          type="button"
          className="snake-dpad__btn snake-dpad__right"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection('RIGHT');
          }}
          aria-label="Move Right"
        >
          ▶
        </button>
      </div>

      <button
        type="button"
        className={`runner-btn snake-dash-btn ${dashHeld ? 'runner-btn--slam-ready' : ''}`}
        onPointerDown={(e) => {
          e.preventDefault();
          dashRef.current = true;
          setDashHeld(true);
        }}
        onPointerUp={() => {
          dashRef.current = false;
          setDashHeld(false);
        }}
        onPointerLeave={() => {
          dashRef.current = false;
          setDashHeld(false);
        }}
        onPointerCancel={() => {
          dashRef.current = false;
          setDashHeld(false);
        }}
      >
        ⚡ DASH
      </button>
    </div>
  ) : (
    <div className="ext-ctrl ext-ctrl--hint">
      <span>
        <strong>W / A / S / D</strong> or <strong>Arrows</strong> = Move &nbsp;·&nbsp;{' '}
        <strong>Hold Shift / Space</strong> = Turbo Dash (+2/eat) &nbsp;·&nbsp; Grab 🌿 Catnip &amp; 🧶 Ghost Yarn!
      </span>
    </div>
  );

  return (
    <div className="snake-game">
      <div className="mini-hud">
        <span className="mini-hud__stat">SCORE <strong>{score}</strong></span>
        <span className="mini-hud__stat">LEN <strong>{length}/{MAX_LENGTH}</strong></span>
        <span className="mini-hud__stat">SPD <strong>{speedMult.toFixed(1)}x</strong></span>
        {activeWaveCount >= 2 && status === 'playing' && (
          <span className="mini-hud__pill mini-hud__pill--double">×2 MINCHU</span>
        )}
        {doubleComboTicks > 0 && status === 'playing' && (
          <span className="mini-hud__pill mini-hud__pill--gold">COMBO ×2!</span>
        )}
        {activeBuff === 'catnip' && (
          <span className="mini-hud__pill mini-hud__pill--double">🌿 SLOW-MO</span>
        )}
        {activeBuff === 'ghost' && (
          <span className="mini-hud__pill mini-hud__pill--heaven">🧶 GHOST</span>
        )}
        {(hasGoldenOnBoard || goldenBanner) && (
          <span className="mini-hud__pill mini-hud__pill--gold">
            {goldenBanner ? '★ GOLDEN +100!' : '★ GOLDEN!'}
          </span>
        )}
        <span className="mini-hud__stat mini-hud__stat--best">
          BEST <strong>{progress.bestScore}</strong>
        </span>
      </div>

      <div className="snake-game__stage">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="pixel-art snake-game__canvas"
          aria-label="Minchu Snake game board"
        />

        {status !== 'playing' && (
          <div className="mini-overlay">
            <div className="mini-overlay__card">
              <h3 className="mini-overlay__title">
                {status === 'ready' && 'MINCHU SNAKE'}
                {status === 'gameover' && 'GAME OVER'}
                {status === 'won' && 'MAX LENGTH CLEAR!'}
              </h3>
              <p className="mini-overlay__desc">
                {status === 'ready' &&
                  `Eat Minchu treats to grow up to ${MAX_LENGTH} (≥${MIN_TAIL_CLEARANCE}-cell tail clearance)! Sweep ×2 waves fast for Double-Feast combos & grab 🌿 Catnip or 🧶 Ghost Yarn.`}
                {status === 'gameover' &&
                  `Final Score: ${score} · Length: ${length}/${MAX_LENGTH} · Best: ${Math.max(progress.bestScore, score)}`}
                {status === 'won' &&
                  `You cleared all ${MAX_LENGTH} segments with room to spare! Score: ${score}`}
              </p>

              <div className="snake-mode-pills" role="radiogroup" aria-label="Snake wall mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'classic'}
                  className={`snake-mode-pill ${mode === 'classic' ? 'snake-mode-pill--active' : ''}`}
                  onClick={() => setMode('classic')}
                >
                  CLASSIC WALLS
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'wrap'}
                  className={`snake-mode-pill ${mode === 'wrap' ? 'snake-mode-pill--active' : ''}`}
                  onClick={() => setMode('wrap')}
                >
                  WRAP EDGES
                </button>
              </div>

              <button
                type="button"
                className="pixel-btn pixel-btn--accent"
                onClick={resetAndStart}
              >
                {status === 'ready' ? 'Start Game ▶' : 'Play Again ↻'}
              </button>
            </div>
          </div>
        )}
      </div>

      {controlsHost ? createPortal(externalControls, controlsHost) : externalControls}
    </div>
  );
}
