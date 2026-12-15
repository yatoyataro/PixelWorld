import * as THREE from 'three';
import {
  loadPixelTexture,
  disposeUnmanagedTexture,
  createMissingTextureCanvas,
  isPixelTextureReady,
  onPixelTextureReady,
} from '../pixelTexture';
import {
  getCachedPlayerAtlas,
  loadPlayerAtlas,
  type AtlasFrame,
  type PlayerAtlas,
} from '../playerAtlas';

const PLAYER_SHEET_URL = './assets/sprites/characters/player-sheet.png';

export interface PlayerMoveTarget {
  x: number;
  z: number;
  onArrive?: () => void;
}

interface AtlasClip {
  frames: Array<{ row: number; col: number; duration: number }>;
  loop: boolean;
}

type FacingDir = 'down' | 'up' | 'side';

// Standing height at mid-room reference depth (proportioned to desk 2.04, cabinet 2.42, bookshelf 2.58)
const STANDING_WORLD_HEIGHT = 2.58;
// Desired subtle apparent screen-height growth from back-most Z-lane to front-most Z-lane (+13%)
const TARGET_DEPTH_APPARENT_RATIO = 1.13;

/**
 * In-world playable character clips restricted strictly to full-body rows (0-indexed rows 0..5).
 * Rows 6 & 7 (bust / sleeping portraits) are reserved exclusively for DialogueBox portraits.
 */
const CLIPS: Record<string, AtlasClip> = {
  idle_down: {
    loop: true,
    frames: [
      { row: 0, col: 0, duration: 360 },
      { row: 0, col: 1, duration: 280 },
      { row: 0, col: 2, duration: 280 },
      { row: 0, col: 3, duration: 150 },
      { row: 0, col: 4, duration: 280 },
      { row: 0, col: 5, duration: 300 },
      { row: 0, col: 6, duration: 280 },
      { row: 0, col: 7, duration: 260 },
      { row: 0, col: 8, duration: 320 },
    ],
  },
  idle_fidget: {
    loop: false,
    frames: [
      { row: 1, col: 8, duration: 340 },
      { row: 1, col: 9, duration: 480 },
      { row: 1, col: 8, duration: 280 },
    ],
  },
  idle_side: {
    loop: true,
    frames: [
      { row: 2, col: 8, duration: 680 },
      { row: 3, col: 5, duration: 540 },
      { row: 3, col: 6, duration: 420 },
      { row: 2, col: 8, duration: 640 },
    ],
  },
  idle_up: {
    loop: true,
    frames: [
      { row: 4, col: 0, duration: 520 },
      { row: 4, col: 1, duration: 460 },
      { row: 4, col: 0, duration: 520 },
    ],
  },
  walk_down: {
    loop: true,
    frames: [0, 1, 2, 3, 4, 5, 6, 7].map((col) => ({ row: 1, col, duration: 92 })),
  },
  walk_side: {
    loop: true,
    frames: [0, 1, 2, 3, 4, 5, 6, 7].map((col) => ({ row: 2, col, duration: 88 })),
  },
  walk_up: {
    loop: true,
    frames: [0, 1, 2, 3, 4, 5, 6, 7].map((col) => ({ row: 4, col, duration: 92 })),
  },
  run_side: {
    loop: true,
    frames: [0, 1, 2, 3, 4].map((col) => ({ row: 5, col, duration: 72 })),
  },
  hop: {
    loop: false,
    frames: [
      { row: 5, col: 5, duration: 90 },
      { row: 5, col: 6, duration: 240 },
      { row: 5, col: 7, duration: 130 },
    ],
  },
  kneel: {
    // Verified whole-body crouching/kneeling pose (Row 5 cols 5 & 8) for petting Minchu up close.
    loop: false,
    frames: [
      { row: 5, col: 5, duration: 90 },
      { row: 5, col: 8, duration: 420 },
      { row: 5, col: 5, duration: 90 },
    ],
  },
  interact_side: {
    loop: false,
    frames: [
      { row: 2, col: 8, duration: 75 },
      { row: 2, col: 9, duration: 260 },
      { row: 3, col: 9, duration: 150 },
    ],
  },
  interact_up: {
    loop: false,
    frames: [
      { row: 4, col: 0, duration: 70 },
      { row: 4, col: 8, duration: 280 },
      { row: 4, col: 0, duration: 90 },
    ],
  },
};

export class PlayerController {
  readonly group: THREE.Group;
  readonly mesh: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly texture: THREE.Texture;

  private atlas: PlayerAtlas | null = null;

  x: number;
  z: number;
  laneIndex: number;
  facingLeft = false;
  facingDir: FacingDir = 'down';
  isMoving = false;
  isSprinting = false;
  currentSpeed = 0;

  private readonly minX: number;
  private readonly maxX: number;
  private readonly depthLanes: number[];
  private readonly zMin: number;
  private readonly zMax: number;
  private readonly zRef: number;
  private readonly cameraZ: number;

  private readonly walkSpeed = 4.15;
  private readonly runSpeed = 6.35;
  private readonly zLerpSpeed = 9.5;

  private keys = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private laneChangeCooldown = 0;
  private actionTimer = 0;
  private idleSeconds = 0;
  private nextFidgetAt = 9.5;
  private moveTarget: PlayerMoveTarget | null = null;

  private currentClip = 'idle_down';
  private clipFrameIdx = 0;
  private clipElapsedMs = 0;

  constructor(
    spawnX: number,
    spawnLaneIndex: number,
    bounds: { minX: number; maxX: number; depthLanes: number[] },
    cameraZ: number
  ) {
    this.minX = bounds.minX;
    this.maxX = bounds.maxX;
    this.depthLanes = bounds.depthLanes;
    this.zMin = Math.min(...bounds.depthLanes);
    this.zMax = Math.max(...bounds.depthLanes);
    this.zRef = bounds.depthLanes[Math.floor(bounds.depthLanes.length / 2)] ?? 0.55;
    this.cameraZ = cameraZ;

    this.laneIndex = Math.max(0, Math.min(bounds.depthLanes.length - 1, spawnLaneIndex));
    this.x = spawnX;
    this.z = this.depthLanes[this.laneIndex];

    this.texture = loadPixelTexture(PLAYER_SHEET_URL, { clone: true });
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;

    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: this.texture,
      alphaTest: 0.5,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.visible = false;

    const shadowTex = loadPixelTexture('./assets/sprites/ui/shadow-ellipse.png');
    const shadowGeo = new THREE.PlaneGeometry(1.08, 0.36);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, 0.012, 0.01);

    this.group = new THREE.Group();
    this.group.add(this.shadow);
    this.group.add(this.mesh);
    this.group.position.set(this.x, 0, this.z);

    this.sheetReady = isPixelTextureReady(PLAYER_SHEET_URL);
    if (!this.sheetReady) {
      this.unsubSheetReady = onPixelTextureReady(PLAYER_SHEET_URL, () => {
        if (this.disposed) return;
        this.sheetReady = true;
        this.syncMeshVisibility();
      });
    }

    const cachedAtlas = getCachedPlayerAtlas();
    if (cachedAtlas) {
      this.atlas = cachedAtlas;
      this.syncMeshVisibility();
    } else {
      loadPlayerAtlas()
        .then((atlas) => {
          if (this.disposed) return;
          this.atlas = atlas;
          this.syncMeshVisibility();
        })
        .catch((err) => {
          if (this.disposed) return;
          console.error('[PlayerController] Failed to load player-atlas.json — retrying once:', err);
          this.retryTimer = window.setTimeout(() => {
            this.retryTimer = undefined;
            if (this.disposed) return;
            loadPlayerAtlas()
              .then((atlas) => {
                if (this.disposed) return;
                this.atlas = atlas;
                this.syncMeshVisibility();
              })
              .catch((retryErr) => {
                if (this.disposed) return;
                console.error(
                  '[PlayerController] player-atlas.json unavailable — showing missing-texture fallback.',
                  retryErr
                );
                this.showMissingTextureFallback();
              });
          }, 1500);
        });
    }
  }

  private syncMeshVisibility() {
    if (this.atlas && this.sheetReady) {
      this.mesh.visible = true;
      this.applyCurrentFrame();
    }
  }

  triggerHop() {
    if (this.disposed || this.actionTimer > 0) return;
    this.idleSeconds = 0;
    this.facingDir = 'down';
    this.facingLeft = false;
    this.actionTimer = 0.46;
    this.playClip('hop', true);
  }

  playWelcomeHop() {
    if (this.disposed || this.isMoving || this.actionTimer > 0 || !this.mesh.visible) return;
    this.triggerHop();
  }

  /**
   * Last-resort visibility: instead of an invisible player when the atlas is
   * gone, render a magenta checker silhouette (classic missing-texture art).
   */
  private fallbackTexture?: THREE.CanvasTexture;
  private disposed = false;
  private retryTimer?: number;
  private sheetReady = false;
  private unsubSheetReady?: () => void;

  private showMissingTextureFallback() {
    const tex = new THREE.CanvasTexture(createMissingTextureCanvas());
    this.fallbackTexture = tex;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    (this.mesh.material as THREE.MeshStandardMaterial).map = tex;
    this.mesh.scale.set(0.9, STANDING_WORLD_HEIGHT * 0.78, 1);
    this.mesh.position.set(0, STANDING_WORLD_HEIGHT * 0.39, 0);
    this.mesh.visible = true;
  }

  /**
   * Compensates raw PerspectiveCamera foreshortening (1 / (cameraZ - z)) so
   * apparent screen height changes smoothly by ~13% from back lane to front lane
   * instead of ~28%, while keeping feet locked strictly at y = 0.
   */
  private computeDepthCompensationScale(z: number): number {
    const span = Math.max(0.001, this.zMax - this.zMin);
    const rawScaleAt = (zv: number) => {
      const t = Math.max(0, Math.min(1, (zv - this.zMin) / span));
      const desiredApparent = 1 + (TARGET_DEPTH_APPARENT_RATIO - 1) * t;
      const distRatio = (this.cameraZ - zv) / (this.cameraZ - this.zMin);
      return desiredApparent * distRatio;
    };
    return rawScaleAt(z) / rawScaleAt(this.zRef);
  }

  setKey(code: string, down: boolean) {
    if (down) {
      this.idleSeconds = 0;
      this.keys.add(code);
      if (
        code === 'KeyA' ||
        code === 'KeyD' ||
        code === 'KeyW' ||
        code === 'KeyS' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown'
      ) {
        this.moveTarget = null;
      }
    } else {
      this.keys.delete(code);
    }
  }

  setVirtualStick(x: number, y: number) {
    this.stickX = Math.abs(x) < 0.14 ? 0 : x;
    this.stickY = Math.abs(y) < 0.25 ? 0 : y;
    if (this.stickX !== 0 || this.stickY !== 0) {
      this.idleSeconds = 0;
      this.moveTarget = null;
    }
  }

  clearKeys() {
    this.keys.clear();
    this.stickX = 0;
    this.stickY = 0;
  }

  cancelWalkTarget() {
    this.moveTarget = null;
  }

  walkTo(x: number, z: number, onArrive?: () => void) {
    this.idleSeconds = 0;
    const clampedX = Math.max(this.minX, Math.min(this.maxX, x));
    let bestLane = this.laneIndex;
    let bestDist = Infinity;
    for (let i = 0; i < this.depthLanes.length; i++) {
      const d = Math.abs(this.depthLanes[i] - z);
      if (d < bestDist) {
        bestDist = d;
        bestLane = i;
      }
    }
    this.laneIndex = bestLane;
    this.moveTarget = {
      x: clampedX,
      z: this.depthLanes[bestLane],
      onArrive,
    };
  }

  triggerInteract(targetX?: number, targetZ?: number, celebratory = false) {
    this.idleSeconds = 0;
    if (celebratory) {
      if (typeof targetX === 'number' && Math.abs(targetX - this.x) > 0.15) {
        this.facingLeft = targetX < this.x;
      }
      this.facingDir = 'side';
      this.actionTimer = 0.6;
      this.playClip('kneel', true);
      return;
    }

    const lookingBack = typeof targetZ === 'number' && targetZ < this.z - 0.35;
    if (lookingBack) {
      this.facingDir = 'up';
      this.facingLeft = false;
      this.actionTimer = 0.45;
      this.playClip('interact_up', true);
    } else {
      if (typeof targetX === 'number' && Math.abs(targetX - this.x) > 0.15) {
        this.facingLeft = targetX < this.x;
      }
      this.facingDir = 'side';
      this.actionTimer = 0.49;
      this.playClip('interact_side', true);
    }
  }

  private playClip(name: string, reset = false) {
    if (this.currentClip === name && !reset) return;
    if (!CLIPS[name]) return;
    this.currentClip = name;
    this.clipFrameIdx = 0;
    this.clipElapsedMs = 0;
    this.applyCurrentFrame();
  }

  private advanceClip(dt: number): boolean {
    const clip = CLIPS[this.currentClip];
    if (!clip || clip.frames.length <= 1) return false;
    this.clipElapsedMs += dt * 1000;
    const dur = clip.frames[this.clipFrameIdx]?.duration ?? 140;
    if (this.clipElapsedMs >= dur) {
      this.clipElapsedMs -= dur;
      if (this.clipFrameIdx + 1 < clip.frames.length) {
        this.clipFrameIdx += 1;
        this.applyCurrentFrame();
      } else if (clip.loop) {
        this.clipFrameIdx = 0;
        this.applyCurrentFrame();
      } else {
        return true;
      }
    }
    return false;
  }

  private applyCurrentFrame() {
    if (!this.atlas) return;
    const clip = CLIPS[this.currentClip];
    if (!clip) return;
    const spec = clip.frames[this.clipFrameIdx] ?? clip.frames[0];
    // Safety guard: never allow rows 6 or 7 to render on the in-world floor
    const safeRow = Math.min(5, Math.max(0, spec.row));
    const rowArr = this.atlas.rows[safeRow];
    if (!rowArr || rowArr.length === 0) return;
    const frame: AtlasFrame = rowArr[Math.min(spec.col, rowArr.length - 1)];

    const insetX = 0.25 / this.atlas.width;
    const insetY = 0.25 / this.atlas.height;
    const u0 = frame.x / this.atlas.width + insetX;
    const uW = Math.max(1 / this.atlas.width, frame.w / this.atlas.width - insetX * 2);
    const vBottom = 1 - (frame.y + frame.h) / this.atlas.height + insetY;
    const vH = Math.max(1 / this.atlas.height, frame.h / this.atlas.height - insetY * 2);

    const shouldFlip =
      this.facingLeft &&
      (this.currentClip === 'walk_side' ||
        this.currentClip === 'run_side' ||
        this.currentClip === 'idle_side' ||
        this.currentClip === 'interact_side' ||
        this.currentClip === 'kneel');

    if (shouldFlip) {
      this.texture.repeat.set(-uW, vH);
      this.texture.offset.set(u0 + uW, vBottom);
    } else {
      this.texture.repeat.set(uW, vH);
      this.texture.offset.set(u0, vBottom);
    }

    const zScale = this.computeDepthCompensationScale(this.z);
    // Normalize Row 0 (idle_down, bodyH=180 vs refHeight=163) so Yato doesn't pop +10.4% taller on stop.
    const refPxHeight =
      safeRow === 0 && frame.bodyH > this.atlas.refHeight ? frame.bodyH : this.atlas.refHeight;
    const worldPerPx = (STANDING_WORLD_HEIGHT / refPxHeight) * zScale;
    const planeW = frame.w * worldPerPx;
    const planeH = frame.h * worldPerPx;
    this.mesh.scale.set(planeW, planeH, 1);

    // Lock bottom-center shoe anchor strictly to floor y = 0 and centered on contact shadow.
    // During run_side (mid-air stride col 3 has trailing-shoe footOffsetX=14), anchor X to frame midpoint
    // so Yato's torso glides smoothly with zero horizontal snap jitter.
    const anchorX = this.currentClip === 'run_side' ? frame.w / 2 : frame.footOffsetX;
    const footDeltaX = (frame.w / 2 - anchorX) * worldPerPx;
    this.mesh.position.x = shouldFlip ? -footDeltaX : footDeltaX;
    this.mesh.position.y = (frame.footOffsetY - frame.h / 2) * worldPerPx;

    const strideFactor = this.isMoving ? 0.94 : 1.0;
    this.shadow.scale.set(zScale * strideFactor, zScale * strideFactor, 1);
  }

  update(dt: number, paused: boolean) {
    if (this.laneChangeCooldown > 0) this.laneChangeCooldown -= dt;

    if (paused) {
      this.keys.clear();
      this.stickX = 0;
      this.stickY = 0;
      this.moveTarget = null;
      this.isMoving = false;
      this.idleSeconds = 0;
      this.playClip('idle_down');
      this.advanceClip(dt);
      this.applyCurrentFrame();
      return;
    }

    if (this.actionTimer > 0) {
      this.actionTimer -= dt;
      this.isMoving = false;
      this.advanceClip(dt);
      this.applyCurrentFrame();
      return;
    }

    let vx = 0;
    let steppingDepth = 0;

    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (left) vx -= 1;
    if (right) vx += 1;
    if (vx === 0 && this.stickX !== 0) vx = this.stickX;

    const wantUp = up || this.stickY < -0.45;
    const wantDown = down || this.stickY > 0.45;

    if (wantUp && this.laneChangeCooldown <= 0 && this.laneIndex > 0) {
      this.laneIndex -= 1;
      this.laneChangeCooldown = 0.22;
    } else if (wantDown && this.laneChangeCooldown <= 0 && this.laneIndex < this.depthLanes.length - 1) {
      this.laneIndex += 1;
      this.laneChangeCooldown = 0.22;
    }

    const sprinting = (shiftHeld || Math.abs(this.stickX) > 0.85) && Math.abs(vx) > 0.1;
    const activeSpeed = sprinting ? this.runSpeed : this.walkSpeed;

    if (this.moveTarget && vx === 0) {
      const dx = this.moveTarget.x - this.x;
      const dz = this.moveTarget.z - this.z;
      if (Math.abs(dx) > 0.08) {
        const step = Math.sign(dx) * Math.min(Math.abs(dx), this.walkSpeed * dt);
        this.x += step;
        vx = Math.sign(dx);
      } else {
        this.x = this.moveTarget.x;
      }

      if (Math.abs(dx) <= 0.08 && Math.abs(dz) <= 0.06) {
        const cb = this.moveTarget.onArrive;
        this.moveTarget = null;
        if (cb) cb();
      }
    } else if (vx !== 0) {
      this.x = Math.max(this.minX, Math.min(this.maxX, this.x + vx * activeSpeed * dt));
    }

    const targetZ = this.depthLanes[this.laneIndex];
    const dz = targetZ - this.z;
    if (Math.abs(dz) > 0.015) {
      this.z += dz * Math.min(1, dt * this.zLerpSpeed);
      steppingDepth = Math.sign(dz);
    } else {
      this.z = targetZ;
    }

    this.isMoving = Math.abs(vx) > 0.01 || steppingDepth !== 0;
    this.isSprinting = sprinting && Math.abs(vx) > 0.01;
    this.currentSpeed = this.isMoving ? (this.isSprinting ? this.runSpeed : this.walkSpeed) : 0;

    if (this.isMoving) {
      this.idleSeconds = 0;
      if (Math.abs(vx) > 0.01) {
        this.facingDir = 'side';
        this.facingLeft = vx < 0;
        this.playClip(sprinting ? 'run_side' : 'walk_side');
      } else {
        this.facingLeft = false;
        this.facingDir = steppingDepth > 0 ? 'down' : 'up';
        this.playClip(steppingDepth > 0 ? 'walk_down' : 'walk_up');
      }
      this.advanceClip(dt);
    } else {
      this.idleSeconds += dt;
      if (this.currentClip === 'idle_fidget') {
        const doneFidget = this.advanceClip(dt);
        if (doneFidget) {
          this.playClip('idle_down', true);
        }
      } else if (this.facingDir === 'down' && this.idleSeconds >= this.nextFidgetAt) {
        this.nextFidgetAt = this.idleSeconds + 11 + Math.random() * 8;
        this.playClip('idle_fidget', true);
      } else {
        const idleClip =
          this.facingDir === 'side'
            ? 'idle_side'
            : this.facingDir === 'up'
              ? 'idle_up'
              : 'idle_down';
        this.playClip(idleClip);
        this.advanceClip(dt);
      }
    }

    this.applyCurrentFrame();
    this.group.position.set(this.x, 0, this.z);
  }

  /**
   * Releases every GPU resource this controller owns: the cloned player-sheet
   * texture, the body mesh, and the contact shadow. Shared cache originals
   * (shadow-ellipse) are intentionally left alive.
   */
  dispose() {
    this.disposed = true;
    this.unsubSheetReady?.();
    this.unsubSheetReady = undefined;
    if (this.retryTimer !== undefined) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = undefined;
    }
    disposeUnmanagedTexture(this.texture);
    // The missing-texture silhouette swaps in its own canvas texture; release it too.
    this.fallbackTexture?.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.shadow.geometry.dispose();
    (this.shadow.material as THREE.Material).dispose();
  }
}
