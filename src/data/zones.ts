export type ModalType =
  | 'terminal'
  | 'projects'
  | 'hobbies'
  | 'about'
  | 'certifications'
  | 'achievements';

/**
 * Unified texel density for every zone: 16 pixels per world unit.
 * Lives here (not in a specific zone) because entities like MinchuAI need it
 * without importing a concrete zone — the entity→zone coupling the audit flagged.
 */
export const PPU = 16;

export interface InteractableDef {
  id: string;
  label: string;
  actionHint: string;
  modal?: ModalType;
  dialogue: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  standX: number;
  standZ: number;
  badgeY: number;
  /**
   * Links this interactable to a `ZoneExitDef` in `zone.exits`. When the target
   * zone is not yet in the registry, interacting shows the exit's
   * `lockedMessage` instead of the regular dialogue.
   */
  exitId?: string;
}

export interface SpritePropDef {
  id: string;
  textureUrl: string;
  pixelWidth: number;
  pixelHeight: number;
  x: number;
  y: number; // Bottom Y (grounded on floor or surface)
  z: number;
  scale?: number;
  cols?: number;
  rows?: number;
  frameDurations?: number[];
  interactableId?: string;
  /** Secret clickable room micro-toy: no floating [E] badge, no hover glow, no cursor hint. */
  hiddenToyId?: string;
  /** Optional Y rotation in radians (e.g. Math.PI / 2 for props flush on the left side wall). */
  rotationY?: number;
  swayAmp?: number;
  swaySpeed?: number;
  /** Set on ground-level props that must NOT receive a floor contact shadow (flat architectural sprites). */
  noGroundShadow?: boolean;
  /** Emissive glow: the engine spawns a pulsing PointLight of this color at the prop. */
  castGlowColor?: string;
  /** Base glow intensity (default 1.6). */
  castGlowIntensity?: number;
  /** Glow falloff distance (default 5). */
  castGlowRadius?: number;
  /** Glow decay curve (default 1.7). */
  castGlowDecay?: number;
  /** Explicit light height override; defaults to the prop's vertical mid-point. */
  castGlowY?: number;
  /** Glow pulse frequency in rad/s (default 4.2). */
  castGlowPulseSpeed?: number;
  /** Glow pulse relative amplitude 0..1 (default 0.12). */
  castGlowPulseAmp?: number;
  foregroundFade?: boolean;
  /** Optional 3D volumetric box backing for subtle HD-2D side-plane perspective shift */
  volumeBox?: {
    w: number;
    h: number;
    d: number;
    offsetZ: number;
    offsetY?: number;
    topColor: string;
    sideColor: string;
  };
}

export interface ZoneExitDef {
  id: string;
  label: string;
  targetZoneId: string;
  x: number;
  z: number;
  radius: number;
  lockedMessage?: string;
}

/** Room-level lights a zone owns. When absent, the engine applies its defaults. */
export interface ZoneLighting {
  ambient: { color: string; intensity: number };
  directional: { color: string; intensity: number; position: [number, number, number] };
}

export interface ZoneDefinition {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  depth: number;
  backZ: number;
  /** World X of the left wall; the right wall sits at leftWallX + width. */
  leftWallX: number;
  /** Zone-owned room lights; the engine falls back to cozy studio defaults. */
  lighting?: ZoneLighting;
  walkBounds: {
    minX: number;
    maxX: number;
    depthLanes: number[]; // Discrete vertical Z-depth lanes (5 steps)
  };
  camera: {
    fov: number;
    y: number;
    z: number;
    lookY: number;
    parallaxFactor: number;
    minX: number;
    maxX: number;
  };
  spawn: {
    x: number;
    laneIndex: number;
  };
  props: SpritePropDef[];
  interactables: InteractableDef[];
  exits: ZoneExitDef[];
}
