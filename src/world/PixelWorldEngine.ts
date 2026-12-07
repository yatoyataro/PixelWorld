import * as THREE from 'three';
import type { InteractableDef, ModalType, ZoneDefinition } from '../data/zones';
import type { PortraitMood } from './playerAtlas';
import { BEDROOM_ZONE, PPU } from './zones/bedroomZone';
import { SpriteSheetAnimator, loadPixelTexture } from './pixelTexture';
import { PlayerController } from './entities/PlayerController';
import { MinchuAI } from './entities/MinchuAI';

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
}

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
  private readonly monitorLight: THREE.PointLight;
  private readonly pcGlowLight: THREE.PointLight;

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

    const ambient = new THREE.AmbientLight('#fff4e8', 2.45);
    this.scene.add(ambient);

    const overhead = new THREE.DirectionalLight('#ffe9cc', 0.85);
    overhead.position.set(-1.5, 9.5, 6.5);
    this.scene.add(overhead);

    this.monitorLight = new THREE.PointLight('#5ce1e6', 2.1, 6.2, 1.6);
    this.monitorLight.position.set(0.22, 2.95, -1.2);
    this.scene.add(this.monitorLight);

    this.pcGlowLight = new THREE.PointLight('#ff8a3d', 1.15, 4.4, 1.8);
    this.pcGlowLight.position.set(2.75, 1.35, -1.2);
    this.scene.add(this.pcGlowLight);

    this.floorPlane = this.buildRoomArchitecture();
    this.buildSpriteProps();

    // Compact, crisp floating [E] badge (never intercepts clicks meant for props behind it)
    const badgeTex = loadPixelTexture('./assets/sprites/ui/interact-badge.png');
    const badgeMat = new THREE.MeshBasicMaterial({
      map: badgeTex,
      alphaTest: 0.5,
      depthTest: false,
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

    this.minchu = new MinchuAI();
    this.scene.add(this.minchu.group);
    this.clickableMeshes.push(this.minchu.mesh);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('auxclick', this.handleAuxClick);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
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
      const dist = Math.hypot(this.player.x - this.minchu.x, this.player.z - this.minchu.z);
      if (dist <= 2.15) {
        this.pendingInteractionTarget = null;
        this.triggerById('minchu');
      } else {
        const approachX = this.minchu.x + (this.player.x < this.minchu.x ? -1.05 : 1.05);
        this.player.walkTo(approachX, this.minchu.z, () => {
          if (this.pendingInteractionTarget === 'minchu') {
            this.pendingInteractionTarget = null;
            this.triggerById('minchu');
          }
        });
      }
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
    const { width, height, depth, backZ } = this.zone;
    const leftEdge = -9.6;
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
      }

      if (
        def.y === 0 &&
        def.id !== 'sliding-glass-door' &&
        def.id !== 'wall-outlet-stickers'
      ) {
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
      const offsetX = this.minchu.x >= this.player.x ? 0.38 : -0.38;
      best = {
        id: 'minchu',
        label: 'Minchu',
        actionHint: 'Pet Minchu',
        x: this.minchu.x + offsetX,
        badgeY: 1.48,
        z: this.minchu.z,
        dist: catDist,
      };
    }

    return best;
  }

  private triggerInteractable(def: InteractableDef) {
    this.player.triggerInteract(def.x, def.z, false);
    this.lastInteractedPos = { x: this.player.x, z: this.player.z };
    this.callbacks.onDialogue('Yato', def.dialogue, false, moodForInteractable(def.id));
    if (def.modal) {
      this.callbacks.onOpenModal(def.modal);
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
      const id = hit.object.userData?.interactableId as string | undefined;
      if (!id) continue;
      // Minchu's 32x24 frame has transparent space in the upper ~32% (for heart/zZz icons)
      if (id === 'minchu' && hit.uv && hit.uv.y > 0.68) {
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
    if (dragDist > 14) return; // ignore accidental drags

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
    this.elapsed += dt;

    this.player.update(dt, this.paused);
    this.minchu.update(dt);

    if (this.lastInteractedPos && !this.paused) {
      const movedDist = Math.hypot(
        this.player.x - this.lastInteractedPos.x,
        this.player.z - this.lastInteractedPos.z
      );
      if (movedDist > 1.55) {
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

    this.monitorLight.intensity = 1.95 + Math.sin(this.elapsed * 3.2) * 0.22;
    this.pcGlowLight.intensity = 1.05 + Math.sin(this.elapsed * 5.4) * 0.14;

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
        ? { id: 'minchu', x: this.minchu.x + 0.38, badgeY: 1.48, z: this.minchu.z }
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
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('auxclick', this.handleAuxClick);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
