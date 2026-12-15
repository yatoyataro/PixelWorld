import * as THREE from 'three';

const baseTextureCache = new Map<string, THREE.Texture>();
const clonesByUrl = new Map<string, Set<THREE.Texture>>();
const readyUrls = new Set<string>();
const inflightUrls = new Set<string>();
const readyListeners = new Map<string, Set<() => void>>();

/**
 * Marks a URL as already being fetched externally (e.g. AssetPreloader stream)
 * so loadPixelTexture() waits for primePixelTexture() instead of firing a duplicate fetch.
 */
export function markPixelTextureInflight(url: string): void {
  if (!readyUrls.has(url)) {
    inflightUrls.add(url);
  }
}

/**
 * Classic dev-art convention: a loud magenta/black checker so missing assets
 * are instantly visible instead of failing silently.
 */
export function createMissingTextureCanvas(size = 8): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const even = ((x >> 1) + (y >> 1)) % 2 === 0;
        ctx.fillStyle = even ? '#ff00d2' : '#1e1024';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  return canvas;
}

function notifyReady(url: string) {
  readyUrls.add(url);
  const listeners = readyListeners.get(url);
  if (!listeners) return;
  readyListeners.delete(url);
  for (const cb of listeners) {
    try {
      cb();
    } catch {
      // keep notifying other listeners
    }
  }
}

export function isPixelTextureReady(url: string): boolean {
  return readyUrls.has(url);
}

/**
 * Invokes `cb` immediately if `url` is already decoded/primed, or once when it finishes.
 * Returns an unsubscribe function.
 */
export function onPixelTextureReady(url: string, cb: () => void): () => void {
  if (readyUrls.has(url)) {
    cb();
    return () => {};
  }
  let set = readyListeners.get(url);
  if (!set) {
    set = new Set();
    readyListeners.set(url, set);
  }
  set.add(cb);
  return () => {
    set?.delete(cb);
    if (set && set.size === 0) readyListeners.delete(url);
  };
}

function applyImageToBase(url: string, img: HTMLImageElement | HTMLCanvasElement): THREE.Texture {
  let base = baseTextureCache.get(url);
  if (!base) {
    base = new THREE.Texture(img);
    base.magFilter = THREE.NearestFilter;
    base.minFilter = THREE.NearestFilter;
    base.generateMipmaps = false;
    base.colorSpace = THREE.SRGBColorSpace;
    base.wrapS = THREE.ClampToEdgeWrapping;
    base.wrapT = THREE.ClampToEdgeWrapping;
    base.needsUpdate = true;
    baseTextureCache.set(url, base);
  } else {
    base.image = img;
    base.source.needsUpdate = true;
    base.needsUpdate = true;
    const clones = clonesByUrl.get(url);
    if (clones) {
      for (const c of clones) {
        c.image = img;
        c.needsUpdate = true;
      }
    }
  }
  inflightUrls.delete(url);
  notifyReady(url);
  return base;
}

/**
 * Seeds the shared texture cache with an already-decoded image from AssetPreloader
 * so Three.js never issues a duplicate network request or decode.
 */
export function primePixelTexture(
  url: string,
  img: HTMLImageElement | HTMLCanvasElement
): THREE.Texture {
  return applyImageToBase(url, img);
}

/**
 * Disposes a texture's GPU upload unless it is one of the module-cache
 * originals. Clones and per-call repeat/smooth variants are owned by their
 * creator and released on teardown.
 */
export function disposeUnmanagedTexture(tex: THREE.Texture | null | undefined): void {
  if (!tex) return;
  for (const cached of baseTextureCache.values()) {
    if (cached === tex) return;
  }
  for (const [url, set] of clonesByUrl.entries()) {
    if (set.delete(tex) && set.size === 0) {
      clonesByUrl.delete(url);
    }
  }
  tex.dispose();
}

function ensureBaseTexture(url: string): THREE.Texture {
  let base = baseTextureCache.get(url);
  if (!base) {
    // Leave image undefined until real image decodes so WebGL2 never allocates
    // an immutable 1x1 texStorage2D surface; callers hide meshes via
    // isPixelTextureReady/onPixelTextureReady until ready.
    base = new THREE.Texture();
    base.magFilter = THREE.NearestFilter;
    base.minFilter = THREE.NearestFilter;
    base.generateMipmaps = false;
    base.colorSpace = THREE.SRGBColorSpace;
    base.wrapS = THREE.ClampToEdgeWrapping;
    base.wrapT = THREE.ClampToEdgeWrapping;
    baseTextureCache.set(url, base);
  }

  if (!readyUrls.has(url) && !inflightUrls.has(url)) {
    inflightUrls.add(url);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Preloader may have primed this URL while this Image was in flight.
      if (!readyUrls.has(url)) {
        applyImageToBase(url, img);
      } else {
        inflightUrls.delete(url);
      }
    };
    img.onerror = (err) => {
      inflightUrls.delete(url);
      if (readyUrls.has(url)) return;
      console.error(
        `[pixelTexture] Failed to load texture "${url}" — showing missing-texture fallback.`,
        err
      );
      applyImageToBase(url, createMissingTextureCanvas());
    };
    img.src = url;
  }

  return base;
}

/**
 * Loads a texture from the unified base cache (zero duplicate fetches across
 * repeated, cloned, or smooth variants). Default is strict crisp pixel-art
 * sampling (NearestFilter, zero mipmaps, sRGB). Pass `smooth: true` for
 * high-resolution anti-aliased art (e.g. Minchu's Cairo atlas).
 */
export function loadPixelTexture(
  url: string,
  options?: { repeatX?: number; repeatY?: number; clone?: boolean; smooth?: boolean }
): THREE.Texture {
  const base = ensureBaseTexture(url);
  const needsVariant = Boolean(
    options?.clone || options?.repeatX || options?.repeatY || options?.smooth
  );
  if (!needsVariant) {
    return base;
  }

  const tex = base.clone();
  if (options?.smooth) {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
  } else {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  if (options?.repeatX || options?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;

  let set = clonesByUrl.get(url);
  if (!set) {
    set = new Set();
    clonesByUrl.set(url, set);
  }
  set.add(tex);
  return tex;
}

export interface SpriteAnimClip {
  row: number;
  frames: number;
  /** First column of the clip within its row (default 0) — lets a clip play
   *  a sub-range, e.g. the wake-stretch tail of the sleep row. */
  start?: number;
  durations: number[]; // milliseconds per frame (supports variable timing)
  loop: boolean;
}

/**
 * Crisp UV-offset sprite sheet animator supporting multi-row sheets,
 * horizontal flip (facing left/right), and variable frame timings.
 */
export class SpriteSheetAnimator {
  readonly texture: THREE.Texture;
  readonly cols: number;
  readonly rows: number;
  private clips: Record<string, SpriteAnimClip>;
  private currentClip = '';
  private frameIndex = 0;
  private elapsedMs = 0;
  private flipX = false;

  constructor(
    url: string,
    cols: number,
    rows: number,
    clips: Record<string, SpriteAnimClip>,
    initialClip: string,
    opts?: { smooth?: boolean }
  ) {
    this.texture = loadPixelTexture(url, { clone: true, smooth: opts?.smooth });
    this.cols = cols;
    this.rows = rows;
    this.clips = clips;
    this.texture.repeat.set(1 / cols, 1 / rows);
    this.play(initialClip, true);
  }

  setFlipX(flip: boolean) {
    if (this.flipX === flip) return;
    this.flipX = flip;
    this.applyUV();
  }

  play(clipName: string, reset = false, opts?: { preservePhase?: boolean }) {
    if (this.currentClip === clipName && !reset) return;
    if (!this.clips[clipName]) {
      console.warn(
        `[SpriteSheetAnimator] Unknown clip "${clipName}" (available: ${Object.keys(this.clips).join(', ')})`
      );
      return;
    }
    const preserve = opts?.preservePhase === true && !reset;
    this.currentClip = clipName;
    if (preserve) {
      const frames = this.clips[clipName].frames;
      this.frameIndex = Math.min(this.frameIndex, frames - 1);
    } else {
      this.frameIndex = 0;
      this.elapsedMs = 0;
    }
    this.applyUV();
  }

  getClip(): string {
    return this.currentClip;
  }

  update(dtSeconds: number) {
    const clip = this.clips[this.currentClip];
    if (!clip || clip.frames <= 1) return;
    this.elapsedMs += dtSeconds * 1000;
    const frameDur = clip.durations[this.frameIndex] ?? clip.durations[0] ?? 180;
    if (this.elapsedMs >= frameDur) {
      this.elapsedMs -= frameDur;
      if (this.frameIndex + 1 < clip.frames) {
        this.frameIndex += 1;
      } else if (clip.loop) {
        this.frameIndex = 0;
      }
      this.applyUV();
    }
  }

  private applyUV() {
    const clip = this.clips[this.currentClip];
    if (!clip) return;
    // PNG row 0 is at the TOP, Three.js UV v=1 is at the TOP
    const v = 1 - (clip.row + 1) / this.rows;
    const col = (clip.start ?? 0) + this.frameIndex;
    if (this.flipX) {
      this.texture.repeat.set(-1 / this.cols, 1 / this.rows);
      this.texture.offset.set((col + 1) / this.cols, v);
    } else {
      this.texture.repeat.set(1 / this.cols, 1 / this.rows);
      this.texture.offset.set(col / this.cols, v);
    }
  }

  dispose() {
    disposeUnmanagedTexture(this.texture);
  }
}
