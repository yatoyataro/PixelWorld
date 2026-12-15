import type { SpritePropDef, ZoneDefinition } from '../../data/zones';
import { PROJECTS, getCabinetLayout } from '../../data/projects';

/**
 * Self-contained HD-2D zone definition for Dwight's Bedroom Workstation.
 * Unified texel density: 16 pixels per world unit (16 PPU, shared via data/zones.ts).
 * Dynamically scales the filing cabinet bank (1 cabinet = 3 drawers)
 * directly from PROJECTS.length, including red EMPTY tape on leftover drawers.
 */

const { cabinetCount, emptySlots } = getCabinetLayout(PROJECTS.length);

// Dynamic cabinet bank spacing along the right side of the room
const CABINET_START_X = 5.05;
const CABINET_SPACING = 1.32;
const CABINET_Z = -2.18;

const dynamicCabinetProps: SpritePropDef[] = Array.from({ length: cabinetCount }, (_, idx) => {
  const isLast = idx === cabinetCount - 1;
  const emptyInThisCabinet = isLast ? emptySlots : 0;
  const textureUrl =
    emptyInThisCabinet === 2
      ? './assets/sprites/props/filing-cabinet-empty2.png'
      : emptyInThisCabinet === 1
        ? './assets/sprites/props/filing-cabinet-empty1.png'
        : './assets/sprites/props/filing-cabinet.png';

  return {
    id: `filing-cabinet-${idx}`,
    textureUrl,
    pixelWidth: 20,
    pixelHeight: 42,
    x: CABINET_START_X + idx * CABINET_SPACING,
    y: 0,
    z: CABINET_Z,
    interactableId: 'projects',
    volumeBox: {
      w: 1.12,
      h: 2.42,
      d: 0.66,
      offsetZ: -0.35,
      topColor: '#7d90ad',
      sideColor: '#3c485e',
    },
  };
});

const cabinetBankCenterX =
  CABINET_START_X + ((cabinetCount - 1) * CABINET_SPACING) / 2;
const cabinetBankRightEdge =
  CABINET_START_X + (cabinetCount - 1) * CABINET_SPACING + 0.9;

// Ensure room width comfortably holds all cabinets + right poinsettia curtains + cat bowl with zero overlap
const rightWallX = Math.max(9.6, cabinetBankRightEdge + 4.1);
const leftWallX = -9.6;
const roomWidth = rightWallX - leftWallX;
const roomCenterOffsetX = (rightWallX + leftWallX) / 2;

export const BEDROOM_ZONE: ZoneDefinition = {
  id: 'bedroom',
  name: "Yato's Room",
  subtitle: 'Pampanga, PH',
  width: roomWidth,
  height: 8.8,
  depth: 11.4,
  backZ: -3.0,
  leftWallX,
  // Room-level lights — the engine reads these instead of hardcoding them.
  lighting: {
    ambient: { color: '#fff4e8', intensity: 2.45 },
    directional: { color: '#ffe9cc', intensity: 0.85, position: [-1.5, 9.5, 6.5] },
  },
  walkBounds: {
    minX: leftWallX + 1.35,
    maxX: rightWallX - 1.35,
    // 5 crisp vertical depth steps across the spacious ceramic-tiled floor:
    // Lanes 0-2 walk cleanly behind foreground armchair (back z=0.41) & lap-table (back z=0.51);
    // Lanes 3-4 walk across generous foreground floor well above the bottom dialogue bar.
    depthLanes: [-0.95, -0.15, 0.36, 1.65, 2.55],
  },
  camera: {
    // Zoomed-out comfortable wide RPG framing with full floor coverage to the bottom edge
    fov: 34,
    y: 4.15,
    z: 15.2,
    lookY: 2.68,
    parallaxFactor: 0.48,
    minX: Math.min(-2.8, leftWallX + 6.4),
    maxX: Math.max(2.8, rightWallX - 6.4 + roomCenterOffsetX * 0.2),
  },
  spawn: {
    x: -1.35,
    laneIndex: 3,
  },
  props: [
    // --- Back & Left-Wall Architectural Fixtures ---
    {
      id: 'wall-outlet-stickers',
      textureUrl: './assets/sprites/room/wall-outlet-stickers.png',
      pixelWidth: 28,
      pixelHeight: 28,
      x: leftWallX + 1.05,
      y: 3.15,
      z: -2.92,
      hiddenToyId: 'wall-outlet-stickers',
    },
    {
      id: 'sliding-glass-door',
      textureUrl: './assets/sprites/room/sliding-glass-door.png',
      pixelWidth: 96,
      pixelHeight: 92,
      x: -2.25,
      y: 0,
      z: -2.94,
      interactableId: 'sliding-door',
      // Flat architectural sprite flush against the wall — no floor contact shadow.
      noGroundShadow: true,
    },
    {
      id: 'poinsettia-curtains',
      textureUrl: './assets/sprites/room/poinsettia-curtains.png',
      pixelWidth: 52,
      pixelHeight: 96,
      x: rightWallX - 2.05,
      y: 1.55,
      z: -2.89,
      hiddenToyId: 'poinsettia-curtains',
      swayAmp: 0.012,
      swaySpeed: 1.1,
    },

    // --- Wall Frames (Cleanly spaced ABOVE router antennas and BELOW top HUD bar!) ---
    {
      id: 'wall-portrait-frame',
      textureUrl: './assets/sprites/props/wall-portrait-frame.png',
      pixelWidth: 22,
      pixelHeight: 26,
      x: 1.55,
      y: 4.95,
      z: -2.92,
      interactableId: 'portrait',
    },
    {
      id: 'wall-certs-frame',
      textureUrl: './assets/sprites/props/wall-certs-frame.png',
      pixelWidth: 38,
      pixelHeight: 24,
      x: 4.35,
      y: 5.02,
      z: -2.92,
      interactableId: 'certifications',
    },

    // --- Left Zone: Pink Stand Fan (shifted clearly left!), Unobstructed Hobby Bookshelf, Cat Bowl ---
    {
      id: 'stand-fan',
      textureUrl: './assets/sprites/props/stand-fan-sheet.png',
      pixelWidth: 24,
      pixelHeight: 48,
      cols: 3,
      rows: 1,
      frameDurations: [75, 75, 75],
      x: -8.35,
      y: 0,
      z: -1.15,
      hiddenToyId: 'stand-fan',
    },
    {
      id: 'hobby-bookshelf',
      textureUrl: './assets/sprites/props/hobby-bookshelf.png',
      pixelWidth: 46,
      pixelHeight: 46,
      x: -6.55,
      y: 0,
      z: -2.42,
      interactableId: 'bookshelf',
      volumeBox: {
        w: 2.55,
        h: 2.58,
        d: 0.52,
        offsetZ: -0.28,
        topColor: '#9c6644',
        sideColor: '#54301f',
      },
    },
    {
      id: 'cat-bowl',
      textureUrl: './assets/sprites/props/cat-bowl.png',
      pixelWidth: 20,
      pixelHeight: 14,
      x: rightWallX - 1.55,
      y: 0,
      z: -1.35,
      hiddenToyId: 'cat-bowl',
    },

    // --- Back-Center-Left: Holiday Side Table + Pothos + Tilted Tablet/Wallet ---
    {
      id: 'holiday-side-table',
      textureUrl: './assets/sprites/props/holiday-side-table.png',
      pixelWidth: 44,
      pixelHeight: 40,
      x: -2.95,
      y: 0,
      z: -2.02,
      volumeBox: {
        w: 2.5,
        h: 2.02,
        d: 0.82,
        offsetZ: -0.44,
        topColor: '#f25735',
        sideColor: '#ad2123',
      },
    },
    {
      id: 'pothos-plant',
      textureUrl: './assets/sprites/props/pothos-plant-sheet.png',
      pixelWidth: 24,
      pixelHeight: 28,
      cols: 2,
      rows: 1,
      frameDurations: [1400, 1400],
      x: -3.55,
      y: 2.02,
      z: -1.98,
      hiddenToyId: 'pothos-plant',
      swayAmp: 0.012,
      swaySpeed: 1.5,
    },
    {
      id: 'tablet-clutter',
      textureUrl: './assets/sprites/props/tablet-clutter.png',
      pixelWidth: 32,
      pixelHeight: 24,
      x: -2.6,
      y: 2.02,
      z: -1.84,
      hiddenToyId: 'tablet-clutter',
      // Pink charging-tablet glow — soft and close-range (light derives from this data).
      castGlowColor: '#ff9ec4',
      castGlowIntensity: 1.0,
      castGlowRadius: 3.6,
      castGlowPulseSpeed: 3.8,
    },

    // --- Center Workstation: Main Red-Cloth Desk + KOORUI Monitor + Peripherals ---
    {
      id: 'main-desk',
      textureUrl: './assets/sprites/props/main-desk.png',
      pixelWidth: 68,
      pixelHeight: 36,
      x: 0.15,
      y: 0,
      z: -1.98,
      interactableId: 'terminal',
      volumeBox: {
        w: 4.0,
        h: 2.04,
        d: 0.86,
        offsetZ: -0.46,
        topColor: '#e33240',
        sideColor: '#961524',
      },
    },
    {
      id: 'beige-speaker-pens',
      textureUrl: './assets/sprites/props/beige-speaker-pens.png',
      pixelWidth: 22,
      pixelHeight: 34,
      x: -1.35,
      y: 1.98,
      z: -1.94,
    },
    {
      id: 'koorui-monitor',
      textureUrl: './assets/sprites/props/koorui-monitor-sheet.png',
      pixelWidth: 46,
      pixelHeight: 34,
      cols: 3,
      rows: 1,
      frameDurations: [520, 420, 520],
      x: 0.22,
      y: 2.06,
      z: -2.0,
      interactableId: 'terminal',
      // Monitor glow (values preserve the legacy hardcoded monitorLight exactly).
      castGlowColor: '#5ce1e6',
      castGlowIntensity: 1.95,
      castGlowRadius: 6.2,
      castGlowDecay: 1.6,
      castGlowY: 2.95,
      castGlowPulseSpeed: 3.2,
      castGlowPulseAmp: 0.113,
    },
    {
      id: 'desk-peripherals',
      textureUrl: './assets/sprites/props/desk-peripherals.png',
      pixelWidth: 60,
      pixelHeight: 20,
      x: 0.32,
      y: 1.72,
      z: -1.68,
      interactableId: 'terminal',
    },

    // --- Right Workstation: White PC Tower + LG Speaker/Router + Floral Stand (clean spacing!) ---
    {
      id: 'pc-tower',
      textureUrl: './assets/sprites/props/pc-tower-sheet.png',
      pixelWidth: 28,
      pixelHeight: 38,
      cols: 2,
      rows: 1,
      frameDurations: [650, 650],
      x: 2.75,
      y: 0.0,
      z: -1.96,
      hiddenToyId: 'pc-tower',
      // Tower RGB glow (values preserve the legacy hardcoded pcGlowLight exactly).
      castGlowColor: '#ff8a3d',
      castGlowIntensity: 1.05,
      castGlowRadius: 4.4,
      castGlowDecay: 1.8,
      castGlowY: 1.35,
      castGlowPulseSpeed: 5.4,
      castGlowPulseAmp: 0.133,
      volumeBox: {
        w: 1.45,
        h: 2.15,
        d: 0.72,
        offsetZ: -0.39,
        topColor: '#eef0f5',
        sideColor: '#cfd4de',
      },
    },
    {
      id: 'speaker-router',
      textureUrl: './assets/sprites/props/speaker-router-sheet.png',
      pixelWidth: 26,
      pixelHeight: 36,
      cols: 2,
      rows: 1,
      frameDurations: [780, 520],
      x: 2.78,
      y: 2.24,
      z: -1.98,
      hiddenToyId: 'speaker-router',
      volumeBox: {
        w: 1.15,
        h: 1.28,
        d: 0.55,
        offsetZ: -0.32,
        topColor: '#262333',
        sideColor: '#191724',
      },
    },
    {
      id: 'floral-stand',
      textureUrl: './assets/sprites/props/floral-stand.png',
      pixelWidth: 26,
      pixelHeight: 30,
      x: 3.92,
      y: 0,
      z: -1.82,
      scale: 0.9,
    },

    // --- Dynamic 3-Drawer Steel Filing Cabinet Bank (scales with PROJECTS.length!) ---
    ...dynamicCabinetProps,

    // --- Foreground Props (Proportionate scale + automatic proximity fade when player walks behind!) ---
    {
      id: 'lap-table',
      textureUrl: './assets/sprites/props/lap-table.png',
      pixelWidth: 44,
      pixelHeight: 28,
      x: -2.9,
      y: 0,
      z: 0.96,
      scale: 0.76,
      foregroundFade: true,
      volumeBox: {
        w: 1.45,
        h: 0.14,
        d: 0.42,
        offsetZ: -0.24,
        offsetY: 0.58,
        topColor: '#383947',
        sideColor: '#23232e',
      },
    },
    {
      id: 'red-armchair',
      textureUrl: './assets/sprites/props/red-armchair.png',
      pixelWidth: 50,
      pixelHeight: 44,
      x: 0.25,
      y: 0,
      z: 1.02,
      scale: 0.74,
      foregroundFade: true,
      hiddenToyId: 'red-armchair',
      volumeBox: {
        w: 1.9,
        h: 1.42,
        d: 0.58,
        offsetZ: -0.32,
        topColor: '#d9383c',
        sideColor: '#3c3a45',
      },
    },
  ],
  interactables: [
    {
      id: 'terminal',
      label: 'Desk PC Terminal',
      actionHint: 'Open Terminal',
      modal: 'terminal',
      dialogue:
        'Booting my KOORUI workstation — built-in CLI terminal ready, plus a link to my external terminal portfolio.',
      x: 0.22,
      y: 2.6,
      z: -1.8,
      radius: 2.35,
      standX: 0.22,
      standZ: -0.95,
      badgeY: 4.35,
    },
    {
      id: 'projects',
      label: 'Project Filing Cabinets',
      actionHint: 'Open Cabinets',
      modal: 'projects',
      dialogue: `${cabinetCount} steel filing cabinets holding ${PROJECTS.length} active & archived projects${emptySlots > 0 ? ` (with ${emptySlots} red EMPTY slots reserved for what I build next)` : ''}.`,
      x: cabinetBankCenterX,
      y: 2.0,
      z: CABINET_Z + 0.1,
      radius: Math.max(2.3, (cabinetCount * CABINET_SPACING) / 2 + 1.15),
      standX: cabinetBankCenterX,
      standZ: -0.95,
      badgeY: 3.05,
    },
    {
      id: 'bookshelf',
      label: 'Hobby Bookshelf',
      actionHint: 'Browse Shelf',
      modal: 'hobbies',
      dialogue:
        'My personal bookshelf — Eleceed, One Piece, Latna Saga, and all the games I unwind with after shipping code.',
      x: -6.55,
      y: 2.0,
      z: -2.2,
      radius: 2.2,
      standX: -6.2,
      standZ: -0.95,
      badgeY: 3.25,
    },
    {
      id: 'portrait',
      label: 'Framed Portrait',
      actionHint: 'About Me & CV',
      modal: 'about',
      dialogue:
        "That's me — Yato (Dwight Jairo C. Pingul), BSCS Magna Cum Laude from Pampanga State University. Check out my Developer ID & CV!",
      x: 1.55,
      y: 5.5,
      z: -2.55,
      radius: 2.1,
      standX: 1.55,
      standZ: -0.95,
      badgeY: 6.75,
    },
    {
      id: 'certifications',
      label: 'Certification Frames',
      actionHint: 'View Certs',
      modal: 'certifications',
      dialogue:
        'My framed credentials: freeCodeCamp Python Developer, OpenxAI Hack Node Global, and TESDA CSS NC II.',
      x: 4.35,
      y: 5.5,
      z: -2.55,
      radius: 2.2,
      standX: 4.15,
      standZ: -0.95,
      badgeY: 6.72,
    },
    {
      id: 'sliding-door',
      label: 'Sliding Glass Door',
      actionHint: 'Peek Outside',
      dialogue:
        'The sliding glass door leads outside toward Pampanga State University and PhilHealth RO-III — future PixelWorld zones await beyond!',
      x: -3.55,
      y: 2.4,
      z: -2.6,
      radius: 1.85,
      standX: -3.55,
      standZ: -0.95,
      badgeY: 4.95,
      // Linked zone exit: until 'pampanga-street' is registered, interacting
      // shows the exit's lockedMessage (engine reads zone.exits via this link).
      exitId: 'door-to-street',
    },
  ],
  exits: [
    {
      id: 'door-to-street',
      label: 'Outdoor Street (Coming Soon)',
      targetZoneId: 'pampanga-street',
      x: -3.55,
      z: -2.6,
      radius: 1.4,
      lockedMessage:
        'Future expansion zone! Walking out the sliding glass door will connect to outdoor street scenes, PSU, and my internship workplace.',
    },
  ],
};
