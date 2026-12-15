export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  footX: number;
  footY: number;
  footOffsetX: number;
  footOffsetY: number;
  bodyH: number;
}

export interface PlayerAtlas {
  image: string;
  width: number;
  height: number;
  colorType: number;
  refHeight: number;
  rowCount: number;
  rows: AtlasFrame[][];
}

export type PortraitMood =
  | 'neutral'
  | 'smile'
  | 'question'
  | 'alert'
  | 'annoyed'
  | 'sweat'
  | 'thinking'
  | 'sparkle'
  | 'wave'
  | 'sleepy';

/**
 * Dialogue-only portrait coordinates (0-indexed rows 6 & 7 of player-sheet.png).
 * Rows 6 & 7 are NEVER rendered as in-world floor sprites.
 */
export const PORTRAIT_MOOD_SPEC: Record<PortraitMood, { row: number; col: number }> = {
  neutral: { row: 7, col: 0 },
  smile: { row: 7, col: 1 },
  question: { row: 7, col: 2 },
  alert: { row: 7, col: 3 },
  annoyed: { row: 7, col: 4 },
  sweat: { row: 7, col: 5 },
  thinking: { row: 7, col: 6 },
  sparkle: { row: 7, col: 7 },
  wave: { row: 7, col: 8 },
  sleepy: { row: 6, col: 8 },
};

const ATLAS_URL = './assets/sprites/characters/player-atlas.json';
const SHEET_URL = './assets/sprites/characters/player-sheet.png';
const MINCHU_SHEET_URL = './assets/sprites/minchu/minchu-sheet.png';

let atlasPromise: Promise<PlayerAtlas> | null = null;
let cachedAtlas: PlayerAtlas | null = null;
let sheetImagePromise: Promise<HTMLImageElement> | null = null;
let minchuSheetImagePromise: Promise<HTMLImageElement> | null = null;

/** Seeds the atlas cache directly from AssetPreloader to avoid a second fetch. */
export function seedPlayerAtlas(atlas: PlayerAtlas): void {
  cachedAtlas = atlas;
  atlasPromise = Promise.resolve(atlas);
}

/** Seeds the decoded player-sheet Image directly from AssetPreloader. */
export function seedPlayerSheetImage(img: HTMLImageElement): void {
  sheetImagePromise = Promise.resolve(img);
}

/** Seeds the decoded minchu-sheet Image directly from AssetPreloader for MinchuPortrait. */
export function seedMinchuSheetImage(img: HTMLImageElement): void {
  minchuSheetImagePromise = Promise.resolve(img);
}

export function loadMinchuSheetImage(): Promise<HTMLImageElement> {
  if (!minchuSheetImagePromise) {
    minchuSheetImagePromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => {
        minchuSheetImagePromise = null;
        reject(err);
      };
      img.src = MINCHU_SHEET_URL;
    });
  }
  return minchuSheetImagePromise;
}

export function getCachedPlayerAtlas(): PlayerAtlas | null {
  return cachedAtlas;
}

export function loadPlayerAtlas(): Promise<PlayerAtlas> {
  if (!atlasPromise) {
    atlasPromise = fetch(ATLAS_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load ${ATLAS_URL}: HTTP ${res.status}`);
        return res.json() as Promise<PlayerAtlas>;
      })
      .then((atlas) => {
        cachedAtlas = atlas;
        return atlas;
      })
      .catch((err) => {
        // Don't cache rejections — a later call may retry (e.g. transient 404 during deploy).
        atlasPromise = null;
        throw err;
      });
  }
  return atlasPromise;
}

export function loadPlayerSheetImage(): Promise<HTMLImageElement> {
  if (!sheetImagePromise) {
    sheetImagePromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => {
        // Don't cache rejections — a later call may retry.
        sheetImagePromise = null;
        reject(err);
      };
      img.src = SHEET_URL;
    });
  }
  return sheetImagePromise;
}
