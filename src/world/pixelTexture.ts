import * as THREE from 'three';

const textureCache = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();

/**
 * Classic dev-art convention: a loud magenta/black checker so missing assets
 * are instantly visible instead of failing silently. Returned as a canvas so
 * callers can attach it to an existing texture (pixelTexture) or wrap it in a
 * CanvasTexture (entity fallbacks).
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

/**
 * Disposes a texture's GPU upload unless it is one of the module-cache
 * originals. Cache entries are intentionally immortal (cheap, shared across
 * engine rebuilds), but clones and per-call repeat-variant textures are owned
 * by their creator and must be released on teardown.
 */
export function disposeUnmanagedTexture(tex: THREE.Texture | null | undefined): void {
  if (!tex) return;
  for (const cached of textureCache.values()) {
    if (cached === tex) return;
  }
  tex.dispose();
}

/**
 * Loads a texture. Default is strict crisp pixel-art enforcement:
 * NearestFilter on min/mag, zero mipmaps, sRGB color space. Pass
 * `smooth: true` for high-resolution anti-aliased art (e.g. the Cairo cat
 * atlas): linear filtering with mipmaps so it stays clean when the GPU
 * minifies it on small/portrait viewports. All other assets keep pixel-crisp
 * sampling.
 */
export function loadPixelTexture(
  url: string,
  options?: { repeatX?: number; repeatY?: number; clone?: boolean; smooth?: boolean }
): THREE.Texture {
  const isDefaultLoad =
    !options?.clone && !options?.repeatX && !options?.repeatY && !options?.smooth;
  const existing = textureCache.get(url);
  if (existing && isDefaultLoad) {
    return existing;
  }

  const onTextureError = (err: unknown) => {
    // Surface 404s/decode failures loudly and paint the failed texture magenta
    // (in place — every material already referencing it lights up too).
    console.error(
      `[pixelTexture] Failed to load texture "${url}" — showing missing-texture fallback.`,
      err
    );
    tex.image = createMissingTextureCanvas();
    tex.needsUpdate = true;
  };
  const tex =
    existing && options?.clone ? existing.clone() : loader.load(url, undefined, undefined, onTextureError);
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

  // Only cache clean default loads so cloned/repeated/smooth variants never poison shared callers.
  if (!existing && isDefaultLoad) {
    textureCache.set(url, tex);
  }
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
    // The cache original carries the sampling settings; the per-instance
    // clone inherits them (filters are copied by texture.clone()).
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
      // Carry the stride over between clips of equal frame layout (e.g. the
      // dedicated left/right walk rows) so turns don't reset the gait.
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

  /**
   * Releases this animator's cloned texture (each instance holds its own GPU
   * upload, cloned from the shared module cache). Call on teardown.
   */
  dispose() {
    disposeUnmanagedTexture(this.texture);
  }
}
