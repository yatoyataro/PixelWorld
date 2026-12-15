import * as THREE from 'three';
import { PPU, type InteractableDef, type ModalType, type ZoneDefinition } from '../data/zones';
import type { PortraitMood } from './playerAtlas';
import { BEDROOM_ZONE } from './zones/bedroomZone';
import { getZoneById } from './zones/zoneRegistry';
import {
  SpriteSheetAnimator,
  loadPixelTexture,
  disposeUnmanagedTexture,
  isPixelTextureReady,
  onPixelTextureReady,
} from './pixelTexture';
import { PlayerController } from './entities/PlayerController';
import { MinchuAI, MINCHU_BADGE_Y, MINCHU_CLICK_HEADROOM_UV_Y } from './entities/MinchuAI';

export interface EngineCallbacks {
  onOpenModal: (modal: ModalType) => void;
  onDialogue: (speaker: string, text: string, isCat?: boolean, mood?: PortraitMood) => void;
  onActiveTargetChange: (target: { id: string; label: string; actionHint: string } | null) => void;
  onPlayerWalkedAway: () => void;
}

interface AnimatedPropEntry {
  mesh: THREE.Mesh;
  backingMesh?: THREE.Mesh;
  animator?: SpriteSheetAnimator;
  baseX: number;
  baseZ: number;
  halfW: number;
  swayAmp?: number;
  swaySpeed?: number;
  interactableId?: string;
  foregroundFade?: boolean;
  currentOpacity: number;
  baseEmissive: THREE.Color;
  glow?: {
    light: THREE.PointLight;
    baseIntensity: number;
    pulseAmp: number;
    pulseSpeed: number;
    phase: number;
  };
}

export interface EngineOptions {
  /** Start camera slightly wider/higher and lights dimmed for the cinematic intro dolly-in. */
  startInIntro?: boolean;
}

export interface IntroPlayOptions {
  reducedMotion?: boolean;
  fast?: boolean;
  onInputUnlock?: () => void;
  onComplete?: () => void;
}

interface IntroState {
  active: boolean;
  elapsed: number;
  duration: number;
  hopped: boolean;
  inputUnlocked: boolean;
  onInputUnlock?: () => void;
  onComplete?: () => void;
}

interface ResponsiveCameraFraming {
  fov: number;
  y: number;
  z: number;
  lookY: number;
  followFactor: number;
  /** How much lookAt.x lags behind camera.position.x (0.72 widescreen diorama -> ~0.97 portrait). */
  lookAtRatio: number;
  minX: number;
  maxX: number;
  lerpSpeed: number;
  halfWAtMid: number;
}
// Once the player has moved this far from where they interacted, the dialogue
// is considered abandoned (App clears the temporary dialogue box).
const WALK_AWAY_DISTANCE = 1.55;

function moodForInteractable(id: string): PortraitMood {
  switch (id) {
    case 'terminal':
    case 'projects':
    case 'bookshelf':
      return 'thinking';
    case 'portrait':
    case 'certifications':
      return 'smile';
    case 'sliding-door':
      return 'question';
    case 'minchu':
      return 'sparkle';
    default:
      return 'neutral';
  }
}

export class PixelWorldEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly zone: ZoneDefinition;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly overheadLight: THREE.DirectionalLight;
  private readonly ambientBaseIntensity: number;
  private readonly overheadBaseIntensity: number;

  private readonly player: PlayerController;
  private readonly minchu: MinchuAI;
  private readonly props: AnimatedPropEntry[] = [];
  private readonly clickableMeshes: THREE.Object3D[] = [];
  private readonly textureReadyUnsubs: Array<() => void> = [];
  private readonly floorPlane: THREE.Mesh;
  private readonly interactBadge: THREE.Mesh;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private paused = false;
  private inputLocked = false;
  private introState: IntroState | null = null;
  private introLightScale = 1;
  private introFovOffset = 0;
  private hoveredInteractableId: string | null = null;
  private activeInteractableId: string | null = null;
  private badgeOwnerId: string | null = null;
  private pendingInteractionTarget: string | null = null;
  private lastInteractedPos: { x: number; z: number } | null = null;
  private pointerDownPos: { x: number; y: number } | null = null;
  private disposed = false;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    zone: ZoneDefinition = BEDROOM_ZONE,
    options?: EngineOptions
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.zone = zone;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.domElement.className = 'pixel-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#13111c');

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const framing = this.computeCameraFraming(aspect);
    this.camera = new THREE.PerspectiveCamera(framing.fov, aspect, 0.1, 80);
    const spawnCamX = this.computeTargetCameraX(zone.spawn.x, zone.walkBounds.depthLanes[zone.spawn.laneIndex] ?? 0.5, framing);
    this.camera.position.set(spawnCamX, framing.y, framing.z);
    this.camera.lookAt(this.computeLookAtX(spawnCamX, framing), framing.lookY, -1.2);

    // Room-level lighting is zone-owned data (falls back to cozy studio defaults).
    const lighting = this.zone.lighting ?? {
      ambient: { color: '#fff4e8', intensity: 2.45 },
      directional: { color: '#ffe9cc', intensity: 0.85, position: [-1.5, 9.5, 6.5] as const },
    };
    this.ambientBaseIntensity = lighting.ambient.intensity;
    this.overheadBaseIntensity = lighting.directional.intensity;
    this.ambientLight = new THREE.AmbientLight(lighting.ambient.color, this.ambientBaseIntensity);
    this.scene.add(this.ambientLight);

    this.overheadLight = new THREE.DirectionalLight(
      lighting.directional.color,
      this.overheadBaseIntensity
    );
    this.overheadLight.position.set(...lighting.directional.position);
    this.scene.add(this.overheadLight);

    // Prop glow lights (castGlowColor) are created in buildSpriteProps.

    this.floorPlane = this.buildRoomArchitecture();
    this.buildSpriteProps();

    // Compact, crisp floating [E] badge (never intercepts clicks meant for props
    // behind it). Depth-tested on purpose: the depth buffer tucks it behind
    // whatever is closer to the camera — so when you stand in front of Minchu
    // it hides behind your character, and when you're behind her it floats in
    // front. renderOrder only sequences the draw; depth decides visibility.
    // Wall-prop badges all sit above the player's 2.58u head, so they stay
    // readable; foreground-fade props drop depthWrite when faded, so the badge
    // shows through them as you step behind to reach the cat.
    const badgeTex = loadPixelTexture('./assets/sprites/ui/interact-badge.png');
    const badgeMat = new THREE.MeshBasicMaterial({
      map: badgeTex,
      alphaTest: 0.5,
      depthTest: true,
    });
    this.interactBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.43), badgeMat);
    this.interactBadge.visible = false;
    this.interactBadge.renderOrder = 999;
    this.scene.add(this.interactBadge);

    this.player = new PlayerController(
      zone.spawn.x,
      zone.spawn.laneIndex,
      zone.walkBounds,
      zone.camera.z
    );
    this.scene.add(this.player.group);

    this.minchu = new MinchuAI(zone.walkBounds);
    this.scene.add(this.minchu.group);
    this.clickableMeshes.push(this.minchu.mesh);

    if (options?.startInIntro) {
      this.startInIntroPose();
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('auxclick', this.handleAuxClick);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePointerCancel);

    this.lastTime = performance.now();
    this.loop(this.lastTime);

    // Dev-only inspection hook for browser repro/debug tooling (Playwright etc.):
    // exposes the live engine so test scripts can place the player, project world
    // coordinates to screen, and trace the pick/walk/trigger chain. Statically
    // stripped from production builds — import.meta.env.DEV is false there.
    const devEnv = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
    if (devEnv?.DEV) {
      (window as unknown as Record<string, unknown>).__pixelDebug = { engine: this };
    }
  }

  /**
   * Computes exact aspect-aware camera framing across every viewport
   * (portrait phone 9:19 -> square/tablet -> 16:9 desktop -> ultrawide):
   * - Preserves the classic widescreen diorama parallax on desktop (aspect >= 1.3).
   * - Transitions smoothly to 1:1 character tracking with frustum-derived wall
   *   clamps on portrait & narrow screens so the player and both room ends
   *   never clip off-screen.
   */
  private computeCameraFraming(aspect: number): ResponsiveCameraFraming {
    const base = this.zone.camera;
    const leftWallX = this.zone.leftWallX;
    const rightWallX = leftWallX + this.zone.width;
    const roomCenterX = (leftWallX + rightWallX) / 2;

    // 1. Vertical FOV & camera distance tuned to keep ceiling & floor edge cleanly framed
    let fov = base.fov;
    let z = base.z;
    let y = base.y;
    let lookY = base.lookY;

    if (aspect < 0.85) {
      // Portrait phone: modest FOV lift (capped at 39° so ceiling & floor never expose dark void)
      // + gentle pullback so ~3 furniture bays remain visible around the player.
      const narrowT = Math.min(1, Math.max(0, (0.85 - aspect) / 0.42));
      fov = base.fov + 5 * narrowT; // 34° -> 39°
      z = base.z + 1.0 * narrowT; // 15.2 -> 16.2
      y = base.y + 0.1 * narrowT;
      lookY = base.lookY - 0.18 * narrowT;
    } else if (aspect < 1.3) {
      // Square / portrait tablet
      const midT = Math.min(1, Math.max(0, (1.3 - aspect) / 0.45));
      fov = base.fov + 2.5 * midT;
      z = base.z + 0.4 * midT;
    } else if (aspect > 1.95) {
      // Very wide landscape phone / ultrawide monitor: tighten FOV slightly to avoid side void
      const wideT = Math.min(1, (aspect - 1.95) / 0.65);
      fov = Math.max(28, base.fov - 5 * wideT);
    }

    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const halfWAtMid = (z - 0.5) * tanHalfV * aspect;
    const halfRoom = this.zone.width / 2;
    const coverage = halfWAtMid / Math.max(1, halfRoom);

    // 2. Blend from widescreen parallax (0.48) -> 1:1 player tracking on narrow screens
    const narrowBlend = Math.min(1, Math.max(0, (0.62 - coverage) / 0.34));
    const followFactor = base.parallaxFactor + (1.0 - base.parallaxFactor) * narrowBlend;
    // On narrow screens, look nearly straight ahead along X so camera doesn't skew away from walls
    const lookAtRatio = 0.72 + (0.98 - 0.72) * narrowBlend;
    const lerpSpeed = 4.5 + 3.0 * narrowBlend;

    // 3. Frustum-derived wall clamps so both walls & outermost props are reachable with zero void
    let minX: number;
    let maxX: number;
    if (halfWAtMid >= halfRoom - 0.25) {
      // Entire room fits horizontally inside the viewport (ultrawide / wide landscape)
      minX = roomCenterX;
      maxX = roomCenterX;
    } else if (coverage >= 0.62) {
      // Desktop widescreen: keep classic diorama limits, expanded if needed to stay wall-safe
      const wallMin = leftWallX + halfWAtMid - 0.2;
      const wallMax = rightWallX - halfWAtMid + 0.2;
      minX = Math.min(base.minX, wallMin);
      maxX = Math.max(base.maxX, wallMax);
    } else {
      // Portrait / narrow viewport: allow camera to pan all the way to both room walls
      const edgeInset = Math.max(1.2, halfWAtMid - 0.2);
      minX = leftWallX + edgeInset;
      maxX = rightWallX - edgeInset;
      if (minX > maxX) {
        minX = roomCenterX;
        maxX = roomCenterX;
      }
    }

    return { fov, y, z, lookY, followFactor, lookAtRatio, minX, maxX, lerpSpeed, halfWAtMid };
  }

  private computeLookAtX(camX: number, framing: ResponsiveCameraFraming): number {
    const roomCenterX = this.zone.leftWallX + this.zone.width / 2;
    return roomCenterX + (camX - roomCenterX) * framing.lookAtRatio;
  }

  private computeTargetCameraX(
    playerX: number,
    playerZ: number,
    framing: ResponsiveCameraFraming
  ): number {
    const roomCenterX = this.zone.leftWallX + this.zone.width / 2;
    const rawTarget = roomCenterX + (playerX - roomCenterX) * framing.followFactor;
    let clamped = Math.max(framing.minX, Math.min(framing.maxX, rawTarget));

    // Hard safety guarantee: keep the player (+ shoulder margin) strictly inside
    // the visible horizontal frustum at their current Z lane on every aspect ratio.
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(framing.fov / 2));
    const halfWAtPlayer = (framing.z - playerZ) * tanHalfV * this.camera.aspect;
    const safeHalf = Math.max(0.35, halfWAtPlayer - 1.05);
    const lookX = this.computeLookAtX(clamped, framing);
    if (playerX < lookX - safeHalf) {
      clamped -= lookX - safeHalf - playerX;
    } else if (playerX > lookX + safeHalf) {
      clamped += playerX - (lookX + safeHalf);
    }
    return Math.max(this.zone.leftWallX + 1.0, Math.min(this.zone.leftWallX + this.zone.width - 1.0, clamped));
  }

  /**
   * Pre-compiles shaders and uploads decoded textures to the GPU while still
   * behind the loading overlay so frame 1 of the reveal has zero stutter.
   */
  warmUpGpu(): void {
    if (this.disposed) return;
    this.renderer.compile(this.scene, this.camera);
    const seen = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!mat) return;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        const map = (m as THREE.MeshStandardMaterial).map;
        if (map && map.image && !seen.has(map)) {
          seen.add(map);
          this.renderer.initTexture(map);
        }
      }
    });
    this.renderer.render(this.scene, this.camera);
  }

  /** Places camera & lights into the wider, cozy dim start pose before reveal. */
  startInIntroPose(): void {
    if (this.disposed) return;
    this.inputLocked = true;
    this.introState = {
      active: false,
      elapsed: 0,
      duration: 0.72,
      hopped: false,
      inputUnlocked: false,
    };
    this.applyIntroPose(0);
  }

  /** Runs the cinematic camera dolly-in, room light warm-up, and welcome hop. */
  playIntro(opts?: IntroPlayOptions): void {
    if (this.disposed) return;
    if (opts?.reducedMotion || opts?.fast) {
      this.introState = {
        active: true,
        elapsed: 0,
        duration: 0,
        hopped: true,
        inputUnlocked: false,
        onInputUnlock: opts.onInputUnlock,
        onComplete: opts.onComplete,
      };
      this.skipIntro();
      return;
    }

    this.inputLocked = true;
    this.introState = {
      active: true,
      elapsed: 0,
      duration: 0.72,
      hopped: false,
      inputUnlocked: false,
      onInputUnlock: opts?.onInputUnlock,
      onComplete: opts?.onComplete,
    };
    this.applyIntroPose(0);
  }

  /** Immediately finishes the intro and unlocks controls. */
  skipIntro(): void {
    if (this.disposed) return;
    const state = this.introState;
    this.introState = null;
    this.inputLocked = false;
    this.applyIntroPose(1);
    if (state && !state.inputUnlocked) {
      state.inputUnlocked = true;
      state.onInputUnlock?.();
    }
    state?.onComplete?.();
  }

  private applyIntroPose(progress: number): void {
    const p = Math.max(0, Math.min(1, progress));
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    const inv = 1 - eased;

    this.ambientLight.intensity = this.ambientBaseIntensity * (0.45 + 0.55 * eased);
    this.overheadLight.intensity = this.overheadBaseIntensity * (0.35 + 0.65 * eased);
    this.introLightScale = 0.25 + 0.75 * eased;

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const framing = this.computeCameraFraming(w / h);

    const nextFovOffset = 5 * inv;
    if (Math.abs(nextFovOffset - this.introFovOffset) > 0.001) {
      this.introFovOffset = nextFovOffset;
      this.camera.fov = framing.fov + this.introFovOffset;
      this.camera.updateProjectionMatrix();
    }

    const targetCamX = this.computeTargetCameraX(this.player.x, this.player.z, framing);
    if (p === 0) {
      this.camera.position.x = targetCamX;
    }
    this.camera.position.y = framing.y + 0.55 * inv;
    this.camera.position.z = framing.z + 2.1 * inv;
    this.camera.lookAt(
      this.computeLookAtX(this.camera.position.x, framing),
      framing.lookY + 0.25 * inv,
      -1.2
    );
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.player.clearKeys();
      this.pendingInteractionTarget = null;
    }
  }

  setVirtualStick(x: number, y: number) {
    if (this.paused || this.inputLocked) return;
    if (Math.abs(x) > 0.14 || Math.abs(y) > 0.25) {
      this.pendingInteractionTarget = null;
    }
    this.player.setVirtualStick(x, y);
  }

  triggerActiveInteract() {
    if (this.paused || this.inputLocked || !this.activeInteractableId) return;
    this.pendingInteractionTarget = null;
    this.triggerById(this.activeInteractableId);
  }

  walkToInteractable(id: string) {
    this.pendingInteractionTarget = id;

    if (id === 'minchu') {
      const approachMinchu = (hopsLeft: number) => {
        const dist = Math.hypot(this.player.x - this.minchu.x, this.player.z - this.minchu.z);
        if (dist <= 2.15) {
          this.pendingInteractionTarget = null;
          this.triggerById('minchu');
          return;
        }
        const approachX = this.minchu.x + (this.player.x < this.minchu.x ? -1.05 : 1.05);
        this.player.walkTo(approachX, this.minchu.z, () => {
          if (this.pendingInteractionTarget !== 'minchu') return;
          const liveDist = Math.hypot(this.player.x - this.minchu.x, this.player.z - this.minchu.z);
          if (liveDist <= 2.35) {
            this.pendingInteractionTarget = null;
            this.triggerById('minchu');
          } else if (hopsLeft > 0) {
            // Minchu moved while the player walked over — chase once instead of petting empty floor.
            approachMinchu(hopsLeft - 1);
          } else {
            this.pendingInteractionTarget = null;
          }
        });
      };
      approachMinchu(1);
      return;
    }

    const def = this.zone.interactables.find((i) => i.id === id);
    if (!def) {
      this.pendingInteractionTarget = null;
      return;
    }

    const dist = Math.hypot(this.player.x - def.standX, this.player.z - def.standZ);
    if (dist <= 1.25) {
      this.pendingInteractionTarget = null;
      this.triggerInteractable(def);
    } else {
      this.player.walkTo(def.standX, def.standZ, () => {
        // Strict click priority: ONLY trigger if this exact clicked target is still pending!
        if (this.pendingInteractionTarget === def.id) {
          this.pendingInteractionTarget = null;
          this.triggerInteractable(def);
        }
      });
    }
  }

  private buildRoomArchitecture(): THREE.Mesh {
    const { width, height, depth, backZ, leftWallX } = this.zone;
    const leftEdge = leftWallX;
    const centerX = leftEdge + width / 2;

    const wallTex = loadPixelTexture('./assets/sprites/room/wall-plaster.png', {
      repeatX: width / 4,
      repeatY: height / 4,
    });
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 })
    );
    backWall.position.set(centerX, height / 2, backZ);
    this.scene.add(backWall);

    const sideWallTex = loadPixelTexture('./assets/sprites/room/wall-plaster.png', {
      repeatX: depth / 4,
      repeatY: height / 4,
      clone: true,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: sideWallTex,
      color: '#e5ddd5',
      roughness: 0.95,
    });
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), sideMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(leftEdge, height / 2, backZ + depth / 2);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), sideMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(leftEdge + width, height / 2, backZ + depth / 2);
    this.scene.add(rightWall);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ color: '#2b2436', roughness: 1 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(centerX, height, backZ + depth / 2);
    this.scene.add(ceiling);

    // Extended deep ceramic tiled floor (z = -3.0 -> +8.4) so zero dark gap ever appears at screen bottom!
    const floorTex = loadPixelTexture('./assets/sprites/room/floor-tiles.png', {
      repeatX: width / 4,
      repeatY: depth / 4,
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.86 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(centerX, 0, backZ + depth / 2);
    this.scene.add(floor);

    return floor;
  }

  private buildSpriteProps() {
    const shadowTex = loadPixelTexture('./assets/sprites/ui/shadow-ellipse.png');

    for (const def of this.zone.props) {
      const scale = def.scale ?? 1;
      const w = (def.pixelWidth / PPU) * scale;
      const h = (def.pixelHeight / PPU) * scale;
      let tex: THREE.Texture;
      let animator: SpriteSheetAnimator | undefined;

      if (def.cols && def.cols > 1) {
        animator = new SpriteSheetAnimator(
          def.textureUrl,
          def.cols,
          def.rows ?? 1,
          {
            loop: {
              row: 0,
              frames: def.cols,
              durations: def.frameDurations ?? Array(def.cols).fill(400),
              loop: true,
            },
          },
          'loop'
        );
        tex = animator.texture;
      } else {
        tex = loadPixelTexture(def.textureUrl);
      }

      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.5,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
        transparent: Boolean(def.foregroundFade),
        opacity: 1,
      });

      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(def.x, def.y + h / 2, def.z);
      mesh.userData = {
        propId: def.id,
        interactableId: def.interactableId,
      };
      const texReady = isPixelTextureReady(def.textureUrl);
      if (!texReady) {
        mesh.visible = false;
      }
      this.scene.add(mesh);

      let backingMesh: THREE.Mesh | undefined;
      if (def.volumeBox) {
        const vb = def.volumeBox;
        const sideMat = new THREE.MeshStandardMaterial({
          color: vb.sideColor,
          roughness: 0.95,
          transparent: Boolean(def.foregroundFade),
          opacity: 1,
        });
        const topMat = new THREE.MeshStandardMaterial({
          color: vb.topColor,
          roughness: 0.92,
          transparent: Boolean(def.foregroundFade),
          opacity: 1,
        });
        backingMesh = new THREE.Mesh(new THREE.BoxGeometry(vb.w, vb.h, vb.d), [
          sideMat,
          sideMat,
          topMat,
          sideMat,
          sideMat,
          sideMat,
        ]);
        backingMesh.position.set(
          def.x,
          def.y + (vb.offsetY ?? 0) + vb.h / 2,
          def.z + vb.offsetZ
        );
        if (!texReady) {
          backingMesh.visible = false;
        }
        this.scene.add(backingMesh);
      }

      if (!texReady) {
        const bMesh = backingMesh;
        this.textureReadyUnsubs.push(
          onPixelTextureReady(def.textureUrl, () => {
            if (this.disposed) return;
            mesh.visible = true;
            if (bMesh) bMesh.visible = true;
          })
        );
      }

      if (def.interactableId) {
        this.clickableMeshes.push(mesh);
      } else if (def.foregroundFade && backingMesh) {
        // Solid foreground furniture (armchair, lap-table) blocks click-through to objects
        // behind it while opaque, and lets clicks pass once faded out.
        backingMesh.userData = { propId: def.id, occluder: true };
        this.clickableMeshes.push(backingMesh);
      }

      if (def.y === 0 && !def.noGroundShadow) {
        const sMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 0.85, Math.min(0.8, w * 0.28)),
          new THREE.MeshBasicMaterial({
            map: shadowTex,
            transparent: true,
            depthWrite: false,
            opacity: 0.56,
          })
        );
        sMesh.rotation.x = -Math.PI / 2;
        sMesh.position.set(def.x, 0.009, def.z - 0.12);
        this.scene.add(sMesh);
      }

      // Emissive glow from data: each castGlowColor prop owns a pulsing PointLight.
      let glow: AnimatedPropEntry['glow'];
      if (def.castGlowColor) {
        const glowLight = new THREE.PointLight(
          def.castGlowColor,
          def.castGlowIntensity ?? 1.6,
          def.castGlowRadius ?? 5,
          def.castGlowDecay ?? 1.7
        );
        glowLight.position.set(def.x, def.castGlowY ?? def.y + h / 2, def.z + 0.78);
        this.scene.add(glowLight);
        glow = {
          light: glowLight,
          baseIntensity: glowLight.intensity,
          pulseAmp: def.castGlowPulseAmp ?? 0.12,
          pulseSpeed: def.castGlowPulseSpeed ?? 4.2,
          phase: this.props.length * 1.7,
        };
      }

      this.props.push({
        mesh,
        backingMesh,
        animator,
        baseX: def.x,
        baseZ: def.z,
        halfW: w / 2,
        swayAmp: def.swayAmp,
        swaySpeed: def.swaySpeed,
        interactableId: def.interactableId,
        foregroundFade: def.foregroundFade,
        currentOpacity: 1,
        baseEmissive: new THREE.Color('#000000'),
        glow,
      });
    }
  }

  private getNearestInteractable(): {
    id: string;
    label: string;
    actionHint: string;
    x: number;
    badgeY: number;
    z: number;
  } | null {
    let best: {
      id: string;
      label: string;
      actionHint: string;
      x: number;
      badgeY: number;
      z: number;
      dist: number;
    } | null = null;

    for (const inter of this.zone.interactables) {
      const dist = Math.hypot(this.player.x - inter.standX, (this.player.z - inter.standZ) * 0.85);
      if (dist <= inter.radius) {
        if (!best || dist < best.dist) {
          best = {
            id: inter.id,
            label: inter.label,
            actionHint: inter.actionHint,
            x: inter.x,
            badgeY: inter.badgeY,
            z: inter.z,
            dist,
          };
        }
      }
    }

    const catDist = Math.hypot(this.player.x - this.minchu.x, this.player.z - this.minchu.z);
    if (catDist <= 1.75 && (!best || catDist < best.dist)) {
      best = {
        id: 'minchu',
        label: 'Minchu',
        actionHint: 'Pet Minchu',
        // Centered on the cat, just above her head; depth-tested so it tucks
        // behind the player when they stand in front of her (see badgeMat).
        x: this.minchu.x,
        badgeY: MINCHU_BADGE_Y,
        z: this.minchu.z,
        dist: catDist,
      };
    }

    return best;
  }

  private triggerInteractable(def: InteractableDef) {
    this.player.triggerInteract(def.x, def.z, false);
    this.lastInteractedPos = { x: this.player.x, z: this.player.z };

    // Zone exits: if the linked target zone is not registered yet, interacting
    // surfaces the exit's lockedMessage. Once zone transitions land (zone 2),
    // a registered target takes the real transition path instead.
    let dialogue = def.dialogue;
    const exit = def.exitId ? this.zone.exits.find((e) => e.id === def.exitId) : undefined;
    if (exit) {
      const targetZone = getZoneById(exit.targetZoneId);
      if (!targetZone) {
        dialogue = exit.lockedMessage ?? 'This exit is still under construction.';
      } else {
        // Seam: target zone exists in the registry but transitions are future work.
        console.warn(
          `[PixelWorldEngine] Zone "${exit.targetZoneId}" is registered, but zone transitions are not implemented yet.`
        );
      }
    }

    this.callbacks.onDialogue('Yato', dialogue, false, moodForInteractable(def.id));
    if (def.modal) {
      // Defer the modal open to a fresh task. Modals are native <dialog closedby="any">,
      // and when a trigger fires synchronously inside the canvas pointerup handler
      // (clicking a prop at instant-trigger range) the dialog would open before the
      // browser's light-dismiss pass for that very pointer interaction — which then
      // reads the outside pointerdown/up pair as an outside click, fires `cancel`,
      // and closes the dialog the same millisecond it opened. Deferring runs after
      // all default actions of the pointer interaction are fully processed, so the
      // dialog stays. Keyboard, walk-arrival and touch A-button paths are unaffected
      // (no pointer interaction pending), and a 0 ms delay is imperceptible.
      const modal = def.modal;
      window.setTimeout(() => {
        if (!this.disposed && !this.paused) this.callbacks.onOpenModal(modal);
      }, 0);
    }
  }

  private triggerById(id: string) {
    if (id === 'minchu') {
      this.player.triggerInteract(this.minchu.x, this.minchu.z, true);
      this.lastInteractedPos = { x: this.player.x, z: this.player.z };
      const line = this.minchu.pet();
      this.callbacks.onDialogue('Minchu', line, true, 'sparkle');
      return;
    }
    const def = this.zone.interactables.find((i) => i.id === id);
    if (def) this.triggerInteractable(def);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  private handleAuxClick = (e: MouseEvent) => {
    if (e.button !== 0) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.paused || this.inputLocked) return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (
      e.code === 'KeyA' ||
      e.code === 'KeyD' ||
      e.code === 'KeyW' ||
      e.code === 'KeyS' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown'
    ) {
      this.pendingInteractionTarget = null;
    }

    this.player.setKey(e.code, true);

    if (e.code === 'KeyE' || e.code === 'Enter') {
      // Never hijack Enter aimed at a focused UI control (e.g., HUD nav button).
      if (
        e.code === 'Enter' &&
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, select, summary, [role="button"], [contenteditable]')
      ) {
        return;
      }
      if (this.activeInteractableId) {
        e.preventDefault();
        this.pendingInteractionTarget = null;
        this.triggerById(this.activeInteractableId);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.player.setKey(e.code, false);
  };

  private handleBlur = () => {
    this.player.clearKeys();
    this.pointerDownPos = null;
  };

  private handlePointerCancel = () => {
    this.pointerDownPos = null;
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  /**
   * Raycast all interactable meshes cleanly sorted nearest-first;
   * skip hits in Minchu's upper transparent headroom so clicks pass cleanly to props behind her.
   */
  private pickInteractableUnderPointer(): string | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const propHits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    for (const hit of propHits) {
      if (hit.object.userData?.occluder) {
        const mat = (hit.object as THREE.Mesh).material;
        const opacity = Array.isArray(mat)
          ? (mat[0] as THREE.MeshStandardMaterial).opacity
          : (mat as THREE.MeshStandardMaterial).opacity;
        if (opacity > 0.75) return null;
        continue;
      }
      const id = hit.object.userData?.interactableId as string | undefined;
      if (!id) continue;
      // Minchu's Cairo frame has transparent upper headroom (heart/zZz icon space) — clicks pass through.
      if (id === 'minchu' && hit.uv && hit.uv.y > MINCHU_CLICK_HEADROOM_UV_Y) {
        continue;
      }
      return id;
    }

    // Only treat the floating [E] badge as clickable when no prop is directly under the pointer
    if (this.interactBadge.visible && this.badgeOwnerId) {
      const badgeHits = this.raycaster.intersectObject(this.interactBadge, false);
      if (badgeHits.length > 0) {
        return this.badgeOwnerId;
      }
    }

    return null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.paused || this.inputLocked) {
      this.hoveredInteractableId = null;
      this.renderer.domElement.style.cursor = 'default';
      return;
    }
    this.updatePointer(e);
    const hitId = this.pickInteractableUnderPointer();
    this.hoveredInteractableId = hitId;
    this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'crosshair';
  };

  private handlePointerDown = (e: PointerEvent) => {
    // Strictly accept primary button (left-click / primary touch) ONLY
    if (!e.isPrimary || e.button !== 0 || this.paused || this.inputLocked) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    // Strictly accept primary button (left-click / primary touch) ONLY
    if (!e.isPrimary || e.button !== 0 || this.paused || this.inputLocked || !this.pointerDownPos) {
      this.pointerDownPos = null;
      return;
    }
    const dragDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    this.pointerDownPos = null;
    if (dragDist > 14) {
      this.pendingInteractionTarget = null; // drag cancelled — clear pending target
      return;
    }

    this.updatePointer(e);

    // 1. Always prioritize the EXACT interactable under the pointer
    const clickedId = this.pickInteractableUnderPointer();
    if (clickedId) {
      // Never mistakenly open the nearby proximity object if user clicked a different object!
      this.walkToInteractable(clickedId);
      return;
    }

    // 2. Clicked empty floor -> cancel any pending interaction and walk to floor tile
    this.pendingInteractionTarget = null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const floorHits = this.raycaster.intersectObject(this.floorPlane, false);
    if (floorHits.length > 0) {
      const pt = floorHits[0].point;
      this.player.walkTo(pt.x, pt.z);
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    const framing = this.computeCameraFraming(aspect);
    this.camera.aspect = aspect;
    this.camera.fov = framing.fov + this.introFovOffset;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    // Immediately re-clamp camera on orientation changes so player stays framed without lag
    this.camera.position.x = this.computeTargetCameraX(this.player.x, this.player.z, framing);
    this.camera.position.y = framing.y;
    this.camera.position.z = framing.z;
    this.camera.lookAt(this.computeLookAtX(this.camera.position.x, framing), framing.lookY, -1.2);
  };

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Pause semantics (deliberate, see .notes/04 M7): pause only happens while
    // a modal covers the scene, so the room holds exactly as it was — no
    // updates, no render, CPU/GPU drop to ~zero. The rAF tick keeps running and
    // lastTime stays fresh (dt never accumulates), and `elapsed` freezes so
    // animation phases resume seamlessly on unpause.
    if (this.paused) return;

    this.elapsed += dt;

    this.player.update(dt, this.paused);
    this.minchu.update(dt, this.player.x, this.player.z);

    if (this.introState?.active) {
      this.introState.elapsed += dt;
      const t = Math.min(1, this.introState.elapsed / Math.max(0.01, this.introState.duration));
      if (!this.introState.hopped && this.introState.elapsed >= 0.52) {
        this.introState.hopped = true;
        this.player.playWelcomeHop();
      }
      if (!this.introState.inputUnlocked && this.introState.elapsed >= 0.6) {
        this.introState.inputUnlocked = true;
        this.inputLocked = false;
        this.introState.onInputUnlock?.();
      }
      if (t >= 1) {
        const doneState = this.introState;
        this.introState = null;
        this.inputLocked = false;
        this.applyIntroPose(1);
        if (!doneState.inputUnlocked) {
          doneState.inputUnlocked = true;
          doneState.onInputUnlock?.();
        }
        doneState.onComplete?.();
      }
    }

    if (this.lastInteractedPos && !this.paused) {
      const movedDist = Math.hypot(
        this.player.x - this.lastInteractedPos.x,
        this.player.z - this.lastInteractedPos.z
      );
      if (movedDist > WALK_AWAY_DISTANCE) {
        this.lastInteractedPos = null;
        this.callbacks.onPlayerWalkedAway();
      }
    }

    const highlightedId =
      this.hoveredInteractableId ?? this.pendingInteractionTarget ?? this.activeInteractableId;
    for (const p of this.props) {
      p.animator?.update(dt);
      if (p.swayAmp && p.swaySpeed) {
        p.mesh.position.x = p.baseX + Math.sin(this.elapsed * p.swaySpeed) * p.swayAmp;
      }

      if (p.glow) {
        p.glow.light.intensity =
          p.glow.baseIntensity *
          this.introLightScale *
          (1 + p.glow.pulseAmp * Math.sin(this.elapsed * p.glow.pulseSpeed + p.glow.phase));
      }

      if (p.interactableId) {
        const mat = p.mesh.material as THREE.MeshStandardMaterial;
        if (p.interactableId === highlightedId) {
          const pulse = 0.22 + Math.sin(this.elapsed * 6) * 0.08;
          mat.emissive.setRGB(pulse * 0.45, pulse * 0.95, pulse);
        } else {
          mat.emissive.copy(p.baseEmissive);
        }
      }

      if (p.foregroundFade) {
        const playerBehind =
          this.player.z < p.baseZ + 0.12 &&
          Math.abs(this.player.x - p.baseX) < p.halfW + 0.65;
        const targetOpacity = playerBehind ? 0.42 : 1.0;
        p.currentOpacity += (targetOpacity - p.currentOpacity) * Math.min(1, dt * 10);

        const mat = p.mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = p.currentOpacity;
        mat.depthWrite = p.currentOpacity > 0.95;

        if (p.backingMesh) {
          const mats = Array.isArray(p.backingMesh.material)
            ? p.backingMesh.material
            : [p.backingMesh.material];
          for (const bm of mats) {
            const sm = bm as THREE.MeshStandardMaterial;
            sm.opacity = p.currentOpacity;
            sm.depthWrite = p.currentOpacity > 0.95;
          }
        }
      }
    }

    const nearest = this.getNearestInteractable();
    const nextId = nearest?.id ?? null;
    if (nextId !== this.activeInteractableId) {
      this.activeInteractableId = nextId;
      this.callbacks.onActiveTargetChange(
        nearest ? { id: nearest.id, label: nearest.label, actionHint: nearest.actionHint } : null
      );
    }

    const hoveredTarget =
      this.hoveredInteractableId === 'minchu'
        ? { id: 'minchu', x: this.minchu.x, badgeY: MINCHU_BADGE_Y, z: this.minchu.z }
        : this.zone.interactables.find((i) => i.id === this.hoveredInteractableId);

    const badgeTarget = hoveredTarget ?? nearest;
    if (badgeTarget && !this.paused && !this.inputLocked) {
      this.badgeOwnerId = badgeTarget.id;
      this.interactBadge.visible = true;
      const bob = Math.sin(this.elapsed * 5.2) * 0.065;
      this.interactBadge.position.set(badgeTarget.x, badgeTarget.badgeY + bob, badgeTarget.z + 0.22);
    } else {
      this.badgeOwnerId = null;
      this.interactBadge.visible = false;
    }

    const framing = this.computeCameraFraming(this.camera.aspect);
    const targetCamX = this.computeTargetCameraX(this.player.x, this.player.z, framing);
    this.camera.position.x +=
      (targetCamX - this.camera.position.x) * Math.min(1, dt * framing.lerpSpeed);
    if (this.introState) {
      const p = this.introState.active
        ? Math.min(1, this.introState.elapsed / Math.max(0.01, this.introState.duration))
        : 0;
      this.applyIntroPose(p);
    } else {
      this.camera.position.y = framing.y;
      this.camera.position.z = framing.z;
      this.camera.lookAt(
        this.computeLookAtX(this.camera.position.x, framing),
        framing.lookY,
        -1.2
      );
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    for (const unsub of this.textureReadyUnsubs) unsub();
    this.textureReadyUnsubs.length = 0;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('auxclick', this.handleAuxClick);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handlePointerCancel);

    const win = window as unknown as Record<string, { engine?: unknown } | undefined>;
    if (win.__pixelDebug?.engine === this) {
      delete win.__pixelDebug;
    }

    // Release GPU resources: entities own their meshes/cloned textures; the
    // scene traversal catches everything built here (walls, floor, ceiling,
    // volume boxes, prop shadows, the [E] badge). Geometry/material disposal
    // is idempotent, so overlap with entity disposes is harmless.
    this.player.dispose();
    this.minchu.dispose();
    for (const p of this.props) {
      p.animator?.dispose();
    }
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (!mat) return;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        m.dispose();
        const map = (m as THREE.MeshStandardMaterial).map;
        if (map) disposeUnmanagedTexture(map);
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
