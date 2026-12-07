import * as THREE from 'three';
import { SpriteSheetAnimator, loadPixelTexture } from '../pixelTexture';
import { PPU } from '../zones/bedroomZone';

export type MinchuState = 'IDLE' | 'WALKING' | 'SITTING' | 'SLEEPING' | 'HAPPY';

const MINCHU_LINES = [
  'Minchu purrs loudly and headbutts your ankle! *mrrp~*',
  'Minchu blinks her big amber eyes slowly at you. (That means she approves of your code!)',
  'Minchu loafs contentedly on the cool ceramic tiles. *purrrr...*',
  'Minchu tilts her ears toward the sliding glass door — checking on her favorite rice-cooker hideout.',
  'Minchu lets you pet behind her ears and flicks her tiny bobtail happily! ♥',
];

// Minchu sprite frame (32x24) has ~2px transparent padding below her paws.
// Shifting mesh Y down anchors paws firmly onto y = 0 floor tiles.
const MINCHU_PAW_MARGIN_PX = 2.0;

export class MinchuAI {
  readonly group: THREE.Group;
  readonly mesh: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly animator: SpriteSheetAnimator;

  x = -4.05;
  z = 0.25;
  state: MinchuState = 'SITTING';
  private facingLeft = false;
  private stateTimer = 3.2;
  private targetX = -4.05;
  private targetZ = 0.25;
  private lineCursor = 0;

  private readonly roamMinX = -7.2;
  private readonly roamMaxX = 6.2;
  private readonly roamMinZ = -1.2;
  private readonly roamMaxZ = 2.35;
  private readonly walkSpeed = 1.45;

  constructor() {
    this.animator = new SpriteSheetAnimator(
      './assets/sprites/minchu/minchu-sheet.png',
      6,
      5,
      {
        idle: { row: 0, frames: 4, durations: [520, 420, 140, 460], loop: true },
        walk: { row: 1, frames: 6, durations: [120, 110, 120, 120, 110, 120], loop: true },
        sit: { row: 2, frames: 4, durations: [750, 260, 160, 580], loop: true },
        sleep: { row: 3, frames: 4, durations: [620, 620, 620, 620], loop: true },
        happy: { row: 4, frames: 4, durations: [140, 160, 160, 140], loop: true },
      },
      'sit'
    );

    const w = 32 / PPU;
    const h = 24 / PPU;
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshStandardMaterial({
      map: this.animator.texture,
      alphaTest: 0.5,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(0, h / 2 - MINCHU_PAW_MARGIN_PX / PPU, 0);
    this.mesh.userData = { interactableId: 'minchu' };

    const shadowTex = loadPixelTexture('./assets/sprites/ui/shadow-ellipse.png');
    const shadowGeo = new THREE.PlaneGeometry(0.92, 0.34);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, 0.011, 0.01);

    this.group = new THREE.Group();
    this.group.add(this.shadow);
    this.group.add(this.mesh);
    this.group.position.set(this.x, 0, this.z);
  }

  pet(): string {
    this.state = 'HAPPY';
    this.stateTimer = 2.4;
    this.animator.play('happy', true);
    const line = MINCHU_LINES[this.lineCursor % MINCHU_LINES.length];
    this.lineCursor += 1;
    return line;
  }

  update(dt: number) {
    this.stateTimer -= dt;

    if (this.state === 'WALKING') {
      const dx = this.targetX - this.x;
      const dz = this.targetZ - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1 || this.stateTimer <= 0) {
        this.transitionNextState(true);
      } else {
        const vx = (dx / dist) * this.walkSpeed * dt;
        const vz = (dz / dist) * this.walkSpeed * dt;
        this.x += vx;
        this.z += vz;
        if (Math.abs(dx) > 0.05) {
          this.facingLeft = dx < 0;
          this.animator.setFlipX(this.facingLeft);
        }
      }
    } else if (this.stateTimer <= 0) {
      this.transitionNextState(false);
    }

    this.animator.update(dt);
    this.group.position.set(this.x, 0, this.z);
  }

  private transitionNextState(justArrived: boolean) {
    const r = Math.random();
    if (justArrived) {
      if (r < 0.45) {
        this.state = 'SITTING';
        this.stateTimer = 3.5 + Math.random() * 4.0;
        this.animator.play('sit', true);
      } else if (r < 0.72) {
        this.state = 'SLEEPING';
        this.stateTimer = 5.0 + Math.random() * 5.0;
        this.animator.play('sleep', true);
      } else {
        this.state = 'IDLE';
        this.stateTimer = 2.0 + Math.random() * 2.5;
        this.animator.play('idle', true);
      }
      return;
    }

    if (r < 0.58) {
      const hotspots: Array<[number, number]> = [
        [-4.5, -1.05], // near cat bowl & sliding glass door
        [-5.2, 0.35],  // near bookshelf open floor
        [-1.1, 1.85],  // foreground open ceramic tiles
        [2.4, 0.35],   // right of armchair
        [4.8, 1.85],   // near filing cabinets foreground
        [-3.6, 2.2],   // sunlit foreground left
      ];
      if (Math.random() < 0.65) {
        const [hx, hz] = hotspots[Math.floor(Math.random() * hotspots.length)];
        this.targetX = hx + (Math.random() - 0.5) * 0.8;
        this.targetZ = hz + (Math.random() - 0.5) * 0.4;
      } else {
        this.targetX = this.roamMinX + Math.random() * (this.roamMaxX - this.roamMinX);
        this.targetZ = this.roamMinZ + Math.random() * (this.roamMaxZ - this.roamMinZ);
      }
      this.state = 'WALKING';
      this.stateTimer = 7.5;
      this.animator.play('walk', true);
    } else if (r < 0.82) {
      this.state = 'SITTING';
      this.stateTimer = 3.0 + Math.random() * 4.0;
      this.animator.play('sit', true);
    } else {
      this.state = 'SLEEPING';
      this.stateTimer = 4.5 + Math.random() * 5.0;
      this.animator.play('sleep', true);
    }
  }
}
