import * as THREE from 'three';
import {
  SpriteSheetAnimator,
  loadPixelTexture,
  isPixelTextureReady,
  onPixelTextureReady,
} from '../pixelTexture';
import { PPU } from '../../data/zones';

const MINCHU_SHEET_URL = './assets/sprites/minchu/minchu-sheet.png';

export type MinchuState =
  | 'IDLE'
  | 'WALKING'
  | 'SITTING'
  | 'SLEEPING'
  | 'GROOMING'
  | 'STRETCHING'
  | 'PLAYING'
  | 'HAPPY';

const MINCHU_LINES = [
  'Minchu purrs loudly and headbutts your ankle! *mrrp~*',
  'Minchu blinks her big amber eyes slowly at you. (That means she approves of your code!)',
  'Minchu loafs contentedly on the cool ceramic tiles. *purrrr...*',
  'Minchu tilts her ears toward the sliding glass door — checking on her favorite rice-cooker hideout.',
  'Minchu lets you pet behind her ears and flicks her tiny bobtail happily! ♥',
];

// Cairo sprite: native 192x224 frames shown in a 24x28 px (÷8) logical mesh —
// the art's full color depth and anti-aliasing are preserved (linear+mipmap
// sampling handles the minification; see loadPixelTexture `smooth`). The
// source ground line sits at native y=216 in every frame of all 6 rows
// (asserted by scripts/convert-minchu-cairo.mjs), so exactly 1px of the
// logical frame sits below the paws. Shifting mesh Y down anchors paws
// firmly onto y = 0 floor tiles in every state: idle content 16x22 px,
// walk 19x16, sleep 19x12 (lying flat), play 18x25 (jumping).
const MINCHU_PAW_MARGIN_PX = 1.0;

/**
 * Click-through headroom for Minchu's sprite: raycast hits above this UV Y are
 * ignored so clicks pass cleanly to props behind her. Sized to the Cairo
 * front-idle art, whose head top sits at native y=40/224 → UV 0.82; anything
 * above 0.80 is empty sky reserved for floating heart/zZz icons. The play row
 * reaches higher (y=13) while jumping, so its topmost sliver is click-through
 * — an accepted tradeoff for one simple constant.
 * Owned here (with the sprite) instead of hardcoded in the engine.
 */
export const MINCHU_CLICK_HEADROOM_UV_Y = 0.80;

/**
 * [E] badge anchor, consumed by the engine: exactly centered on the cat
 * (x = her position), floating just clear of her head — sprite top edge above
 * the floor (mesh height minus the below-paw margin) plus half the engine's
 * 0.43u badge plane and a small breathing gap. Being a real depth-tested mesh
 * anchor, the badge occludes behind whoever stands in front of it.
 */
export const MINCHU_BADGE_Y = (28 - MINCHU_PAW_MARGIN_PX) / PPU + 0.31;

// =============================================================================
// Behavior model — calibrated against real cat time-budget research
// (PMC10814636, Eckstein & Hart): domestic cats sleep/rest 50-70% of a 24h
// day (experimental cats measured at 69-71%), spend 30-50% of their WAKING
// hours grooming, patrol in short activity bouts, stretch on waking from deep
// sleep, and end zoomies by collapsing into a nap. Bouts below are compressed
// from hours to seconds so the simulation stays watchable while keeping the
// same sleep-dominant shape (~69% of wall time asleep in steady state).
// =============================================================================
const SLEEP_BOUT_S: [number, number] = [14, 36]; // long naps, often back-to-back
const SLEEP_BOUT_FAVORITE_S: [number, number] = [22, 44]; // cats sleep longer in a trusted spot
/**
 * Minchu's favorite napping corners (room coordinates): in front of the pink
 * stand fan, snuggled against the red armchair's right side, and the open
 * floor at the far right of the room. She still naps wherever she happens to
 * be — decideSleep() just sends her to these corners most of the time.
 */
const FAVORITE_NAP_SPOTS: Array<[number, number]> = [
  [-8.2, -0.55], // in front of the stand fan
  [2.0, 0.95], // beside the red armchair
  [9.7, 0.2], // far right of the room
];
const FAVORITE_NEAR_DIST = 0.7;
const SIT_BOUT_S: [number, number] = [5, 12];
const GROOM_BOUT_S: [number, number] = [3.5, 9]; // 30-50% of waking hours, in short frequent bouts
const IDLE_BOUT_S: [number, number] = [2, 4];
const PLAY_BOUT_S: [number, number] = [2.2, 4]; // zoomies are brief
const WAKE_STRETCH_S = 1.9;
const HAPPY_S = 2.4;
const PET_WAKE_CHANCE_PER_S = 0.3; // sleeping cat wakes when you stand close
const PLAYER_NEAR_DIST = 1.15; // "you're in my space" radius
const WALK_TOWARD_PLAYER_CHANCE = 0.2; // cats shadow their favourite human

function randRange([lo, hi]: [number, number]): number {
  return lo + Math.random() * (hi - lo);
}

/**
 * Picks the next state from weighted real-cat transition tables.
 * Sleep is intentionally the gravitational well: most bouts end in a nap,
 * which is what makes the rhythm read "cat" instead of "robot".
 */
function pickAfterWalk(): MinchuState {
  const r = Math.random();
  if (r < 0.38) return 'SLEEPING';
  if (r < 0.62) return 'SITTING';
  if (r < 0.8) return 'GROOMING';
  if (r < 0.92) return 'IDLE';
  return 'PLAYING';
}

function pickAfterSit(): MinchuState {
  const r = Math.random();
  if (r < 0.42) return 'SLEEPING';
  if (r < 0.64) return 'WALKING';
  if (r < 0.8) return 'GROOMING';
  if (r < 0.9) return 'IDLE';
  if (r < 0.95) return 'PLAYING';
  return 'SITTING'; // re-settle, deeper this time
}

function pickAfterGroom(): MinchuState {
  const r = Math.random();
  if (r < 0.35) return 'SITTING';
  if (r < 0.6) return 'SLEEPING';
  if (r < 0.82) return 'WALKING';
  if (r < 0.92) return 'IDLE';
  return 'PLAYING';
}

function pickAfterIdle(): MinchuState {
  const r = Math.random();
  if (r < 0.45) return 'WALKING';
  if (r < 0.7) return 'SLEEPING';
  if (r < 0.85) return 'SITTING';
  if (r < 0.95) return 'GROOMING';
  return 'PLAYING';
}

function pickAfterPlay(): MinchuState {
  const r = Math.random();
  if (r < 0.5) return 'SLEEPING'; // zoomies end in a collapse nap
  if (r < 0.8) return 'GROOMING';
  return 'SITTING';
}

function pickAfterWake(): MinchuState {
  const r = Math.random();
  if (r < 0.42) return 'WALKING'; // cats patrol right after a nap
  if (r < 0.72) return 'GROOMING';
  return 'SITTING';
}

export class MinchuAI {
  readonly group: THREE.Group;
  readonly mesh: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly animator: SpriteSheetAnimator;
  private unsubSheetReady?: () => void;

  // Start awake & alert near her armchair corner for a lively first impression!
  x = 2.0;
  z = 0.95;
  state: MinchuState = 'IDLE';
  private facingLeft = false;
  private stateTimer = 4.5;
  private stateElapsed = 0;
  private pendingHappy = false;
  private pendingNapWalk = false; // walking to a favorite corner before a nap
  private postPetRelocate = false; // petted cat must wander off before settling
  private bowlVisitCallback: (() => void) | null = null;
  private targetX = 2.0;
  private targetZ = 0.95;
  private lastPlayerX = 0;
  private lastPlayerZ = 0;
  private lineCursor = 0;

  // Derived from the active zone's walkBounds so Minchu never walks past a shrunk wall.
  private readonly roamMinX: number;
  private readonly roamMaxX: number;
  private readonly roamMinZ: number;
  private readonly roamMaxZ: number;
  private readonly zRef: number;
  private readonly cameraZ: number;
  private readonly walkSpeed = 1.55;

  constructor(walkBounds?: { minX: number; maxX: number; depthLanes?: number[] }, cameraZ = 15.2) {
    this.roamMinX = walkBounds?.minX ?? -8.25;
    this.roamMaxX = walkBounds?.maxX ?? 10.0;
    const lanes = walkBounds?.depthLanes;
    this.roamMinZ = lanes?.length ? Math.min(...lanes) - 0.25 : -1.2;
    this.roamMaxZ = lanes?.length ? Math.max(...lanes) - 0.2 : 2.35;
    this.zRef = lanes?.length ? lanes[Math.floor(lanes.length / 2)] : 0.55;
    this.cameraZ = cameraZ;
    // Cairo sheet: 8 cols x 6 rows of 192x224 native frames (converted and
    // ground-line-verified by scripts/convert-minchu-cairo.mjs). Rows 1 and 2
    // are dedicated hand-drawn left/right walk cycles (not mirrors), so facing
    // is clip-switched instead of UV-flipped. Row 4 (sleep) is split: frames
    // 0-4 are curled sleep poses, 5-7 are the wake-up stretch sequence, so
    // napping never accidentally loops a stretch (frames measured: curled
    // content height 89-97px vs stretch 115-158px).
    this.animator = new SpriteSheetAnimator(
      MINCHU_SHEET_URL,
      8,
      6,
      {
        idle: { row: 0, frames: 8, durations: [160, 160, 160, 160, 160, 160, 160, 160], loop: true },
        loaf: { row: 0, frames: 8, durations: [420, 420, 420, 420, 420, 420, 420, 420], loop: true },
        walkRight: { row: 1, frames: 8, durations: [100, 100, 100, 100, 100, 100, 100, 100], loop: true },
        walkLeft: { row: 2, frames: 8, durations: [100, 100, 100, 100, 100, 100, 100, 100], loop: true },
        groom: { row: 3, frames: 8, durations: [220, 220, 220, 220, 220, 220, 220, 220], loop: true },
        sleep: {
          // Cols 1-4 are curled closed-eye sleep poses (col 0 has wide-open eyes).
          row: 4,
          start: 1,
          frames: 4,
          durations: [1600, 1500, 1700, 1600],
          loop: true,
        },
        wake: { row: 4, start: 4, frames: 4, durations: [520, 430, 430, 500], loop: false },
        // Play cycles strictly the cohesive paw-swat/belly-roll frames (cols 4-6) instead of strobing all 8 poses.
        play: { row: 5, start: 4, frames: 3, durations: [210, 230, 230], loop: true },
        // Happy loops the closed-eye smiling purr frames (Row 0 cols 5-7).
        happy: { row: 0, start: 5, frames: 3, durations: [240, 260, 320], loop: true },
      },
      'idle',
      { smooth: true } // hi-res AA art: linear sampling + mipmaps (see loadPixelTexture)
    );

    const w = 24 / PPU;
    const h = 28 / PPU;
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
    this.mesh.visible = isPixelTextureReady(MINCHU_SHEET_URL);
    if (!this.mesh.visible) {
      this.unsubSheetReady = onPixelTextureReady(MINCHU_SHEET_URL, () => {
        this.mesh.visible = true;
      });
    }

    const shadowTex = loadPixelTexture('./assets/sprites/ui/shadow-ellipse.png');
    // Scaled to the Cairo cat's standing footprint (~1.2 world units wide).
    const shadowGeo = new THREE.PlaneGeometry(0.6, 0.22);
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

  /** Summons Minchu to trot over to her cat bowl (far right of room) and celebrate! */
  summonToBowl(bowlX: number, bowlZ: number, onArrive?: () => void) {
    this.pendingNapWalk = false;
    this.postPetRelocate = false;
    this.pendingHappy = false;
    this.bowlVisitCallback = onArrive ?? null;
    this.state = 'WALKING';
    this.stateElapsed = 0;
    this.targetX = clamp(bowlX - 0.65, this.roamMinX, this.roamMaxX);
    this.targetZ = clamp(bowlZ + 0.55, this.roamMinZ, this.roamMaxZ);
    const travel = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
    this.stateTimer = clamp(travel / this.walkSpeed + 2.5, 4, 18);
    if (Math.abs(this.targetX - this.x) > 0.05) {
      this.facingLeft = this.targetX < this.x;
    }
    this.animator.play(this.facingLeft ? 'walkLeft' : 'walkRight', true);
  }

  pet(): string {
    this.pendingNapWalk = false; // any in-flight nap trip is superseded
    if (this.state === 'SLEEPING') {
      // A woken cat stretches first, THEN celebrates the attention.
      this.pendingHappy = true;
      this.enterState('STRETCHING', WAKE_STRETCH_S);
      this.animator.play('wake', true);
    } else {
      this.pendingHappy = false;
      this.enterState('HAPPY', HAPPY_S);
      this.animator.play('happy', true);
    }
    const line = MINCHU_LINES[this.lineCursor % MINCHU_LINES.length];
    this.lineCursor += 1;
    return line;
  }

  /**
   * @param playerX/playerZ live player position — lets the cat shadow the
   *        human it likes and wake up when someone steps into nap space.
   */
  update(dt: number, playerX = this.x, playerZ = this.z) {
    this.lastPlayerX = playerX;
    this.lastPlayerZ = playerZ;
    this.stateTimer -= dt;
    this.stateElapsed += dt;

    if (this.state === 'WALKING') {
      const dx = this.targetX - this.x;
      const dz = this.targetZ - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.1 || this.stateTimer <= 0) {
        if (this.bowlVisitCallback) {
          const cb = this.bowlVisitCallback;
          this.bowlVisitCallback = null;
          this.enterState('HAPPY', 3.0);
          cb();
        } else if (this.pendingNapWalk) {
          // Reached (or ran out of budget en route to) the chosen corner: nap here.
          this.pendingNapWalk = false;
          this.enterState('SLEEPING');
        } else if (this.postPetRelocate) {
          // Post-pet relocation resolved: settle into a nap or keep patrolling.
          this.postPetRelocate = false;
          this.enterState(Math.random() < 0.55 ? 'SLEEPING' : 'WALKING');
        } else {
          this.enterNextState(pickAfterWalk());
        }
      } else {
        const vx = (dx / dist) * this.walkSpeed * dt;
        const vz = (dz / dist) * this.walkSpeed * dt;
        this.x += vx;
        this.z += vz;
        if (Math.abs(dx) > 0.05) {
          const wantLeft = dx < 0;
          if (wantLeft !== this.facingLeft) {
            this.facingLeft = wantLeft;
            // Dedicated left/right art: switch clips but keep the stride
            // phase so mid-walk turns don't reset the gait.
            this.animator.play(wantLeft ? 'walkLeft' : 'walkRight', false, { preservePhase: true });
          }
        }
      }
    } else if (this.state === 'SLEEPING') {
      // Cats wake when a familiar human lingers this close.
      const playerDist = Math.hypot(playerX - this.x, playerZ - this.z);
      if (
        playerDist < PLAYER_NEAR_DIST &&
        this.stateElapsed > 6 &&
        Math.random() < PET_WAKE_CHANCE_PER_S * dt
      ) {
        this.wakeUp();
      } else if (this.stateTimer <= 0) {
        this.wakeUp();
      }
    } else if (this.stateTimer <= 0) {
      this.endBout();
    }

    this.animator.update(dt);
    // Match PlayerController's subtle ~13% Z-depth scaling curve so Minchu stays proportionate across lanes
    const span = Math.max(0.001, this.roamMaxZ - this.roamMinZ);
    const rawScaleAt = (zv: number) => {
      const t = clamp((zv - this.roamMinZ) / span, 0, 1);
      return (1 + 0.13 * t) * ((this.cameraZ - zv) / (this.cameraZ - this.roamMinZ));
    };
    const zScale = rawScaleAt(this.z) / rawScaleAt(this.zRef);
    this.group.scale.set(zScale, zScale, 1);
    this.group.position.set(this.x, 0, this.z);
  }

  /** Nap over: usually a big wake-up stretch (70%), sometimes a direct rise. */
  private wakeUp() {
    if (Math.random() < 0.7) {
      this.enterState('STRETCHING', WAKE_STRETCH_S);
      this.animator.play('wake', true);
    } else {
      this.enterState(pickAfterWake());
    }
  }

  /** Non-walk bout finished — consult that state's transition table. */
  private endBout() {
    switch (this.state) {
      case 'SITTING':
        this.enterNextState(pickAfterSit());
        break;
      case 'GROOMING':
        this.enterNextState(pickAfterGroom());
        break;
      case 'IDLE':
        this.enterNextState(pickAfterIdle());
        break;
      case 'PLAYING':
        this.enterNextState(pickAfterPlay());
        break;
      case 'HAPPY':
        // A petted cat always wanders off once the affection animation ends:
        // usually straight to a favorite napping corner, sometimes a plain
        // patrol whose endpoint decides sleep vs more walking (see update()).
        this.postPetRelocate = true;
        this.enterState('WALKING');
        break;
      case 'STRETCHING':
        if (this.pendingHappy) {
          this.pendingHappy = false;
          this.enterState('HAPPY', HAPPY_S);
          this.animator.play('happy', true);
          return;
        }
        this.enterNextState(pickAfterWake());
        break;
      default:
        this.enterNextState(pickAfterIdle());
    }
  }

  /** Transition-table result router: sleep decisions get favorite-corner treatment. */
  private enterNextState(state: MinchuState) {
    if (state === 'SLEEPING') {
      // Real cats travel to a trusted spot before curling up — but she still
      // naps right where she is 40% of the time (and always once already at
      // a favorite corner).
      if (!this.isAtFavoriteSpot() && Math.random() < 0.6) {
        this.pendingNapWalk = true;
        this.enterState('WALKING');
      } else {
        this.enterState('SLEEPING');
      }
    } else {
      this.enterState(state);
    }
  }

  private isAtFavoriteSpot(): boolean {
    return FAVORITE_NAP_SPOTS.some(
      ([sx, sz]) => Math.hypot(this.x - sx, this.z - sz) < FAVORITE_NEAR_DIST
    );
  }

  private enterState(state: MinchuState, explicitDuration?: number) {
    this.state = state;
    this.stateElapsed = 0;
    switch (state) {
      case 'SLEEPING':
        this.stateTimer = randRange(
          this.isAtFavoriteSpot() ? SLEEP_BOUT_FAVORITE_S : SLEEP_BOUT_S
        );
        this.animator.play('sleep', true);
        break;
      case 'SITTING':
        this.stateTimer = explicitDuration ?? randRange(SIT_BOUT_S);
        this.animator.play('loaf', true);
        break;
      case 'GROOMING':
        this.stateTimer = randRange(GROOM_BOUT_S);
        this.animator.play('groom', true);
        break;
      case 'IDLE':
        this.stateTimer = explicitDuration ?? randRange(IDLE_BOUT_S);
        this.animator.play('idle', true);
        break;
      case 'PLAYING':
        this.stateTimer = randRange(PLAY_BOUT_S);
        this.animator.play('play', true);
        break;
      case 'HAPPY':
        this.stateTimer = explicitDuration ?? HAPPY_S;
        this.animator.play('happy', true);
        break;
      case 'STRETCHING':
        this.stateTimer = explicitDuration ?? WAKE_STRETCH_S;
        this.animator.play('wake', true);
        break;
      case 'WALKING':
        this.startWalk();
        break;
    }
  }

  private startWalk() {
    const hotspots: Array<[number, number]> = [
      [-4.5, -1.05], // near cat bowl & sliding glass door
      [-5.2, 0.35],  // near bookshelf open floor
      [-8.0, 0.2],   // stand-fan corner
      [-1.1, 1.85],  // foreground open ceramic tiles
      [2.4, 0.35],   // right of armchair
      [4.8, 1.85],   // near filing cabinets foreground
      [8.8, 0.4],    // far-right open floor
      [-3.6, 2.2],   // sunlit foreground left
    ];
    const r = Math.random();
    if (this.pendingNapWalk || (this.postPetRelocate && r < 0.55)) {
      // Head for one of the favorite napping corners (jittered so repeat
      // visits don't stack her on the exact same pixel).
      const [sx, sz] = FAVORITE_NAP_SPOTS[Math.floor(Math.random() * FAVORITE_NAP_SPOTS.length)];
      this.targetX = clamp(sx + (Math.random() - 0.5) * 0.5, this.roamMinX, this.roamMaxX);
      this.targetZ = clamp(sz + (Math.random() - 0.5) * 0.3, this.roamMinZ, this.roamMaxZ);
    } else if (r < WALK_TOWARD_PLAYER_CHANCE) {
      // Shadow the human: settle just outside arm's reach, never on top of them.
      const angle = Math.random() * Math.PI * 2;
      const reach = 0.9 + Math.random() * 0.5;
      this.targetX = clamp(this.lastPlayerX + Math.cos(angle) * reach, this.roamMinX, this.roamMaxX);
      this.targetZ = clamp(this.lastPlayerZ + Math.sin(angle) * reach, this.roamMinZ, this.roamMaxZ);
    } else if (r < WALK_TOWARD_PLAYER_CHANCE + 0.5) {
      const [hx, hz] = hotspots[Math.floor(Math.random() * hotspots.length)];
      this.targetX = clamp(hx + (Math.random() - 0.5) * 0.8, this.roamMinX, this.roamMaxX);
      this.targetZ = clamp(hz + (Math.random() - 0.5) * 0.4, this.roamMinZ, this.roamMaxZ);
    } else {
      this.targetX = this.roamMinX + Math.random() * (this.roamMaxX - this.roamMinX);
      this.targetZ = this.roamMinZ + Math.random() * (this.roamMaxZ - this.roamMinZ);
    }
    // Keep roam endpoints clear of foreground red-armchair & lap-table footprints
    const inArmchair =
      this.targetX > -0.8 && this.targetX < 1.35 && this.targetZ > 0.35 && this.targetZ < 1.35;
    const inLapTable =
      this.targetX > -3.7 && this.targetX < -2.05 && this.targetZ > 0.4 && this.targetZ < 1.3;
    if (inArmchair || inLapTable) {
      this.targetZ = clamp(this.targetZ + 0.95, this.roamMinZ, this.roamMaxZ);
    }
    // Distance-scaled walk budget: cross-room hauls (fan ↔ far right ≈ 18u)
    // used to hit the old fixed 7.5s cap mid-stride and snap into the next
    // bout halfway across the room.
    const travel = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
    this.stateTimer = clamp(travel / this.walkSpeed + 1.6, 5, 16);
    if (Math.abs(this.targetX - this.x) > 0.05) {
      this.facingLeft = this.targetX < this.x;
    }
    this.animator.play(this.facingLeft ? 'walkLeft' : 'walkRight', true);
  }

  /**
   * Releases every GPU resource Minchu owns: the animator's cloned
   * minchu-sheet texture, the body mesh, and the contact shadow. The shared
   * cached shadow-ellipse original stays alive.
   */
  dispose() {
    this.unsubSheetReady?.();
    this.unsubSheetReady = undefined;
    this.animator.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.shadow.geometry.dispose();
    (this.shadow.material as THREE.Material).dispose();
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
