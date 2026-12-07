export type ModalType =
  | 'terminal'
  | 'projects'
  | 'hobbies'
  | 'about'
  | 'certifications';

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
  swayAmp?: number;
  swaySpeed?: number;
  castGlowColor?: string;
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

export interface ZoneDefinition {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  depth: number;
  backZ: number;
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
