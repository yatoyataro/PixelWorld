import * as THREE from 'three';

const textureCache = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();

/**
 * Loads a texture with strict crisp pixel-art enforcement:
 * NearestFilter on min/mag, zero mipmaps, sRGB color space.
 */
export function loadPixelTexture(
  url: string,
  options?: { repeatX?: number; repeatY?: number; clone?: boolean }
): THREE.Texture {
  const existing = textureCache.get(url);
  if (existing && !options?.clone && !options?.repeatX && !options?.repeatY) {
    return existing;
  }

  const tex = existing && options?.clone ? existing.clone() : loader.load(url);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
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

  if (!existing) {
    textureCache.set(url, tex);
  }
  return tex;
}

export interface SpriteAnimClip {
  row: number;
  frames: number;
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
    initialClip: string
  ) {
    this.texture = loadPixelTexture(url, { clone: true });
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

  play(clipName: string, reset = false) {
    if (this.currentClip === clipName && !reset) return;
    if (!this.clips[clipName]) return;
    this.currentClip = clipName;
    this.frameIndex = 0;
    this.elapsedMs = 0;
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
    if (this.flipX) {
      this.texture.repeat.set(-1 / this.cols, 1 / this.rows);
      this.texture.offset.set((this.frameIndex + 1) / this.cols, v);
    } else {
      this.texture.repeat.set(1 / this.cols, 1 / this.rows);
      this.texture.offset.set(this.frameIndex / this.cols, v);
    }
  }
}
