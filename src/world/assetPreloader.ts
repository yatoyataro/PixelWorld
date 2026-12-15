import type { ZoneDefinition } from '../data/zones';
import {
  seedMinchuSheetImage,
  seedPlayerAtlas,
  seedPlayerSheetImage,
  type PlayerAtlas,
} from './playerAtlas';

export type PreloadPhase = 'engine' | 'sprites' | 'characters' | 'gpu' | 'ready';

export interface PreloadSnapshot {
  phase: PreloadPhase;
  loadedCount: number;
  totalCount: number;
  /** Smooth byte-weighted 0..1 progress (avoids stalling at 93% during large character sheets). */
  weightedProgress: number;
  currentLabel: string;
  failedUrls: string[];
  engineReady: boolean;
  allDone: boolean;
}

export interface PreloadHandle {
  subscribe: (listener: (snap: PreloadSnapshot) => void) => () => void;
  getSnapshot: () => PreloadSnapshot;
  /** Resolves once the Three.js engine module is imported (Skip safety gate). */
  engineReady: Promise<typeof import('./PixelWorldEngine')>;
  /** Resolves once all critical room assets have settled (loaded or degraded). */
  assetsReady: Promise<PreloadSnapshot>;
  /** Marks final WebGL shader compile + texture upload done (pushes progress to 1.0). */
  markGpuWarmed: () => void;
  dispose: () => void;
}

interface AssetTask {
  url: string;
  kind: 'json' | 'image';
  priority: 'high' | 'stream';
  weight: number;
  estimatedBytes: number;
  label: string;
}

const PLAYER_ATLAS_URL = './assets/sprites/characters/player-atlas.json';
const PLAYER_SHEET_URL = './assets/sprites/characters/player-sheet.png';
const MINCHU_SHEET_URL = './assets/sprites/minchu/minchu-sheet.png';

const SMALL_TIMEOUT_MS = 8000;
const STREAM_STALL_TIMEOUT_MS = 20000;

function collectZoneAssets(zone: ZoneDefinition): AssetTask[] {
  const highUrls = new Set<string>([
    './assets/sprites/room/wall-plaster.png',
    './assets/sprites/room/floor-tiles.png',
    './assets/sprites/room/poinsettia-curtains-open.png',
    './assets/sprites/ui/interact-badge.png',
    './assets/sprites/ui/shadow-ellipse.png',
  ]);
  for (const prop of zone.props) {
    highUrls.add(prop.textureUrl);
  }

  const tasks: AssetTask[] = [
    {
      url: PLAYER_ATLAS_URL,
      kind: 'json',
      priority: 'high',
      weight: 0.015,
      estimatedBytes: 16_087,
      label: 'character atlas',
    },
  ];

  const smallCount = Math.max(1, highUrls.size);
  const perSmallWeight = 0.135 / smallCount;
  for (const url of highUrls) {
    const file = url.split('/').pop()?.replace(/\.png$/i, '') ?? 'sprite';
    tasks.push({
      url,
      kind: 'image',
      priority: 'high',
      weight: perSmallWeight,
      estimatedBytes: 600,
      label: file,
    });
  }

  tasks.push(
    {
      url: PLAYER_SHEET_URL,
      kind: 'image',
      priority: 'stream',
      weight: 0.35,
      estimatedBytes: 1_822_811,
      label: 'Yato sprites',
    },
    {
      url: MINCHU_SHEET_URL,
      kind: 'image',
      priority: 'stream',
      weight: 0.35,
      estimatedBytes: 1_888_864,
      label: 'Minchu sprites',
    }
  );

  return tasks;
}

async function decodeImageFromUrl(url: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Timeout loading ${url}`));
    }, timeoutMs);

    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img), () => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Image error loading ${url}`));
    };
    img.src = url;
  });
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Streams a heavy PNG via ReadableStream so slow connections get live byte-level
 * progress instead of stalling at 93%, then decodes into an HTMLImageElement.
 */
async function streamImageWithProgress(
  url: string,
  estimatedBytes: number,
  onFraction: (fraction: number) => void
): Promise<HTMLImageElement> {
  const controller = new AbortController();
  let stallTimer = window.setTimeout(() => controller.abort(), STREAM_STALL_TIMEOUT_MS);
  const bumpStall = () => {
    window.clearTimeout(stallTimer);
    stallTimer = window.setTimeout(() => controller.abort(), STREAM_STALL_TIMEOUT_MS);
  };

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

    const headerLen = Number(res.headers.get('content-length') || 0);
    const totalBytes = headerLen > 0 ? headerLen : estimatedBytes;
    const reader = res.body?.getReader();

    let blob: Blob;
    if (reader) {
      const chunks: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          bumpStall();
          onFraction(Math.min(0.95, received / Math.max(1, totalBytes)));
        }
      }
      const mime = res.headers.get('content-type') || 'image/png';
      blob = new Blob(chunks as BlobPart[], { type: mime });
    } else {
      blob = await res.blob();
      onFraction(0.92);
    }

    window.clearTimeout(stallTimer);
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await decodeImageFromUrl(objUrl, SMALL_TIMEOUT_MS);
      onFraction(1);
      return img;
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch (err) {
    window.clearTimeout(stallTimer);
    throw err;
  }
}

/**
 * Preloads the Three.js engine module and all critical room assets in parallel
 * WITHOUT statically importing Three.js into the initial React chunk.
 */
export function startZonePreload(zone: ZoneDefinition): PreloadHandle {
  const tasks = collectZoneAssets(zone);
  const totalCount = tasks.length;

  let disposed = false;
  let engineProgress = 0; // weight 0.10
  let gpuProgress = 0; // weight 0.05
  let engineLoaded = false;
  let assetsSettled = false;
  let loadedCount = 0;
  let currentLabel = '3D room engine';
  const failedUrls: string[] = [];
  const taskFraction = new Map<string, number>();

  // Buffer decoded images until pixelTexture module finishes dynamic import
  const decodedBuffer = new Map<string, HTMLImageElement>();
  let pixelTextureMod: typeof import('./pixelTexture') | null = null;

  const listeners = new Set<(snap: PreloadSnapshot) => void>();

  const computeSnapshot = (): PreloadSnapshot => {
    let assetWeight = 0;
    for (const task of tasks) {
      assetWeight += (taskFraction.get(task.url) ?? 0) * task.weight;
    }
    const raw = engineProgress * 0.1 + assetWeight + gpuProgress * 0.05;
    const allDone = engineLoaded && assetsSettled && gpuProgress >= 1;
    const weightedProgress = allDone ? 1 : Math.min(0.99, Math.max(0, raw));

    let phase: PreloadPhase = 'engine';
    if (allDone) phase = 'ready';
    else if (engineLoaded && assetsSettled) phase = 'gpu';
    else if (engineLoaded && loadedCount >= totalCount - 2) phase = 'characters';
    else if (engineLoaded) phase = 'sprites';

    return {
      phase,
      loadedCount,
      totalCount,
      weightedProgress,
      currentLabel,
      failedUrls: [...failedUrls],
      engineReady: engineLoaded,
      allDone,
    };
  };

  let lastEmitAt = 0;
  const emit = (force = false) => {
    if (disposed) return;
    const now = performance.now();
    if (!force && now - lastEmitAt < 40) return;
    lastEmitAt = now;
    const snap = computeSnapshot();
    for (const fn of listeners) fn(snap);
  };

  const primeOrBuffer = (url: string, img: HTMLImageElement) => {
    if (url === PLAYER_SHEET_URL) {
      seedPlayerSheetImage(img);
    } else if (url === MINCHU_SHEET_URL) {
      seedMinchuSheetImage(img);
    }
    if (pixelTextureMod) {
      pixelTextureMod.primePixelTexture(url, img);
    } else {
      decodedBuffer.set(url, img);
    }
  };

  const markFailed = (url: string) => {
    failedUrls.push(url);
    if (pixelTextureMod) {
      pixelTextureMod.primePixelTexture(url, pixelTextureMod.createMissingTextureCanvas());
    }
  };

  // 1. Dynamically import Three.js engine + pixelTexture cache in parallel with image fetches
  const engineReady = Promise.all([
    import('./PixelWorldEngine'),
    import('./pixelTexture'),
  ]).then(([engineMod, texMod]) => {
    pixelTextureMod = texMod;
    // Register every still-downloading image as in-flight so Three.js never fires a duplicate request.
    for (const task of tasks) {
      if (task.kind === 'image') {
        texMod.markPixelTextureInflight(task.url);
      }
    }
    for (const [url, img] of decodedBuffer.entries()) {
      texMod.primePixelTexture(url, img);
    }
    decodedBuffer.clear();
    for (const badUrl of failedUrls) {
      if (badUrl !== PLAYER_ATLAS_URL) {
        texMod.primePixelTexture(badUrl, texMod.createMissingTextureCanvas());
      }
    }
    engineProgress = 1;
    engineLoaded = true;
    emit(true);
    return engineMod;
  });

  // 2. Run all critical asset tasks concurrently (small sprites + streaming sheets)
  const runTask = async (task: AssetTask): Promise<void> => {
    try {
      if (task.kind === 'json') {
        let atlas: PlayerAtlas;
        try {
          atlas = await fetchJsonWithTimeout<PlayerAtlas>(task.url, SMALL_TIMEOUT_MS);
        } catch {
          await new Promise((r) => window.setTimeout(r, 350));
          atlas = await fetchJsonWithTimeout<PlayerAtlas>(task.url, SMALL_TIMEOUT_MS);
        }
        seedPlayerAtlas(atlas);
        taskFraction.set(task.url, 1);
      } else if (task.priority === 'stream') {
        let img: HTMLImageElement;
        try {
          img = await streamImageWithProgress(task.url, task.estimatedBytes, (f) => {
            taskFraction.set(task.url, f);
            if (loadedCount >= totalCount - 2) currentLabel = task.label;
            emit(false);
          });
        } catch {
          // Fallback to direct Image decode once on stream failure
          img = await decodeImageFromUrl(task.url, STREAM_STALL_TIMEOUT_MS);
        }
        primeOrBuffer(task.url, img);
        taskFraction.set(task.url, 1);
      } else {
        let img: HTMLImageElement;
        try {
          img = await decodeImageFromUrl(task.url, SMALL_TIMEOUT_MS);
        } catch {
          await new Promise((r) => window.setTimeout(r, 350));
          img = await decodeImageFromUrl(task.url, SMALL_TIMEOUT_MS);
        }
        primeOrBuffer(task.url, img);
        taskFraction.set(task.url, 1);
      }
    } catch (err) {
      console.warn(`[assetPreloader] Failed to preload "${task.url}", degrading cleanly:`, err);
      taskFraction.set(task.url, 1);
      markFailed(task.url);
    } finally {
      loadedCount += 1;
      currentLabel = task.label;
      emit(true);
    }
  };

  const assetsReady = Promise.all(tasks.map(runTask)).then(() => {
    assetsSettled = true;
    currentLabel = 'preparing room';
    emit(true);
    return computeSnapshot();
  });

  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(computeSnapshot());
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: computeSnapshot,
    engineReady,
    assetsReady,
    markGpuWarmed() {
      if (gpuProgress >= 1) return;
      gpuProgress = 1;
      currentLabel = 'ready';
      emit(true);
    },
    dispose() {
      disposed = true;
      listeners.clear();
    },
  };
}
