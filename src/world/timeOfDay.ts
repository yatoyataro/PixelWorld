import * as THREE from 'three';

export type DayPhaseLabel = 'Dawn' | 'Day' | 'Dusk' | 'Night';

export interface TimeOfDaySample {
  hour: number;
  phase: DayPhaseLabel;
  ambientColor: THREE.Color;
  ambientIntensity: number;
  dirColor: THREE.Color;
  dirIntensity: number;
  dirX: number;
  skyTop: THREE.Color;
  skyBottom: THREE.Color;
  starOpacity: number;
  shaftColor: THREE.Color;
  shaftOpacity: number;
  /** Horizontal floor throw of window sunlight (-left / +right in world units). */
  sunShiftX: number;
  /** Forward Z-depth reach of projected window light onto the floor tiles. */
  sunReachZ: number;
  /** 0 = soft diffused glow (Dawn/Dusk/Night), 1 = razor-sharp sunny day window panes. */
  sunSharpness: number;
  /** Projected 4-pane floor patch intensity. */
  floorPatchOpacity: number;
  /** Boosts monitor/PC/tablet glows softly at night so cozy RGB light shines. */
  glowBoost: number;
}

interface Keyframe {
  hour: number;
  ambientColor: number;
  ambientIntensity: number;
  dirColor: number;
  dirIntensity: number;
  dirX: number;
  skyTop: number;
  skyBottom: number;
  starOpacity: number;
  shaftColor: number;
  shaftOpacity: number;
  sunShiftX: number;
  sunReachZ: number;
  sunSharpness: number;
  floorPatchOpacity: number;
  glowBoost: number;
}

const KEYFRAMES: Keyframe[] = [
  {
    hour: 0,
    ambientColor: 0x8ea4d8,
    ambientIntensity: 1.25,
    dirColor: 0xa6c4ff,
    dirIntensity: 0.42,
    dirX: 3.5,
    skyTop: 0x070d24,
    skyBottom: 0x16254a,
    starOpacity: 1.0,
    shaftColor: 0x8cbaff,
    shaftOpacity: 0.22,
    sunShiftX: -1.45,
    sunReachZ: 3.8,
    sunSharpness: 0.22,
    floorPatchOpacity: 0.24,
    glowBoost: 1.45,
  },
  {
    hour: 5.5,
    ambientColor: 0xd9b8c8,
    ambientIntensity: 1.62,
    dirColor: 0xffc49e,
    dirIntensity: 0.62,
    dirX: 4.2,
    skyTop: 0x2c3466,
    skyBottom: 0xf29f85,
    starOpacity: 0.25,
    shaftColor: 0xffb982,
    shaftOpacity: 0.36,
    sunShiftX: -2.15,
    sunReachZ: 4.85,
    sunSharpness: 0.34,
    floorPatchOpacity: 0.36,
    glowBoost: 1.18,
  },
  {
    hour: 8.5,
    ambientColor: 0xfff1dc,
    ambientIntensity: 2.22,
    dirColor: 0xffe6ba,
    dirIntensity: 0.86,
    dirX: 1.6,
    skyTop: 0x4ca3e8,
    skyBottom: 0xffe9c7,
    starOpacity: 0.0,
    shaftColor: 0xffe39c,
    shaftOpacity: 0.38,
    sunShiftX: -1.55,
    sunReachZ: 3.9,
    sunSharpness: 0.76,
    floorPatchOpacity: 0.38,
    glowBoost: 0.95,
  },
  {
    hour: 12.5,
    ambientColor: 0xfff6eb,
    ambientIntensity: 2.4,
    dirColor: 0xfff0d9,
    dirIntensity: 0.92,
    dirX: -1.5,
    skyTop: 0x3894eb,
    skyBottom: 0xb0e3ff,
    starOpacity: 0.0,
    shaftColor: 0xffebb0,
    shaftOpacity: 0.38,
    sunShiftX: -1.25,
    sunReachZ: 3.35,
    sunSharpness: 0.95,
    floorPatchOpacity: 0.4,
    glowBoost: 0.9,
  },
  {
    hour: 16.8,
    ambientColor: 0xffddc0,
    ambientIntensity: 2.02,
    dirColor: 0xffae63,
    dirIntensity: 0.88,
    dirX: -4.2,
    skyTop: 0x47559e,
    skyBottom: 0xff9452,
    starOpacity: 0.0,
    shaftColor: 0xff9e4a,
    shaftOpacity: 0.48,
    sunShiftX: -2.75,
    sunReachZ: 5.45,
    sunSharpness: 0.4,
    floorPatchOpacity: 0.44,
    glowBoost: 1.08,
  },
  {
    hour: 19.0,
    ambientColor: 0xb7a6d6,
    ambientIntensity: 1.48,
    dirColor: 0xc996d6,
    dirIntensity: 0.52,
    dirX: -2.0,
    skyTop: 0x161d45,
    skyBottom: 0x734473,
    starOpacity: 0.65,
    shaftColor: 0xa89cff,
    shaftOpacity: 0.24,
    sunShiftX: -2.0,
    sunReachZ: 4.3,
    sunSharpness: 0.24,
    floorPatchOpacity: 0.26,
    glowBoost: 1.32,
  },
  {
    hour: 21.5,
    ambientColor: 0x8ea4d8,
    ambientIntensity: 1.25,
    dirColor: 0xa6c4ff,
    dirIntensity: 0.42,
    dirX: 2.5,
    skyTop: 0x070d24,
    skyBottom: 0x16254a,
    starOpacity: 1.0,
    shaftColor: 0x8cbaff,
    shaftOpacity: 0.22,
    sunShiftX: -1.45,
    sunReachZ: 3.8,
    sunSharpness: 0.22,
    floorPatchOpacity: 0.24,
    glowBoost: 1.45,
  },
  {
    hour: 24,
    ambientColor: 0x8ea4d8,
    ambientIntensity: 1.25,
    dirColor: 0xa6c4ff,
    dirIntensity: 0.42,
    dirX: 3.5,
    skyTop: 0x070d24,
    skyBottom: 0x16254a,
    starOpacity: 1.0,
    shaftColor: 0x8cbaff,
    shaftOpacity: 0.22,
    sunShiftX: -1.45,
    sunReachZ: 3.8,
    sunSharpness: 0.22,
    floorPatchOpacity: 0.24,
    glowBoost: 1.45,
  },
];

// Full 24h game cycle runs smoothly over 6 real minutes (24 / 360 = 0.0667 game-hours per second)
// so color & lighting shifts are imperceptible second-to-second and feel deeply organic.
const GAME_HOURS_PER_SEC = 24 / 360;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function phaseForHour(hour: number): DayPhaseLabel {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 7.5) return 'Dawn';
  if (h >= 7.5 && h < 16.2) return 'Day';
  if (h >= 16.2 && h < 19.3) return 'Dusk';
  return 'Night';
}

export class TimeOfDayCycle {
  private hour: number;
  private targetHour: number | null = null;
  private readonly cA = new THREE.Color();
  private readonly cB = new THREE.Color();

  private readonly sample: TimeOfDaySample = {
    hour: 12,
    phase: 'Day',
    ambientColor: new THREE.Color('#fff4e8'),
    ambientIntensity: 2.35,
    dirColor: new THREE.Color('#ffe9cc'),
    dirIntensity: 0.85,
    dirX: -1.5,
    skyTop: new THREE.Color('#3b96eb'),
    skyBottom: new THREE.Color('#aee2ff'),
    starOpacity: 0,
    shaftColor: new THREE.Color('#fff4c4'),
    shaftOpacity: 0.3,
    sunShiftX: -1.05,
    sunReachZ: 2.95,
    sunSharpness: 0.95,
    floorPatchOpacity: 0.56,
    glowBoost: 1,
  };

  constructor(initialDate = new Date()) {
    this.hour = initialDate.getHours() + initialDate.getMinutes() / 60 + initialDate.getSeconds() / 3600;
    this.evaluate();
  }

  getHour(): number {
    return this.hour;
  }

  getPhase(): DayPhaseLabel {
    return this.sample.phase;
  }

  getSample(): TimeOfDaySample {
    return this.sample;
  }

  /** Smoothly transitions to the next major phase (Day -> Dusk -> Night -> Dawn) over ~1.8s. */
  cycleNextPhase(): DayPhaseLabel {
    const cur = this.getPhase();
    const nextHour =
      cur === 'Dawn' ? 12.5 : cur === 'Day' ? 17.2 : cur === 'Dusk' ? 22.0 : 6.0;
    this.targetHour = nextHour;
    return phaseForHour(nextHour);
  }

  update(dt: number): TimeOfDaySample {
    if (this.targetHour !== null) {
      let diff = this.targetHour - this.hour;
      if (diff < -12) diff += 24;
      if (diff > 12) diff -= 24;
      if (Math.abs(diff) < 0.08) {
        this.hour = ((this.targetHour % 24) + 24) % 24;
        this.targetHour = null;
      } else {
        this.hour = ((this.hour + diff * Math.min(1, dt * 3.2)) % 24 + 24) % 24;
      }
    } else {
      this.hour = (this.hour + dt * GAME_HOURS_PER_SEC) % 24;
    }
    return this.evaluate();
  }

  private evaluate(): TimeOfDaySample {
    const h = ((this.hour % 24) + 24) % 24;
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.hour - k0.hour);
    const t = smoothstep((h - k0.hour) / span);
    const lerp = (a: number, b: number) => a + (b - a) * t;
    const lerpCol = (out: THREE.Color, a: number, b: number) => {
      this.cA.setHex(a);
      this.cB.setHex(b);
      out.copy(this.cA).lerp(this.cB, t);
    };

    this.sample.hour = h;
    this.sample.phase = phaseForHour(h);
    lerpCol(this.sample.ambientColor, k0.ambientColor, k1.ambientColor);
    this.sample.ambientIntensity = lerp(k0.ambientIntensity, k1.ambientIntensity);
    lerpCol(this.sample.dirColor, k0.dirColor, k1.dirColor);
    this.sample.dirIntensity = lerp(k0.dirIntensity, k1.dirIntensity);
    this.sample.dirX = lerp(k0.dirX, k1.dirX);
    lerpCol(this.sample.skyTop, k0.skyTop, k1.skyTop);
    lerpCol(this.sample.skyBottom, k0.skyBottom, k1.skyBottom);
    this.sample.starOpacity = lerp(k0.starOpacity, k1.starOpacity);
    lerpCol(this.sample.shaftColor, k0.shaftColor, k1.shaftColor);
    this.sample.shaftOpacity = lerp(k0.shaftOpacity, k1.shaftOpacity);
    this.sample.sunShiftX = lerp(k0.sunShiftX, k1.sunShiftX);
    this.sample.sunReachZ = lerp(k0.sunReachZ, k1.sunReachZ);
    this.sample.sunSharpness = lerp(k0.sunSharpness, k1.sunSharpness);
    this.sample.floorPatchOpacity = lerp(k0.floorPatchOpacity, k1.floorPatchOpacity);
    this.sample.glowBoost = lerp(k0.glowBoost, k1.glowBoost);
    return this.sample;
  }
}
