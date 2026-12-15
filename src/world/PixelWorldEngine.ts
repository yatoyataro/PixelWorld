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
import { YarnBall } from './entities/YarnBall';
import { PixelParticles } from './PixelParticles';
import { TimeOfDayCycle, type DayPhaseLabel } from './timeOfDay';
import { renderStickerCanvas, type PixelStickerDef } from '../data/stickers';
import { pixelAudio } from '../audio/pixelAudio';
import { achievementStore } from '../achievements/achievementStore';

export interface EngineCallbacks {
  onOpenModal: (modal: ModalType) => void;
  onDialogue: (speaker: string, text: string, isCat?: boolean, mood?: PortraitMood) => void;
  onActiveTargetChange: (target: { id: string; label: string; actionHint: string } | null) => void;
  onPlayerWalkedAway: () => void;
  onTimePhaseChange?: (phase: DayPhaseLabel) => void;
  onWallOutletClick?: () => void;
  onStickerPlaced?: (stickerId: string) => void;
  onDiscovery?: (id: string) => void;
}

interface AnimatedPropEntry {
  id: string;
  mesh: THREE.Mesh;
  backingMesh?: THREE.Mesh;
  animator?: SpriteSheetAnimator;
  animSpeedScale: number;
  baseX: number;
  baseZ: number;
  halfW: number;
  swayAmp?: number;
  swaySpeed?: number;
  burstSwayTimer: number;
  interactableId?: string;
  hiddenToyId?: string;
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
      return 'smile';
    case 'certifications':
      return 'sparkle';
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
  private readonly yarnBall: YarnBall;
  private readonly particles: PixelParticles;
  private readonly timeOfDay: TimeOfDayCycle;
  private readonly props: AnimatedPropEntry[] = [];
  private readonly clickableMeshes: THREE.Object3D[] = [];
  private readonly pickableMeshes: THREE.Object3D[] = [];
  private readonly spriteAlphaCache = new WeakMap<
    object,
    { w: number; h: number; alpha: Uint8Array }
  >();
  private readonly textureReadyUnsubs: Array<() => void> = [];
  private readonly floorPlane: THREE.Mesh;
  private backWallMesh!: THREE.Mesh;
  private leftWallMesh!: THREE.Mesh;
  private rightWallMesh!: THREE.Mesh;
  private readonly interactBadge: THREE.Mesh;

  // Curtain open/close + physically-informed nostalgic sunlight & floor projection
  private curtainOpen = false;
  private curtainOpenFactor = 0; // 0 = closed, 1 = fully open (smooth bloom)
  private curtainPropEntry: AnimatedPropEntry | null = null;
  private curtainClosedTex: THREE.Texture | null = null;
  private curtainOpenTex: THREE.Texture | null = null;
  private windowSkyCanvas: HTMLCanvasElement | null = null;
  private windowSkyTex: THREE.CanvasTexture | null = null;
  private windowSkyMesh: THREE.Mesh | null = null;
  private sunFloorPatchCanvas: HTMLCanvasElement | null = null;
  private sunFloorPatchTex: THREE.CanvasTexture | null = null;
  private sunFloorPatchMesh: THREE.Mesh | null = null;
  private sunShaftMesh: THREE.Mesh | null = null;
  private sunShaftLowerMesh: THREE.Mesh | null = null;
  private sunShaftSideMesh: THREE.Mesh | null = null;
  private sunWallBloomMesh: THREE.Mesh | null = null;
  private sunShaftLight: THREE.PointLight | null = null;
  private lastFloorSharpness = -1;
  private lastSkyRenderTime = -99;
  private lastReportedPhase: DayPhaseLabel | null = null;

  // Micro-toy states & wall stickers
  private fanSpeedLevel = 1; // 0 = OFF, 1 = LOW, 2 = TURBO
  private pcRgbIndex = 0;
  private activeSticker: PixelStickerDef | null = null;
  private readonly placedStickerTextures: THREE.CanvasTexture[] = [];
  private sprintPuffTimer = 0;
  private sleepZzzTimer = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private paused = false;
  private contextLost = false;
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

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      throw new Error(`WebGL initialization failed: ${err instanceof Error ? err.message : String(err)}`);
    }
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
    this.timeOfDay = new TimeOfDayCycle();
    this.buildCurtainWindowEffects();

    this.particles = new PixelParticles();
    this.scene.add(this.particles.group);

    this.yarnBall = new YarnBall(zone.walkBounds);
    this.scene.add(this.yarnBall.group);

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

    this.minchu = new MinchuAI(zone.walkBounds, zone.camera.z);
    this.scene.add(this.minchu.group);
    this.clickableMeshes.push(this.minchu.mesh);
    this.pickableMeshes.push(this.minchu.mesh);

    if (options?.startInIntro) {
      this.startInIntroPose();
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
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

    const tod = this.timeOfDay.getSample();
    this.ambientLight.color.copy(tod.ambientColor);
    this.ambientLight.intensity = tod.ambientIntensity * (0.45 + 0.55 * eased);
    this.overheadLight.color.copy(tod.dirColor);
    this.overheadLight.intensity = tod.dirIntensity * (0.35 + 0.65 * eased);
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

  cycleTimeOfDay(): DayPhaseLabel {
    const next = this.timeOfDay.cycleNextPhase();
    pixelAudio.playClick();
    return next;
  }

  getTimePhase(): DayPhaseLabel {
    return this.timeOfDay.getPhase();
  }

  setActiveSticker(sticker: PixelStickerDef | null) {
    this.activeSticker = sticker;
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
    backWall.userData = { wallSide: 'back' };
    this.backWallMesh = backWall;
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
    leftWall.userData = { wallSide: 'left' };
    this.leftWallMesh = leftWall;
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), sideMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(leftEdge + width, height / 2, backZ + depth / 2);
    rightWall.userData = { wallSide: 'right' };
    this.rightWallMesh = rightWall;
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
      if (def.rotationY) {
        mesh.rotation.y = def.rotationY;
      }
      mesh.userData = {
        propId: def.id,
        interactableId: def.interactableId,
        hiddenToyId: def.hiddenToyId,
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

      // Register EVERY visible prop mesh & volume backing in the unified front-to-back
      // pixel-alpha raycast list so foreground hidden toys (pothos-plant, tablet-clutter,
      // red-armchair) and decorative tables strictly occlude interactables behind them
      // (e.g. sliding-glass-door, main-desk) on both desktop mouse and mobile touch.
      this.pickableMeshes.push(mesh);
      if (def.interactableId) {
        this.clickableMeshes.push(mesh);
      }
      if (backingMesh) {
        backingMesh.userData = {
          propId: def.id,
          interactableId: def.interactableId,
          hiddenToyId: def.hiddenToyId,
          occluder: !def.interactableId && !def.hiddenToyId,
        };
        this.pickableMeshes.push(backingMesh);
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

      const entry: AnimatedPropEntry = {
        id: def.id,
        mesh,
        backingMesh,
        animator,
        animSpeedScale: 1,
        baseX: def.x,
        baseZ: def.z,
        halfW: w / 2,
        swayAmp: def.swayAmp,
        swaySpeed: def.swaySpeed,
        burstSwayTimer: 0,
        interactableId: def.interactableId,
        hiddenToyId: def.hiddenToyId,
        foregroundFade: def.foregroundFade,
        currentOpacity: 1,
        baseEmissive: new THREE.Color('#000000'),
        glow,
      };
      this.props.push(entry);
      if (def.id === 'poinsettia-curtains') {
        this.curtainPropEntry = entry;
        this.curtainClosedTex = tex;
        this.curtainOpenTex = loadPixelTexture('./assets/sprites/room/poinsettia-curtains-open.png');
      }
    }
  }

  private buildCurtainWindowEffects() {
    if (!this.curtainPropEntry) return;
    const cx = this.curtainPropEntry.baseX;
    const cy = this.curtainPropEntry.mesh.position.y;
    const cz = this.curtainPropEntry.baseZ;

    // 1. Dynamic pixel sky plane tucked behind the curtain's central 4-pane window
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 24;
    skyCanvas.height = 48;
    this.windowSkyCanvas = skyCanvas;
    this.windowSkyTex = new THREE.CanvasTexture(skyCanvas);
    this.windowSkyTex.magFilter = THREE.NearestFilter;
    this.windowSkyTex.minFilter = THREE.NearestFilter;
    this.windowSkyTex.generateMipmaps = false;
    this.windowSkyTex.colorSpace = THREE.SRGBColorSpace;

    this.windowSkyMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 4.7),
      new THREE.MeshBasicMaterial({ map: this.windowSkyTex })
    );
    this.windowSkyMesh.position.set(cx, cy + 0.08, cz - 0.04);
    this.windowSkyMesh.visible = false;
    this.scene.add(this.windowSkyMesh);

    // 2. Projected 4-pane window light patch on the ceramic floor tiles (sharp on sunny day, smooth/dreamy at dawn/dusk/night)
    const patchCanvas = document.createElement('canvas');
    patchCanvas.width = 96;
    patchCanvas.height = 96;
    this.sunFloorPatchCanvas = patchCanvas;
    this.sunFloorPatchTex = new THREE.CanvasTexture(patchCanvas);
    this.sunFloorPatchTex.magFilter = THREE.LinearFilter;
    this.sunFloorPatchTex.minFilter = THREE.LinearFilter;
    this.sunFloorPatchTex.generateMipmaps = false;

    const patchGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    this.sunFloorPatchMesh = new THREE.Mesh(
      patchGeo,
      new THREE.MeshBasicMaterial({
        map: this.sunFloorPatchTex,
        color: '#fff4c8',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    this.sunFloorPatchMesh.renderOrder = 3;
    this.sunFloorPatchMesh.frustumCulled = false;
    this.sunFloorPatchMesh.visible = false;
    this.scene.add(this.sunFloorPatchMesh);

    // 3. Physically anchored multi-ray volumetric sunbeam prism (front upper, lower, and diagonal side face)
    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 96;
    beamCanvas.height = 128;
    const bctx = beamCanvas.getContext('2d');
    if (bctx) {
      const vGrad = bctx.createLinearGradient(0, 0, 0, 128);
      vGrad.addColorStop(0.0, 'rgba(255,255,255,0.92)');
      vGrad.addColorStop(0.24, 'rgba(255,255,255,0.62)');
      vGrad.addColorStop(0.62, 'rgba(255,255,255,0.34)');
      vGrad.addColorStop(0.9, 'rgba(255,255,255,0.12)');
      vGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      bctx.fillStyle = vGrad;
      bctx.fillRect(0, 0, 96, 128);

      // Multi-ray god-ray bands (left pane + right pane + central mullion ray split)
      bctx.globalCompositeOperation = 'destination-in';
      const hGrad = bctx.createLinearGradient(0, 0, 96, 0);
      hGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
      hGrad.addColorStop(0.08, 'rgba(255,255,255,0.95)');
      hGrad.addColorStop(0.24, 'rgba(255,255,255,0.72)');
      hGrad.addColorStop(0.36, 'rgba(255,255,255,0.96)');
      hGrad.addColorStop(0.47, 'rgba(255,255,255,0.82)');
      hGrad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      hGrad.addColorStop(0.53, 'rgba(255,255,255,0.82)');
      hGrad.addColorStop(0.66, 'rgba(255,255,255,0.96)');
      hGrad.addColorStop(0.8, 'rgba(255,255,255,0.72)');
      hGrad.addColorStop(0.92, 'rgba(255,255,255,0.92)');
      hGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      bctx.fillStyle = hGrad;
      bctx.fillRect(0, 0, 96, 128);
      bctx.globalCompositeOperation = 'source-over';
    }
    const beamTex = new THREE.CanvasTexture(beamCanvas);
    beamTex.magFilter = THREE.LinearFilter;
    beamTex.minFilter = THREE.LinearFilter;
    beamTex.generateMipmaps = false;

    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: '#ffebb0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.sunShaftMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), beamMat);
    this.sunShaftMesh.renderOrder = 11;
    this.sunShaftMesh.frustumCulled = false;
    this.sunShaftMesh.visible = false;
    this.scene.add(this.sunShaftMesh);

    this.sunShaftLowerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, 1, 1),
      beamMat.clone()
    );
    this.sunShaftLowerMesh.renderOrder = 10;
    this.sunShaftLowerMesh.frustumCulled = false;
    this.sunShaftLowerMesh.visible = false;
    this.scene.add(this.sunShaftLowerMesh);

    // Left diagonal side-wall of the volumetric light prism for genuine 3D thickness
    this.sunShaftSideMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, 1, 1),
      beamMat.clone()
    );
    this.sunShaftSideMesh.renderOrder = 10;
    this.sunShaftSideMesh.frustumCulled = false;
    this.sunShaftSideMesh.visible = false;
    this.scene.add(this.sunShaftSideMesh);

    // 4. Soft nostalgic wall bloom right around the open window frame
    const bloomCanvas = document.createElement('canvas');
    bloomCanvas.width = 64;
    bloomCanvas.height = 64;
    const blCtx = bloomCanvas.getContext('2d');
    if (blCtx) {
      const rg = blCtx.createRadialGradient(32, 32, 4, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,255,255,0.75)');
      rg.addColorStop(0.55, 'rgba(255,255,255,0.22)');
      rg.addColorStop(1, 'rgba(255,255,255,0.0)');
      blCtx.fillStyle = rg;
      blCtx.fillRect(0, 0, 64, 64);
    }
    const bloomTex = new THREE.CanvasTexture(bloomCanvas);
    bloomTex.magFilter = THREE.LinearFilter;
    bloomTex.minFilter = THREE.LinearFilter;
    bloomTex.generateMipmaps = false;

    this.sunWallBloomMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 6.8),
      new THREE.MeshBasicMaterial({
        map: bloomTex,
        color: '#ffebb0',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sunWallBloomMesh.position.set(cx - 0.15, cy - 0.1, cz + 0.02);
    this.sunWallBloomMesh.renderOrder = 4;
    this.sunWallBloomMesh.visible = false;
    this.scene.add(this.sunWallBloomMesh);

    this.sunShaftLight = new THREE.PointLight('#ffebb0', 0, 8.8, 1.55);
    this.sunShaftLight.position.set(cx - 1.1, 1.45, cz + 2.0);
    this.scene.add(this.sunShaftLight);

    this.redrawWindowSky();
    this.updateWindowSunlight(0);
  }

  private redrawFloorSunPatch(sharpness: number) {
    if (!this.sunFloorPatchCanvas || !this.sunFloorPatchTex) return;
    const ctx = this.sunFloorPatchCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.sunFloorPatchCanvas.width;
    const h = this.sunFloorPatchCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Optical penumbra: Sunny Day (sharpness ~0.95) -> razor-crisp 0.5px panes;
    // Dawn/Dusk/Night (sharpness ~0.22..0.44) -> smooth, dreamy 3.5..6px atmospheric bloom!
    const blurPx = Math.max(0.4, (1 - sharpness) * 6.5);
    ctx.save();
    ctx.filter = `blur(${blurPx.toFixed(1)}px)`;

    // Soft ambient warm aura underneath on smooth/nostalgic phases (dawn/dusk/night)
    if (sharpness < 0.72) {
      const auraAlpha = (1 - sharpness) * 0.28;
      ctx.fillStyle = `rgba(255, 255, 255, ${auraAlpha.toFixed(2)})`;
      ctx.fillRect(8, 8, w - 16, h - 16);
    }

    // 4 window glass panes separated by crisp wooden cross-mullion shadow bars
    const pad = 11;
    const mullion = sharpness > 0.75 ? 6 : 7;
    const paneW = (w - pad * 2 - mullion) / 2;
    const paneH = (h - pad * 2 - mullion) / 2;

    // Slight vertical intensity gradient so panes closer to window feel slightly brighter
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.84)');
    grad.addColorStop(1.0, sharpness > 0.75 ? 'rgba(255, 255, 255, 0.74)' : 'rgba(255, 255, 255, 0.42)');
    ctx.fillStyle = grad;

    const xs = [pad, pad + paneW + mullion];
    const ys = [pad, pad + paneH + mullion];
    for (const px of xs) {
      for (const py of ys) {
        ctx.fillRect(px, py, paneW, paneH);
      }
    }
    ctx.restore();
    this.sunFloorPatchTex.needsUpdate = true;
  }

  private updateWindowSunlight(dt: number) {
    if (!this.curtainPropEntry) return;
    const tod = this.timeOfDay.getSample();
    const targetOpen = this.curtainOpen ? 1 : 0;
    this.curtainOpenFactor += (targetOpen - this.curtainOpenFactor) * Math.min(1, dt * 4.8);

    const cx = this.curtainPropEntry.baseX;
    const cz = this.curtainPropEntry.baseZ;
    const winHalfW = 0.88;
    const winTopY = 6.52;
    const winMidY = 4.55;
    const winBotY = 2.38;

    // Projected 4-pane parallelogram corners on the ceramic floor (y = 0.016)
    const shiftX = tod.sunShiftX;
    const reachZ = tod.sunReachZ;
    const nearFactor = 0.24;
    const zNear = cz + reachZ * nearFactor;
    const zFar = cz + reachZ;
    const xNearL = cx - winHalfW + shiftX * nearFactor;
    const xNearR = cx + winHalfW + shiftX * nearFactor;
    const xFarL = cx - winHalfW + shiftX;
    const xFarR = cx + winHalfW + shiftX;

    // Redraw 4-pane texture whenever sharpness transitions between sharp Day & smooth Dawn/Dusk/Night
    if (Math.abs(tod.sunSharpness - this.lastFloorSharpness) > 0.035) {
      this.lastFloorSharpness = tod.sunSharpness;
      this.redrawFloorSunPatch(tod.sunSharpness);
    }

    // Even when curtains are closed, allow a whisper-subtle 8% warm glow during bright sun
    const effectiveOpen = Math.max(this.curtainOpenFactor, tod.sunSharpness > 0.4 ? 0.08 : 0.0);

    // 1. Update 4-pane sheared floor patch geometry & opacity
    if (this.sunFloorPatchMesh) {
      const pos = this.sunFloorPatchMesh.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, xFarL, 0.016, zFar);
      pos.setXYZ(1, xFarR, 0.016, zFar);
      pos.setXYZ(2, xNearL, 0.016, zNear);
      pos.setXYZ(3, xNearR, 0.016, zNear);
      pos.needsUpdate = true;

      const mat = this.sunFloorPatchMesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(tod.shaftColor);
      mat.opacity = tod.floorPatchOpacity * this.curtainOpenFactor;
      this.sunFloorPatchMesh.visible = mat.opacity > 0.01;
    }

    // 2. Upper volumetric sunbeam face (window top -> floor far edge)
    if (this.sunShaftMesh) {
      const pos = this.sunShaftMesh.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, cx - winHalfW, winTopY, cz + 0.05);
      pos.setXYZ(1, cx + winHalfW, winTopY, cz + 0.05);
      pos.setXYZ(2, xFarL, 0.02, zFar);
      pos.setXYZ(3, xFarR, 0.02, zFar);
      pos.needsUpdate = true;

      const mat = this.sunShaftMesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(tod.shaftColor);
      mat.opacity = tod.shaftOpacity * effectiveOpen;
      this.sunShaftMesh.visible = mat.opacity > 0.01;
    }

    // 3. Lower volumetric face (window mid mullion -> floor near edge)
    if (this.sunShaftLowerMesh) {
      const pos = this.sunShaftLowerMesh.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, cx - winHalfW, winMidY, cz + 0.05);
      pos.setXYZ(1, cx + winHalfW, winMidY, cz + 0.05);
      pos.setXYZ(2, xNearL, 0.02, zNear);
      pos.setXYZ(3, xNearR, 0.02, zNear);
      pos.needsUpdate = true;

      const mat = this.sunShaftLowerMesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(tod.shaftColor);
      mat.opacity = tod.shaftOpacity * 0.62 * this.curtainOpenFactor;
      this.sunShaftLowerMesh.visible = mat.opacity > 0.01;
    }

    // 4. Left diagonal side-wall of the volumetric light prism for genuine 3D thickness
    if (this.sunShaftSideMesh) {
      const pos = this.sunShaftSideMesh.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, cx - winHalfW, winTopY, cz + 0.05);
      pos.setXYZ(1, cx - winHalfW, winBotY, cz + 0.05);
      pos.setXYZ(2, xFarL, 0.02, zFar);
      pos.setXYZ(3, xNearL, 0.02, zNear);
      pos.needsUpdate = true;

      const mat = this.sunShaftSideMesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(tod.shaftColor);
      mat.opacity = tod.shaftOpacity * 0.48 * this.curtainOpenFactor;
      this.sunShaftSideMesh.visible = mat.opacity > 0.01;
    }

    // 5. Warm nostalgic wall bloom right around the open window frame
    if (this.sunWallBloomMesh) {
      const mat = this.sunWallBloomMesh.material as THREE.MeshBasicMaterial;
      mat.color.copy(tod.shaftColor);
      mat.opacity = tod.shaftOpacity * 0.55 * effectiveOpen;
      this.sunWallBloomMesh.visible = mat.opacity > 0.01;
    }

    // 6. Warm bounce light tracks the moving center of the sunlit floor patch
    if (this.sunShaftLight) {
      this.sunShaftLight.color.copy(tod.shaftColor);
      this.sunShaftLight.position.set(
        (xNearL + xFarR) * 0.5,
        1.45,
        (zNear + zFar) * 0.5
      );
      this.sunShaftLight.intensity = tod.floorPatchOpacity * 4.8 * effectiveOpen;
    }
  }

  private redrawWindowSky() {
    if (!this.windowSkyCanvas || !this.windowSkyTex) return;
    const ctx = this.windowSkyCanvas.getContext('2d');
    if (!ctx) return;
    const tod = this.timeOfDay.getSample();
    const w = this.windowSkyCanvas.width;
    const h = this.windowSkyCanvas.height;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `#${tod.skyTop.getHexString()}`);
    grad.addColorStop(1, `#${tod.skyBottom.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun disc during Dawn/Day/Dusk, twinkling pixel stars & crescent moon at Night
    if (tod.starOpacity < 0.4) {
      const sunY = Math.round(12 + Math.abs(tod.hour - 12.5) * 2.4);
      ctx.fillStyle = tod.phase === 'Dusk' ? '#ffcf70' : '#fff8c4';
      ctx.fillRect(14, Math.min(34, sunY), 4, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(3, 10, 7, 2);
      ctx.fillRect(4, 9, 5, 1);
    }
    if (tod.starOpacity > 0.1) {
      ctx.fillStyle = `rgba(240, 248, 255, ${tod.starOpacity.toFixed(2)})`;
      for (const [sx, sy] of [[4, 6], [17, 9], [9, 18], [19, 25], [6, 31], [14, 14]]) {
        ctx.fillRect(sx, sy, 1, 1);
      }
      ctx.fillStyle = `rgba(255, 244, 190, ${tod.starOpacity.toFixed(2)})`;
      ctx.fillRect(15, 7, 3, 3);
    }
    this.windowSkyTex.needsUpdate = true;
  }

  private handleHiddenToyClick(toyId: string) {
    this.callbacks.onDiscovery?.(toyId);
    achievementStore.recordHiddenToy(toyId);
    const prop = this.props.find((p) => p.hiddenToyId === toyId);

    switch (toyId) {
      case 'poinsettia-curtains': {
        this.curtainOpen = !this.curtainOpen;
        pixelAudio.playCurtain();
        if (this.curtainPropEntry) {
          const mat = this.curtainPropEntry.mesh.material as THREE.MeshStandardMaterial;
          mat.map = this.curtainOpen ? this.curtainOpenTex : this.curtainClosedTex;
          mat.needsUpdate = true;
        }
        if (this.windowSkyMesh) {
          this.windowSkyMesh.visible = this.curtainOpen;
          if (this.curtainOpen) this.redrawWindowSky();
        }
        const phase = this.timeOfDay.getPhase();
        if (this.curtainOpen) {
          achievementStore.recordCurtainPhase(phase);
        }
        const msg = this.curtainOpen
          ? phase === 'Night'
            ? 'Pulled the poinsettia curtains open — cool Pampanga starlight spills onto the floor tiles.'
            : phase === 'Dusk'
              ? 'Parted the curtains — warm golden-hour sunset streams right into the room!'
              : 'Opened the poinsettia curtains — bright daylight floods the cozy corner!'
          : 'Drew the holiday poinsettia curtains closed again for maximum cozy cave vibes.';
        this.callbacks.onDialogue('Yato', msg, false, 'smile');
        break;
      }

      case 'stand-fan': {
        this.fanSpeedLevel = (this.fanSpeedLevel + 1) % 3;
        pixelAudio.playClick();
        const scales = [0, 1, 2.7];
        const labels = ['OFF (quiet breeze mode)', 'LOW (gentle coding hum)', 'TURBO (peak Pampanga summer mode!)'];
        if (prop) prop.animSpeedScale = scales[this.fanSpeedLevel];
        this.callbacks.onDialogue('Yato', `Pink stand fan set to ${labels[this.fanSpeedLevel]}.`, false, 'smile');
        break;
      }

      case 'cat-bowl': {
        pixelAudio.playChime();
        achievementStore.recordBowlRefill();
        const bx = prop?.baseX ?? this.zone.leftWallX + this.zone.width - 1.15;
        const bz = prop?.baseZ ?? -1.65;
        this.particles.spawnHearts(bx, 0.55, bz, 2);
        this.minchu.summonToBowl(bx, bz, () => {
          this.particles.spawnHearts(this.minchu.x, 1.35, this.minchu.z, 4);
          pixelAudio.playPurr();
          this.callbacks.onDialogue(
            'Minchu',
            '*crunch crunch~* Minchu happily snacks from her bowl and purrs loudly! ♥',
            true,
            'sparkle'
          );
        });
        this.callbacks.onDialogue(
          'Yato',
          'Refilled Minchu’s bowl on the far right — listen, she already heard the kibble rattle!',
          false,
          'wave'
        );
        break;
      }

      case 'pc-tower': {
        const colors = [
          { hex: '#ff8a3d', name: 'Sunset Amber' },
          { hex: '#3cd4e8', name: 'Cyber Cyan' },
          { hex: '#b86bff', name: 'Neon Violet' },
          { hex: '#57e68b', name: 'Terminal Mint' },
        ];
        this.pcRgbIndex = (this.pcRgbIndex + 1) % colors.length;
        const next = colors[this.pcRgbIndex];
        pixelAudio.playClick();
        if (prop?.glow) {
          prop.glow.light.color.set(next.hex);
        }
        this.callbacks.onDialogue('Yato', `Switched PC tower RGB lighting to ${next.name}!`, false, 'sparkle');
        break;
      }

      case 'pothos-plant':
        pixelAudio.playClick();
        if (prop) prop.burstSwayTimer = 1.2;
        this.callbacks.onDialogue(
          'Yato',
          'Gave the potted pothos a gentle rustle — still thriving through late-night debugging sessions!',
          false,
          'smile'
        );
        break;

      case 'tablet-clutter':
        pixelAudio.playClick();
        this.callbacks.onDialogue(
          'Yato',
          'My side laptop & tablet — usually running Blender viewports, Roblox Studio tests, or reference tabs.',
          false,
          'thinking'
        );
        break;

      case 'speaker-router':
        pixelAudio.playChime();
        this.callbacks.onDialogue(
          'Yato',
          'Ping 14ms! Router lights are blinking green and the desktop speakers are ready for lo-fi coding beats.',
          false,
          'smile'
        );
        break;

      case 'red-armchair':
        pixelAudio.playClick();
        this.callbacks.onDialogue(
          'Yato',
          'The pillow-stacked red armchair — officially 50% reading nook, 50% Minchu’s sovereign nap territory.',
          false,
          'smile'
        );
        break;

      case 'wall-outlet-stickers':
        pixelAudio.playChime();
        this.callbacks.onWallOutletClick?.();
        break;
    }
  }

  private pickStickerWallHit(): { side: 'left' | 'right' | 'back-left' | 'back-right'; point: THREE.Vector3 } | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(
      [this.leftWallMesh, this.rightWallMesh, this.backWallMesh],
      false
    );
    for (const hit of hits) {
      const side = hit.object.userData?.wallSide as 'left' | 'right' | 'back' | undefined;
      if (side === 'left' || side === 'right') {
        return { side, point: hit.point };
      }
      if (side === 'back') {
        if (hit.point.x <= -3.8) return { side: 'back-left', point: hit.point };
        if (hit.point.x >= 4.2) return { side: 'back-right', point: hit.point };
      }
    }
    return null;
  }

  private placeStickerOnWall(
    side: 'left' | 'right' | 'back-left' | 'back-right',
    point: THREE.Vector3
  ) {
    if (!this.activeSticker) return;
    const def = this.activeSticker;
    const canvas = renderStickerCanvas(def);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.placedStickerTextures.push(tex);

    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.66),
      new THREE.MeshBasicMaterial({
        map: tex,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      })
    );
    const clampedY = Math.max(0.75, Math.min(5.8, point.y));
    const layerOffset = this.placedStickerTextures.length * 0.002;

    if (side === 'left' || side === 'right') {
      const clampedZ = Math.max(this.zone.backZ + 0.35, Math.min(3.1, point.z));
      const wallX =
        side === 'left'
          ? this.zone.leftWallX + 0.05 + layerOffset
          : this.zone.leftWallX + this.zone.width - 0.05 - layerOffset;
      mesh.position.set(wallX, clampedY, clampedZ);
      mesh.rotation.y = side === 'left' ? Math.PI / 2 : -Math.PI / 2;
      this.particles.spawnHearts(wallX + (side === 'left' ? 0.15 : -0.15), clampedY + 0.25, clampedZ, 2);
    } else {
      const clampedX = Math.max(
        this.zone.leftWallX + 0.45,
        Math.min(this.zone.leftWallX + this.zone.width - 0.45, point.x)
      );
      const wallZ = this.zone.backZ + 0.06 + layerOffset;
      mesh.position.set(clampedX, clampedY, wallZ);
      this.particles.spawnHearts(clampedX, clampedY + 0.25, wallZ + 0.15, 2);
    }

    this.scene.add(mesh);
    pixelAudio.playSticker();
    this.callbacks.onStickerPlaced?.(def.id);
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
    this.callbacks.onDiscovery?.(def.id);
    pixelAudio.playClick();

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
      this.particles.spawnHearts(this.minchu.x, 1.35, this.minchu.z, 4);
      pixelAudio.playPurr();
      this.callbacks.onDiscovery?.('minchu');
      achievementStore.recordMinchuPet();
      this.callbacks.onDialogue('Minchu', line, true, 'sparkle');
      return;
    }
    const def = this.zone.interactables.find((i) => i.id === id);
    if (def) {
      this.triggerInteractable(def);
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.player.clearKeys();
  };

  private handleContextRestored = () => {
    if (this.disposed) return;
    this.contextLost = false;
    this.lastTime = performance.now();
    this.warmUpGpu();
  };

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

    // Spacebar playful hop while roaming (never when dialogue/UI control owns Space)
    if (
      e.code === 'Space' &&
      !document.querySelector('dialog[open]') &&
      !document.querySelector('[data-dialogue-state="ready"]') &&
      !(
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, select, summary, [role="button"], [contenteditable]')
      )
    ) {
      e.preventDefault();
      this.player.triggerHop();
      pixelAudio.playClick();
      return;
    }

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
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  /**
   * Tests whether the exact texel under a Three.js raycast hit is opaque (alpha >= 128),
   * accounting for animated SpriteSheetAnimator UV offset/repeat. Transparent corners on
   * rectangular sprite planes let hover & clicks pass cleanly to objects visibly behind them.
   */
  private isHitPixelOpaque(hit: THREE.Intersection): boolean {
    const mesh = hit.object as THREE.Mesh;
    const mat = mesh.material;
    const singleMat = Array.isArray(mat) ? mat[0] : mat;
    const map = (singleMat as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | undefined)?.map;
    if (!map || !hit.uv) return true;

    const img = map.image as
      | HTMLImageElement
      | HTMLCanvasElement
      | ImageBitmap
      | undefined;
    if (!img) return true;

    const w =
      'naturalWidth' in img && img.naturalWidth > 0
        ? img.naturalWidth
        : 'width' in img
          ? img.width
          : 0;
    const h =
      'naturalHeight' in img && img.naturalHeight > 0
        ? img.naturalHeight
        : 'height' in img
          ? img.height
          : 0;
    if (w <= 0 || h <= 0) return true;

    let mask = this.spriteAlphaCache.get(img);
    if (!mask) {
      try {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return true;
        ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        const alpha = new Uint8Array(w * h);
        for (let i = 0; i < alpha.length; i++) {
          alpha[i] = rgba[i * 4 + 3];
        }
        mask = { w, h, alpha };
        this.spriteAlphaCache.set(img, mask);
      } catch {
        return true;
      }
    }

    const u = ((map.offset.x + hit.uv.x * map.repeat.x) % 1 + 1) % 1;
    const v = ((map.offset.y + hit.uv.y * map.repeat.y) % 1 + 1) % 1;
    const px = Math.min(mask.w - 1, Math.max(0, Math.floor(u * mask.w)));
    const py = Math.min(
      mask.h - 1,
      Math.max(0, Math.floor((map.flipY ? 1 - v : v) * mask.h))
    );
    return mask.alpha[py * mask.w + px] >= 128;
  }

  /**
   * Unified front-to-back depth-sorted & pixel-alpha-accurate picker across ALL scene props,
   * hidden micro-toys, Minchu, and solid furniture blockers. Guarantees closer opaque objects
   * (like pothos-plant, tablet-clutter, red-armchair) always beat interactables behind them
   * (like sliding-glass-door or main-desk) on both desktop hover/click and mobile touch.
   */
  private pickSceneTargetUnderPointer():
    | { kind: 'interactable'; id: string }
    | { kind: 'hiddenToy'; id: string }
    | { kind: 'blocker' }
    | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      const mat = (hit.object as THREE.Mesh).material;
      const firstMat = Array.isArray(mat) ? mat[0] : mat;
      const opacity = (firstMat as THREE.MeshStandardMaterial | undefined)?.opacity ?? 1;
      // Faded foreground furniture (player behind armchair/lap-table) lets hover & clicks pass through
      if (opacity <= 0.75) continue;

      const interactableId = hit.object.userData?.interactableId as string | undefined;
      const hiddenToyId = hit.object.userData?.hiddenToyId as string | undefined;

      // Minchu's Cairo frame has transparent upper headroom (heart/zZz icon space)
      if (interactableId === 'minchu' && hit.uv && hit.uv.y > MINCHU_CLICK_HEADROOM_UV_Y) {
        continue;
      }

      // Skip transparent corners/margins on sprite planes so objects visibly behind stay reachable
      if (!this.isHitPixelOpaque(hit)) {
        continue;
      }

      if (interactableId) {
        return { kind: 'interactable', id: interactableId };
      }
      if (hiddenToyId) {
        return { kind: 'hiddenToy', id: hiddenToyId };
      }
      // Solid opaque non-interactable prop (e.g. holiday-side-table, beige-speaker-pens, lap-table)
      // stops rays from bleeding through onto interactables behind them.
      return { kind: 'blocker' };
    }

    // Only treat the floating [E] badge as clickable when no opaque prop/toy is directly under the pointer
    if (this.interactBadge.visible && this.badgeOwnerId) {
      const badgeHits = this.raycaster.intersectObject(this.interactBadge, false);
      if (badgeHits.length > 0) {
        return { kind: 'interactable', id: this.badgeOwnerId };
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

    // When holding a sticker, show copy cursor over left/right wall zones
    if (this.activeSticker) {
      const wallHit = this.pickStickerWallHit();
      this.hoveredInteractableId = null;
      this.renderer.domElement.style.cursor = wallHit ? 'copy' : 'crosshair';
      return;
    }

    const target = this.pickSceneTargetUnderPointer();
    if (target?.kind === 'interactable') {
      this.hoveredInteractableId = target.id;
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      // Hidden micro-toys and blockers show ZERO [E] badge, ZERO hover glow, and ZERO pointer cursor
      this.hoveredInteractableId = null;
      this.renderer.domElement.style.cursor = 'crosshair';
    }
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

    // 0. If holding a sticker from inventory, clicking the left or right side wall sticks it up!
    if (this.activeSticker) {
      const wallHit = this.pickStickerWallHit();
      if (wallHit) {
        this.placeStickerOnWall(wallHit.side, wallHit.point);
        return;
      }
    }

    // 1. Unified depth-sorted, pixel-alpha-accurate pick across interactables, hidden toys, and blockers
    const target = this.pickSceneTargetUnderPointer();
    if (target?.kind === 'interactable') {
      this.walkToInteractable(target.id);
      return;
    }
    if (target?.kind === 'hiddenToy') {
      this.pendingInteractionTarget = null;
      this.handleHiddenToyClick(target.id);
      return;
    }
    if (target?.kind === 'blocker') {
      // Clicked solid non-interactable furniture (e.g. holiday table) — do not bleed through to wall behind!
      this.pendingInteractionTarget = null;
      return;
    }

    // 2. Clicked empty floor -> cancel any pending interaction and walk to floor tile
    this.pendingInteractionTarget = null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const floorHits = this.raycaster.intersectObject(this.floorPlane, false);
    if (floorHits.length > 0) {
      const pt = floorHits[0].point;
      this.particles.spawnClickRipple(pt.x, pt.z);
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
    if (this.paused || this.contextLost) return;

    this.elapsed += dt;

    this.player.update(dt, this.paused);
    this.minchu.update(dt, this.player.x, this.player.z);

    // Update smooth continuous Time-of-Day lighting, window sky, and curtain sunlight shaft
    const tod = this.timeOfDay.update(dt);
    if (tod.phase !== this.lastReportedPhase) {
      this.lastReportedPhase = tod.phase;
      this.callbacks.onTimePhaseChange?.(tod.phase);
      if (this.curtainOpen) {
        achievementStore.recordCurtainPhase(tod.phase);
      }
    }
    if (!this.introState) {
      this.ambientLight.color.copy(tod.ambientColor);
      this.ambientLight.intensity = tod.ambientIntensity;
      this.overheadLight.color.copy(tod.dirColor);
      this.overheadLight.intensity = tod.dirIntensity;
      this.overheadLight.position.x = tod.dirX;
    }
    if (this.curtainOpen && this.elapsed - this.lastSkyRenderTime > 0.35) {
      this.lastSkyRenderTime = this.elapsed;
      this.redrawWindowSky();
    }
    this.updateWindowSunlight(dt);

    // Update 3D rolling yarn ball (Yato kicks/bounces + Minchu playful batting)
    this.yarnBall.update(
      dt,
      this.player.x,
      this.player.z,
      this.player.currentSpeed,
      this.minchu.x,
      this.minchu.z,
      this.minchu.state !== 'SLEEPING',
      () => pixelAudio.playBounce(),
      () => achievementStore.recordYarnKick()
    );

    // Sprint dust puffs & Minchu sleep zZz particles
    if (this.player.isSprinting) {
      this.sprintPuffTimer += dt;
      if (this.sprintPuffTimer >= 0.14) {
        this.sprintPuffTimer = 0;
        this.particles.spawnDustPuff(this.player.x, this.player.z, this.player.facingLeft ? -1 : 1);
      }
    }
    if (this.minchu.state === 'SLEEPING') {
      this.sleepZzzTimer += dt;
      if (this.sleepZzzTimer >= 1.85) {
        this.sleepZzzTimer = 0;
        this.particles.spawnZzz(this.minchu.x, 0.95, this.minchu.z);
      }
    }
    const moteAnchors: Array<{ x: number; y: number; z: number }> = [
      { x: -2.25, y: 2.5, z: -1.6 },
    ];
    if (this.curtainOpen && this.curtainPropEntry) {
      moteAnchors.push({
        x: this.curtainPropEntry.baseX + tod.sunShiftX * 0.45,
        y: 2.75,
        z: this.curtainPropEntry.baseZ + tod.sunReachZ * 0.48,
      });
    }
    this.particles.update(dt, moteAnchors);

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
      if (p.animator && p.animSpeedScale > 0) {
        p.animator.update(dt * p.animSpeedScale);
      }
      if (p.burstSwayTimer > 0) {
        p.burstSwayTimer = Math.max(0, p.burstSwayTimer - dt);
      }
      if (p.swayAmp && p.swaySpeed) {
        const extra = p.burstSwayTimer > 0 ? Math.sin(this.elapsed * 18) * 0.055 * p.burstSwayTimer : 0;
        p.mesh.position.x = p.baseX + Math.sin(this.elapsed * p.swaySpeed) * p.swayAmp + extra;
      }

      if (p.glow) {
        p.glow.light.intensity =
          p.glow.baseIntensity *
          this.introLightScale *
          tod.glowBoost *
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
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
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
    this.yarnBall.dispose();
    this.particles.dispose();
    this.windowSkyTex?.dispose();
    this.sunFloorPatchTex?.dispose();
    for (const stTex of this.placedStickerTextures) stTex.dispose();
    this.placedStickerTextures.length = 0;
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
