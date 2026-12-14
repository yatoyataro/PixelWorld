import * as THREE from 'three';
import { PPU, type InteractableDef, type ModalType, type ZoneDefinition } from '../data/zones';
import type { PortraitMood } from './playerAtlas';
import { BEDROOM_ZONE } from './zones/bedroomZone';
import { getZoneById } from './zones/zoneRegistry';
import { SpriteSheetAnimator, loadPixelTexture, disposeUnmanagedTexture } from './pixelTexture';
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

  private readonly player: PlayerController;
  private readonly minchu: MinchuAI;
  private readonly props: AnimatedPropEntry[] = [];
  private readonly clickableMeshes: THREE.Object3D[] = [];
  private readonly floorPlane: THREE.Mesh;
  private readonly interactBadge: THREE.Mesh;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private paused = false;
  private hoveredInteractableId: string | null = null;
  private activeInteractableId: string | null = null;
  private badgeOwnerId: string | null = null;
  private pendingInteractionTarget: string | null = null;
  private lastInteractedPos: { x: number; z: number } | null = null;
  private pointerDownPos: { x: number; y: number } | null = null;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, zone: ZoneDefinition = BEDROOM_ZONE) {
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
    this.camera = new THREE.PerspectiveCamera(this.computeResponsiveFov(aspect), aspect, 0.1, 80);
    this.camera.position.set(0, zone.camera.y, zone.camera.z);
    this.camera.lookAt(0, zone.camera.lookY, -1.2);

    // Room-level lighting is zone-owned data (falls back to cozy studio defaults).
    const lighting = this.zone.lighting ?? {
      ambient: { color: '#fff4e8', intensity: 2.45 },
      directional: { color: '#ffe9cc', intensity: 0.85, position: [-1.5, 9.5, 6.5] as const },
    };
    const ambient = new THREE.AmbientLight(lighting.ambient.color, lighting.ambient.intensity);
    this.scene.add(ambient);

    const overhead = new THREE.DirectionalLight(
      lighting.directional.color,
      lighting.directional.intensity
    );
    overhead.position.set(...lighting.directional.position);
    this.scene.add(overhead);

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

    window.addEventListener('resize', this.handleResize);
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

  private computeResponsiveFov(aspect: number): number {
    // Slightly widen FOV on narrow tablet/phone viewports so the room & floor stay comfortably framed
    if (aspect < 0.75) return Math.min(46, this.zone.camera.fov + 11);
    if (aspect < 1.15) return Math.min(42, this.zone.camera.fov + 6);
    return this.zone.camera.fov;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.player.clearKeys();
      this.pendingInteractionTarget = null;
    }
  }

  setVirtualStick(x: number, y: number) {
    if (this.paused) return;
    if (Math.abs(x) > 0.14 || Math.abs(y) > 0.25) {
      this.pendingInteractionTarget = null;
    }
    this.player.setVirtualStick(x, y);
  }

  triggerActiveInteract() {
    if (this.paused || !this.activeInteractableId) return;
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
        this.scene.add(backingMesh);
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
    if (this.paused) return;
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
    if (this.paused) {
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
    if (!e.isPrimary || e.button !== 0 || this.paused) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    // Strictly accept primary button (left-click / primary touch) ONLY
    if (!e.isPrimary || e.button !== 0 || this.paused || !this.pointerDownPos) {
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
    this.camera.aspect = aspect;
    this.camera.fov = this.computeResponsiveFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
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
    if (badgeTarget && !this.paused) {
      this.badgeOwnerId = badgeTarget.id;
      this.interactBadge.visible = true;
      const bob = Math.sin(this.elapsed * 5.2) * 0.065;
      this.interactBadge.position.set(badgeTarget.x, badgeTarget.badgeY + bob, badgeTarget.z + 0.22);
    } else {
      this.badgeOwnerId = null;
      this.interactBadge.visible = false;
    }

    const { parallaxFactor, minX, maxX, y, z, lookY } = this.zone.camera;
    const targetCamX = Math.max(minX, Math.min(maxX, this.player.x * parallaxFactor));
    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 4.5);
    this.camera.position.y = y;
    this.camera.position.z = z;
    this.camera.lookAt(this.camera.position.x * 0.72, lookY, -1.2);

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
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
