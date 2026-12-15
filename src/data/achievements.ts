export type AchievementCategory =
  | 'room'
  | 'terminal'
  | 'snake'
  | 'runner'
  | 'logic';

export type AchievementTier = 'standard' | 'secret' | 'hard' | 'legendary';

export type BannerTheme =
  | 'royal'
  | 'cyber'
  | 'arcane'
  | 'crimson'
  | 'frost'
  | 'emerald'
  | 'parchment'
  | 'obsidian';

export interface AchievementDef {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  theme: BannerTheme;
  /** Unique 16x16 pixel-art sprite key (every achievement has its own badge). */
  badgeKey: string;
}

export const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  room: 'Room & Secrets',
  terminal: 'YATO-OS & CLI',
  snake: 'Minchu Snake',
  runner: 'Minchu Run',
  logic: 'Logic Gates Lab',
};

export const CATEGORY_ORDER: AchievementCategory[] = [
  'room',
  'terminal',
  'snake',
  'runner',
  'logic',
];

export const HIDDEN_TOY_IDS = [
  'poinsettia-curtains',
  'stand-fan',
  'cat-bowl',
  'pc-tower',
  'pothos-plant',
  'tablet-clutter',
  'speaker-router',
  'red-armchair',
  'wall-outlet-stickers',
] as const;

export const ACHIEVEMENTS: AchievementDef[] = [
  // ==================== ROOM & EXPLORATION ====================
  {
    id: 'the-curious-mind',
    title: 'The Curious Mind',
    subtitle: 'Finding all hidden interactables',
    description:
      'No hover glow, no [E] prompt, no map markers — and you STILL poked the curtains, the fan, the pothos, the router, the armchair, the bowl, and the outlet. Certified RPG wall-hugger energy.',
    category: 'room',
    tier: 'hard',
    theme: 'royal',
    badgeKey: 'crown-lens',
  },
  {
    id: 'minchu-whisperer',
    title: 'Certified Cat Butler',
    subtitle: 'Petting Minchu 5 times & refilling her bowl',
    description:
      'Minchu has reviewed your application and officially promoted you from "human roommate" to "Senior Kibble & Chin-Scratch Operations Lead." Payment is strictly in purrs.',
    category: 'room',
    tier: 'standard',
    theme: 'parchment',
    badgeKey: 'ruby-heart',
  },
  {
    id: 'interior-designer',
    title: 'Wall Vandalizer',
    subtitle: 'Sticking all 4 session stickers onto the walls',
    description:
      'Landlord deposit? Never heard of it. Your four randomly rolled stickers now guard the room walls with maximum cozy chaos.',
    category: 'room',
    tier: 'standard',
    theme: 'emerald',
    badgeKey: 'emerald-ribbon',
  },
  {
    id: 'chronomancer',
    title: 'Chasing the Sun',
    subtitle: 'Witnessing Dawn, Day, Dusk & Night with curtains open',
    description:
      'You watched morning peach light sharpen into midday window-pane squares, melt into Pampanga golden hour, and settle into quiet starlight. Peak bedroom nostalgia.',
    category: 'room',
    tier: 'hard',
    theme: 'arcane',
    badgeKey: 'sun-moon-medal',
  },
  {
    id: 'yarn-striker',
    title: 'Bedroom Striker',
    subtitle: 'Kicking the 3D yarn ball 10 times',
    description:
      'Dribbling a knitted yarn ball across ceramic bedroom tiles while a silver tabby intercepts your passes. FIFA scouts are definitely watching.',
    category: 'room',
    tier: 'standard',
    theme: 'crimson',
    badgeKey: 'yarn-cup',
  },

  // ==================== YATO-OS & CLI SECRETS ====================
  {
    id: 'sudo-rejected',
    title: 'Nice Try, Root',
    subtitle: 'Attempting sudo inside YATO-OS CLI',
    description:
      'You tried pulling rank on YATO-OS. Nice try — Minchu holds the sole root key and she refuses to share it unless tuna is involved.',
    category: 'terminal',
    tier: 'secret',
    theme: 'crimson',
    badgeKey: 'root-shield',
  },
  {
    id: 'matrix-hacker',
    title: 'Welcome to the Matrix',
    subtitle: 'Uncovering a secret CLI easter egg',
    description:
      'You typed the forbidden magic words into a retro phosphor terminal and actually found something hiding behind the curtain. Classic hacker instinct.',
    category: 'terminal',
    tier: 'secret',
    theme: 'cyber',
    badgeKey: 'cyber-gem',
  },
  {
    id: 'retro-purist',
    title: 'Phosphor Connoisseur',
    subtitle: 'Running neofetch & trying all 3 CRT color themes',
    description:
      'Mint green for focus, amber gold for late-night nostalgia, cyber cyan for pure style — plus a mandatory neofetch flex. True terminal royalty.',
    category: 'terminal',
    tier: 'standard',
    theme: 'emerald',
    badgeKey: 'crt-medal',
  },
  {
    id: 'fine-print-reader',
    title: 'Actually Read the Terms',
    subtitle: 'Opening POLICIES.TXT on the YATO-OS desktop',
    description:
      'Scientists estimate only 0.04% of internet travelers ever open a policy document voluntarily. Spoiler: zero tracking cookies, just IndexedDB game saves.',
    category: 'terminal',
    tier: 'secret',
    theme: 'parchment',
    badgeKey: 'wax-seal',
  },

  // ==================== MINCHU SNAKE ====================
  {
    id: 'snake-glutton',
    title: 'Snack Connoisseur',
    subtitle: 'Scoring 150+ points in Minchu Snake',
    description:
      'Fifteen treats deep and still threading the grid without tangling your own tail. Your WASD reflexes are warming up nicely.',
    category: 'snake',
    tier: 'standard',
    theme: 'emerald',
    badgeKey: 'serpent-coin',
  },
  {
    id: 'snake-speed-demon',
    title: 'Hyper-Speed Noodle',
    subtitle: 'Surviving 2.0x speed in Minchu Snake',
    description:
      'At double speed the board turns into a blur of green pixels and sheer muscle memory. Blink once and you become wall art.',
    category: 'snake',
    tier: 'hard',
    theme: 'cyber',
    badgeKey: 'volt-bolt',
  },
  {
    id: 'snake-max-length',
    title: 'Ouroboros Tamer',
    subtitle: 'Reaching max length (35/35) in Minchu Snake',
    description:
      'You ate every last treat, conquered max velocity, and cleared all 35 segments with room to spare. The grid bows to the Supreme Pixel Serpent.',
    category: 'snake',
    tier: 'legendary',
    theme: 'royal',
    badgeKey: 'winged-crown',
  },
  {
    id: 'golden-minchu',
    title: 'Midas Cat',
    subtitle: 'Catching the 0.01% Golden Minchu in Minchu Snake',
    description:
      'One in ten thousand odds. While mere mortals chased regular silver tabbies, a solid-gold Minchu materialized on your grid — and you actually caught her. Frame this screenshot forever.',
    category: 'snake',
    tier: 'legendary',
    theme: 'royal',
    badgeKey: 'golden-cat',
  },
  {
    id: 'snake-double-feast',
    title: 'Two-Course Tabby',
    subtitle: 'Clearing 3 Double-Minchu Combo Waves in one Snake run',
    description:
      'Whenever two Minchus appeared on the board, you swept both before the combo ring expired — three times in a single run. Clean pathing under pressure.',
    category: 'snake',
    tier: 'standard',
    theme: 'emerald',
    badgeKey: 'twin-bells',
  },
  {
    id: 'snake-phantom-weave',
    title: 'Nine-Lives Noodle',
    subtitle: 'Weaving safely through your own tail with Ghost Yarn',
    description:
      'Ghost Yarn turned your serpent ethereal and you threaded straight through your own coils instead of panicking. Pure clutch arcade instinct.',
    category: 'snake',
    tier: 'secret',
    theme: 'frost',
    badgeKey: 'ghost-yarn',
  },

  // ==================== MINCHU RUN ====================
  {
    id: 'runner-slam-duck',
    title: 'Aerodynamic Reflexes',
    subtitle: 'Landing 5 mid-air Slam Downs in a single run',
    description:
      'Gravity is merely a suggestion when you have a dedicated Slam Down move. Crisp drop-cancels straight into flat-on-Minchu ducking!',
    category: 'runner',
    tier: 'standard',
    theme: 'frost',
    badgeKey: 'frost-wing',
  },
  {
    id: 'runner-sharpshooter',
    title: 'Star-Bolt Ace',
    subtitle: 'Blasting 15 enemies in a single Minchu Run',
    description:
      'Why only dodge when you can clear the track with precision Star-Bolts? Fifteen foes vaporized mid-gallop without losing your rhythm.',
    category: 'runner',
    tier: 'standard',
    theme: 'cyber',
    badgeKey: 'star-blaster',
  },
  {
    id: 'runner-skeet-shot',
    title: 'Mid-Air Menace',
    subtitle: 'Sniping 5 jumping enemies mid-air in one run',
    description:
      'Pull! You read the crouch telegraph, tracked the parabolic leap, and popped five bouncing foes out of thin air like a 16-bit skeet champion.',
    category: 'runner',
    tier: 'hard',
    theme: 'arcane',
    badgeKey: 'air-crosshair',
  },
  {
    id: 'runner-combo-fury',
    title: 'Unstoppable Tabby',
    subtitle: 'Reaching a ×5 Kill-Streak Combo in Minchu Run',
    description:
      'Five rapid-fire takedowns in a row without dropping the chain. Your 5-pip energy gauge practically hums with pure arcade flow.',
    category: 'runner',
    tier: 'hard',
    theme: 'crimson',
    badgeKey: 'flame-paw',
  },
  {
    id: 'runner-boss-slayer',
    title: 'Sentinel Breaker',
    subtitle: 'Defeating a Biome Transition Mini-Boss Sentinel',
    description:
      'You stared down a hovering Biome Sentinel, dodged its glowing energy orbs, and shattered its armored core mid-sprint for a clutch Heart recovery or Hex Shield drop.',
    category: 'runner',
    tier: 'legendary',
    theme: 'obsidian',
    badgeKey: 'shattered-core',
  },
  {
    id: 'runner-world-tour',
    title: 'Five-World Voyager',
    subtitle: 'Reaching Cloud Kingdom (World 5) in Minchu Run',
    description:
      'From bedroom hallways to Pampanga sunsets, neon cyber grids, starlight rooftops, and floating clouds — you and Minchu have crossed the first five horizons.',
    category: 'runner',
    tier: 'hard',
    theme: 'arcane',
    badgeKey: 'world-compass',
  },
  {
    id: 'princess-heaven',
    title: 'Knight on a Tabby Steed',
    subtitle: 'Rescuing Princess Heaven past 1,013 pts in Minchu Run',
    description:
      'Past 1,013 points on a special 25% encounter, Princess Heaven waved from the track and hopped right behind Yato — chestnut hair streaming, gold glasses glinting, blessing your run with ×2.5 points and Twin Heart-Star Bolts.',
    category: 'runner',
    tier: 'legendary',
    theme: 'arcane',
    badgeKey: 'heaven-tiara',
  },
  {
    id: 'runner-all-worlds',
    title: 'Nine-Realm Sovereign',
    subtitle: 'Reaching Synthwave Crystal Coast (all 9 biomes) in Minchu Run',
    description:
      'Pastel arcades, sandstone mesas, enchanted dungeons, and neon crystal waterfalls — you and Minchu galloped through all nine realms without flinching.',
    category: 'runner',
    tier: 'legendary',
    theme: 'obsidian',
    badgeKey: 'nine-realm-star',
  },
  {
    id: 'runner-20k-legend',
    title: 'Cat-Mount Deity',
    subtitle: 'Scoring 20,000+ points in Endless Minchu Run',
    description:
      'Twenty. Thousand. Points. Multiple endless loops at breakneck speed, ducking laser gates and leaping triple hazards on a tabby steed. Unbelievable.',
    category: 'runner',
    tier: 'legendary',
    theme: 'cyber',
    badgeKey: 'legend-trophy',
  },

  // ==================== LOGIC GATES LAB ====================
  {
    id: 'logic-first-tier',
    title: 'Binary Apprentice',
    subtitle: 'Clearing all 10 Fundamentals stages',
    description:
      'AND, OR, NOT, NAND — all ten warm-up stages locked in green. Your mental truth tables are officially booting up.',
    category: 'logic',
    tier: 'standard',
    theme: 'frost',
    badgeKey: 'silver-chip',
  },
  {
    id: 'logic-speed-solve',
    title: 'Silicon Brain',
    subtitle: 'Clearing a stage with every circuit solved in under 4s',
    description:
      'Zero hesitation. You traced multi-gate binary signals faster than a breadboard LED can blink. Are you secretly an ALU?',
    category: 'logic',
    tier: 'hard',
    theme: 'cyber',
    badgeKey: 'gold-hourglass',
  },
  {
    id: 'logic-master-50',
    title: 'Architect of Truth',
    subtitle: 'Conquering Stage 50 of Logic Gates Lab',
    description:
      'All 50 stages, 4-layer cross-wired fan-out networks, and ruthless countdown clocks — defeated. You speak fluent Boolean.',
    category: 'logic',
    tier: 'legendary',
    theme: 'obsidian',
    badgeKey: 'obsidian-diamond',
  },
];

export const ACHIEVEMENT_MAP = new Map<string, AchievementDef>(
  ACHIEVEMENTS.map((a) => [a.id, a])
);

// ==================== 18 UNIQUE 16x16 HAND-CRAFTED PIXEL BADGES ====================
// Inspired by classic 16-bit RPG trophy/medal/gem/crest icon sets with crisp dark outlines,
// hue-shifted metallic highlights, and white die-cut sparkle rim!

type Palette = Record<string, string>;

interface PixelIconSpec {
  palette: Palette;
  grid: string[]; // 16 rows of 16 chars ('.' = transparent)
}

const BADGE_SPECS: Record<string, PixelIconSpec> = {
  'crown-lens': {
    palette: { k: '#1c1424', g: '#f5b83d', h: '#fff2a6', d: '#b56e18', c: '#6be3ff', w: '#ffffff', r: '#e84855' },
    grid: [
      '................',
      '..k....kk....k..',
      '.kgk..khhk..kgk.',
      '.kggkkhggkkhggk.',
      '.kgrggghhgggrgk.',
      '.kggggggggggggk.',
      '..kddddddddddk..',
      '...kcccccccck...',
      '..kcwwccccccck..',
      '..kcwcccccccck..',
      '..kcccccccccck..',
      '...kcccccccck...',
      '....kkkkkkkkk...',
      '.........kdddk..',
      '..........kddk..',
      '...........kk...',
    ],
  },
  'ruby-heart': {
    palette: { k: '#22101a', r: '#e83b58', h: '#ff9eb2', d: '#9c1734', g: '#ffd86b', w: '#ffffff' },
    grid: [
      '................',
      '..kkkk....kkkk..',
      '.krrrrk..krrrrk.',
      'krhwwrrkkrrrrrrk',
      'krhwrrrrrrrrrrrk',
      'krrrrrrrrrrrrrdk',
      'krrrrrrrrrrrrddk',
      '.krrrrrrrrrrddk.',
      '..krrrrrrrrddk..',
      '...krrrrrrddk...',
      '....krrrrddk....',
      '.....krggdk.....',
      '......kggk......',
      '......kggk......',
      '.......kk.......',
      '................',
    ],
  },
  'emerald-ribbon': {
    palette: { k: '#12221a', e: '#34c983', h: '#a6ffd2', d: '#18754a', g: '#ffd86b', w: '#ffffff' },
    grid: [
      '.....kkkkkk.....',
      '...kkeeeeeeKK...',
      '..kehhheeeeeek..',
      '.kehwggggggeedk.',
      '.keegghhgggeedk.',
      '.keegggggggeedk.',
      '.keeegggggeeddk.',
      '..keedddddeddk..',
      '...kkeeeeeeKK...',
      '....keeeeeeK....',
      '....keekkeek....',
      '...keek..keek...',
      '...kedk..kedk...',
      '..kedk....kedk..',
      '..kkk......kkk..',
      '................',
    ],
  },
  'sun-moon-medal': {
    palette: { k: '#1a142e', g: '#ffcf56', h: '#fff6b8', d: '#c97a20', p: '#7e6bff', c: '#b8d8ff', w: '#ffffff' },
    grid: [
      '.......kk.......',
      '....kkkggkkk....',
      '...kggggpccpk...',
      '..kghhggppccpk..',
      '.kghwgggpppccpk.',
      '.kggggggppppcpk.',
      'kggggggpppppccpk',
      'kgggggdppppppcpk',
      'kggggddppppppcpk',
      '.kgggddpppppcpk.',
      '.kggdddppppccpk.',
      '..kddddpppccpk..',
      '...kdddppccpk...',
      '....kkkppkkk....',
      '.......kk.......',
      '................',
    ],
  },
  'yarn-cup': {
    palette: { k: '#24101c', r: '#e34b6d', h: '#ff9bb2', d: '#94213e', g: '#f5be41', y: '#fff0a6' },
    grid: [
      '................',
      '..kkkkkkkkkkkk..',
      'kkgggyyyyyygggkk',
      'kgkghrrrrrrhgkgk',
      'kgkgrrhrrrhrrkgk',
      'kggkrrrrhrrrkggk',
      '.kkkrhrrrrrdkkk.',
      '...krrdrrdddk...',
      '....kddddddk....',
      '.....kkggkk.....',
      '......kggk......',
      '......kggk......',
      '....kkggggkk....',
      '...kggyyyyggk...',
      '...kkkkkkkkkk...',
      '................',
    ],
  },
  'root-shield': {
    palette: { k: '#1e0e16', r: '#d93246', h: '#ff8a98', d: '#781220', s: '#cbd5e1', w: '#ffffff' },
    grid: [
      '....kkkkkkkk....',
      '..kksssssssskk..',
      '.ksrrrrrrrrrrsk.',
      '.ksrhhrrrrrrdrk.',
      '.ksrhrrwwrrrdrk.',
      '.ksrrrwwwwrrdrk.',
      '.ksrrwkwwkwrdsk.',
      '.ksrrrwwwwrrdrk.',
      '..ksrrrwwrrrdk..',
      '..ksrrrwkrrrdk..',
      '...ksrrrrrrdk...',
      '....ksrrrrdk....',
      '.....ksrrdk.....',
      '......ksdk......',
      '.......kk.......',
      '................',
    ],
  },
  'cyber-gem': {
    palette: { k: '#0d1026', c: '#33e6ff', h: '#c4fbff', b: '#1e64b8', m: '#ff4da6', w: '#ffffff' },
    grid: [
      '................',
      '....kkkkkkkk....',
      '...kcccccccck...',
      '..kchwwccmmcck..',
      '.kchhccccmmmcck.',
      'kccccccccmmmmcck',
      'kbbccccccccccbbk',
      '.kbbbccccccbbbk.',
      '..kbbbccccbbbk..',
      '...kbbccccbbk...',
      '....kbbccbbk....',
      '.....kbbbbk.....',
      '......kbbk......',
      '.......kk.......',
      '................',
      '................',
    ],
  },
  'crt-medal': {
    palette: { k: '#101824', s: '#7e93ad', h: '#cbd8e8', g: '#52e3a4', d: '#102920', y: '#ffd86b' },
    grid: [
      '....kkkkkkkk....',
      '...kssssssssk...',
      '..kshhhhhhhhsk..',
      '..ksddddddddsk..',
      '..ksdggdddddsk..',
      '..ksddggddddsk..',
      '..ksdggdggggsk..',
      '..ksddddddddsk..',
      '..kssssssssssk..',
      '....kksssskk....',
      '.....kyyyyk.....',
      '....kyk..kyk....',
      '...kyk....kyk...',
      '...kk......kk...',
      '................',
      '................',
    ],
  },
  'wax-seal': {
    palette: { k: '#291a0c', p: '#f5e2ba', d: '#c9a66b', r: '#d93848', h: '#ff96a0', g: '#ffd86b' },
    grid: [
      '..kkkkkkkkkkkk..',
      '.kppppppppppppk.',
      '.kpddddddddddpk.',
      '.kppppppppppppk.',
      '.kpddddddddddpk.',
      '.kppppppppppppk.',
      '.kpppppkkkkpppk.',
      '.kppppkrhrrkppk.',
      '.kppppkrrrrkppk.',
      '.kppppkrrggkppk.',
      '.kppppkrrrrkppk.',
      '.kpppppkkkkpppk.',
      '..kkkkprkkpkkk..',
      '......krkkrk....',
      '......kk..kk....',
      '................',
    ],
  },
  'serpent-coin': {
    palette: { k: '#14241a', g: '#f5c242', h: '#fff4a8', d: '#a87018', e: '#3be08d', c: '#19784a' },
    grid: [
      '....kkkkkkkk....',
      '..kkghhhhhhgkk..',
      '.kghhggggggghgk.',
      '.kghggkkkkggdgk.',
      'kghggkeeeeekgdgk',
      'kggggkeekeeekggk',
      'kggggkeeeeekggdk',
      'kgggggkkeeekggdk',
      'kggggkeeeeekggdk',
      'kggggkeekkkggddk',
      '.kgggkeeeeekddk.',
      '.kggggkkkkggddk.',
      '..kkddddddddkk..',
      '....kkkkkkkk....',
      '................',
      '................',
    ],
  },
  'volt-bolt': {
    palette: { k: '#12122b', y: '#ffe047', h: '#ffffff', o: '#ff9130', c: '#4be8ff' },
    grid: [
      '.......kkkkk....',
      '......kyyyhk....',
      '.....kyyyhhk....',
      '....kyyyhhk.....',
      '...kyyyhhk......',
      '..kyyyhhkkkkkk..',
      '..kyyyyyyyyyok..',
      '..kooooooyyok...',
      '.......kyyok....',
      '......kyyok.....',
      '.....kyyok......',
      '....kyyok.......',
      '...kyook........',
      '..kyook.........',
      '..kkkk..........',
      '................',
    ],
  },
  'winged-crown': {
    palette: { k: '#22140c', g: '#ffca3a', h: '#fff8bd', d: '#b56d14', w: '#f4f8ff', c: '#9cd6ff', r: '#ff4769' },
    grid: [
      '................',
      'kk....k..k....kk',
      'kwk..kghhgk..kwk',
      'kwwk.kggggk.kwwk',
      'kcwwkgggrggkwwck',
      '.kcckggggggkcck.',
      '..kkkggggggkkk..',
      '...kgrgghgrgk...',
      '...kggggggggk...',
      '...khhhhhhhhk...',
      '...kddddddddk...',
      '....kkkkkkkk....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  'frost-wing': {
    palette: { k: '#102038', c: '#7de4ff', h: '#eefcff', b: '#3b82d6', d: '#1e4a8a' },
    grid: [
      '.........kkkk...',
      '.......kkchhhk..',
      '.....kkccchhhk..',
      '....kcccchhhk...',
      '...kbbccchhk....',
      '..kbbbccchkkkk..',
      '..kdbbbccchhhk..',
      '.kddbbbccchhk...',
      '.kddbbbcchkk....',
      '.kddbbccchhk....',
      '..kddbbcckk.....',
      '...kddbbk.......',
      '....kddk........',
      '.....kk.........',
      '................',
      '................',
    ],
  },
  'world-compass': {
    palette: { k: '#16142e', g: '#ffd052', d: '#9c6618', b: '#2a4d8f', c: '#5ce1e6', r: '#ff5274', w: '#ffffff' },
    grid: [
      '......kkkk......',
      '....kkggggkk....',
      '...kgbbccbbgk...',
      '..kgbbbrrbbbgk..',
      '.kgbbbbrrbbbbgk.',
      '.kgbbbrwwrbbbgk.',
      'kgbbbrwwwwrbbbgk',
      'kgccwwwwwwwwccgk',
      'kgbbbcwwwwcbbbgk',
      '.kgbbbccccbbbgk.',
      '.kgbbbbccbbbbgk.',
      '..kgbbbccbbbgk..',
      '...kgbbccbbgk...',
      '....kkddddkk....',
      '......kkkk......',
      '................',
    ],
  },
  'legend-trophy': {
    palette: { k: '#120d26', g: '#ffca3a', h: '#fff7b5', d: '#b56b12', c: '#38e8ff', m: '#ff4da6' },
    grid: [
      '....c......c....',
      '..kkkkkkkkkkkk..',
      'ckghhhhhhhhhhgkc',
      'kgkghgggggghgkgk',
      'kgkghggmmgghgkgk',
      'kggkgggmmgggkggk',
      '.kkkgddddddgkkk.',
      '...kddddddddk...',
      '....kkggggkk....',
      '.....kghggk.....',
      '.....kggggk.....',
      '....kkggggkk....',
      '..ckghhhhhhgkc..',
      '..kkkkkkkkkkkk..',
      '....m......m....',
      '................',
    ],
  },
  'silver-chip': {
    palette: { k: '#121c2b', s: '#b5c7de', h: '#edf4ff', d: '#5c7291', c: '#52e3a4', b: '#162842' },
    grid: [
      '....k..k..k.....',
      '....k..k..k.....',
      '..kkkkkkkkkkk...',
      '.kshhhhhhhhhsk..',
      'kksbbbbbbbbbskk.',
      '..ksbbccccbbsk..',
      'kksbbcbbbbcbskk.',
      '..ksbbccccbbsk..',
      'kksbbcbbbbcbskk.',
      '..ksbbbbbbbbsk..',
      '.ksddddddddddsk.',
      '..kkkkkkkkkkk...',
      '....k..k..k.....',
      '....k..k..k.....',
      '................',
      '................',
    ],
  },
  'gold-hourglass': {
    palette: { k: '#1e1610', g: '#f5be41', h: '#fff2a6', d: '#9e6214', c: '#8be8ff', s: '#ffdf78' },
    grid: [
      '..kkkkkkkkkkkk..',
      '..kghhhhhhhhgK..',
      '...kddddddddk...',
      '...kcccccccck...',
      '....kcscssck....',
      '.....kcssck.....',
      '......kssk......',
      '......kssk......',
      '.....kcssck.....',
      '....kcssssck....',
      '...kcssssssck...',
      '...kddddddddk...',
      '..kghhhhhhhhgK..',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
    ],
  },
  'obsidian-diamond': {
    palette: { k: '#0c0816', p: '#a755ff', h: '#f0d4ff', d: '#4f1e8a', g: '#ffd86b', w: '#ffffff' },
    grid: [
      '.....kkkkkk.....',
      '....kggggggk....',
      '...kppppppppk...',
      '..kphwwppppppk..',
      '.kphhwppppppdpk.',
      'kpppppppppppddpk',
      'kddppppppppdddpk',
      '.kdddppppddddpk.',
      '..kdddppddddpk..',
      '...kddddddddk...',
      '....kddddddk....',
      '.....kddddk.....',
      '......kddk......',
      '.......kk.......',
      '................',
      '................',
    ],
  },
  'golden-cat': {
    palette: { k: '#291a04', g: '#ffd23f', h: '#fff7bd', d: '#b8720f', w: '#ffffff', r: '#ff6b8a', e: '#1d140a' },
    grid: [
      'w..............w',
      '..kk........kk..',
      '.kghk..kk..kghk.',
      '.kggkkkhhkkkggk.',
      '.kggdghhhhgdggk.',
      '.kghgggggggghgk.',
      '.kggggggggggggk.',
      '.kgggegggggeggk.',
      '.kgggegggggeggk.',
      '.kghhgggrggghgk.',
      '..kghhggggghgk..',
      '...kggddddggk...',
      '....krrhhrrk....',
      '.....kkggkk.....',
      '......kkkk......',
      '.w............w.',
    ],
  },
  'heaven-tiara': {
    palette: { k: '#240f24', g: '#ffd86b', h: '#fff7cc', p: '#ff70a6', l: '#ffc2dc', d: '#b87424', w: '#ffffff' },
    grid: [
      '.......ww.......',
      '..k....kk....k..',
      '.kgk..khhk..kgk.',
      '.kggkkhpgkkhggk.',
      '.kgpggghhgggpgk.',
      '..kggggggggggk..',
      '..kddddddddddk..',
      '..kkkk....kkkk..',
      '.kppppk..kppppk.',
      'kplwwppkkppppppk',
      'kplwpppppppppppk',
      '.kppppppppppppk.',
      '..kppppppppppk..',
      '....kppppppk....',
      '......kppk......',
      '.......kk.......',
    ],
  },
  'nine-realm-star': {
    palette: { k: '#0e0b22', c: '#48e8ff', m: '#ff52b8', g: '#ffd86b', h: '#ffffff', p: '#8c52ff' },
    grid: [
      '.......kk.......',
      '......khhk......',
      '.....kchhck.....',
      '.kk..kcccck..kk.',
      'kmmkkcghhgcKKppk',
      '.kmmmcggggcpppk.',
      '..kmmcghhgcppk..',
      '...kmmggggppk...',
      '..kppmggggcmkk..',
      '.kpppcggggcmmmk.',
      'kppkkcghhgcKKmmk',
      '.kk..kcccck..kk.',
      '.....kchhck.....',
      '......khhk......',
      '.......kk.......',
      '................',
    ],
  },
  'star-blaster': {
    palette: { k: '#0c1629', c: '#48e8ff', h: '#ffffff', b: '#2272c7', g: '#ffd859', m: '#ff5cb8' },
    grid: [
      '................',
      '..........kk....',
      '.........khhk...',
      '........kchhck..',
      '..kkkk.kccchhck.',
      '.kbbbbkccccchhck',
      'kbbccbbccghhhcck',
      'kbbccbbbbggghcck',
      '.kbbbbkccccchck.',
      '..kkkk.kccchck..',
      '....kmmk.kcck...',
      '...kmmk...kk....',
      '...kkk..........',
      '................',
      '................',
      '................',
    ],
  },
  'air-crosshair': {
    palette: { k: '#160d26', p: '#b774ff', h: '#f0d8ff', r: '#ff5478', g: '#ffe26b', w: '#ffffff' },
    grid: [
      '.......kk.......',
      '......krrk......',
      '...kk.krrk.kk...',
      '..krrkkrrkkrrk..',
      '.krrk..kk..krrk.',
      '.krk..kppk..krk.',
      'krrk.kphppk.krrk',
      'krrrkpggppgkrrrk',
      'krrk.kppppk.krrk',
      '.krk..kppk..krk.',
      '.krrk..kk..krrk.',
      '..krrkkrrkkrrk..',
      '...kk.krrk.kk...',
      '......krrk......',
      '.......kk.......',
      '................',
    ],
  },
  'flame-paw': {
    palette: { k: '#240b12', r: '#ff425c', o: '#ff9638', y: '#ffe66b', h: '#ffffff', d: '#9c142a' },
    grid: [
      '......kk..kk....',
      '.....koykkoyk...',
      '..kk.koyykoyk...',
      '.koykkroyyrok...',
      '.kroykrrroyrk...',
      '..krkrrrrrrrk...',
      '..kkrrrryyrrkk..',
      '.krkrrryhyyrrk..',
      '.krrkrrryyrrrk..',
      '..krrkrrrrrrk...',
      '..kddrrrrrrdk...',
      '...kddrrrrdk....',
      '....kdddddk.....',
      '.....kkkkk......',
      '................',
      '................',
    ],
  },
  'shattered-core': {
    palette: { k: '#0d0917', c: '#48e8ff', h: '#ffffff', p: '#9c52ff', d: '#36265c', g: '#ffd86b' },
    grid: [
      '....kk....kk....',
      '...kddk..kddk...',
      '..kdpdkkkdpddk..',
      '.kdpdkchhckdpdk.',
      '.kddkchhhcckddk.',
      '..kkchhchhcckk..',
      '..kchhckchhcck..',
      '..kccck..kccck..',
      '..kcck....kcck..',
      '..kkckghhgckkk..',
      '.kddkcgghgckddk.',
      '.kdpdkcccckdpdk.',
      '..kdpdkkkkdpdk..',
      '...kddk..kddk...',
      '....kk....kk....',
      '................',
    ],
  },
  'twin-bells': {
    palette: { k: '#241806', g: '#ffd23f', h: '#fff7bd', d: '#b56e12', r: '#ec5b88', w: '#ffffff' },
    grid: [
      '................',
      '....kk....kk....',
      '...krrk..krrk...',
      '..krhrrkkrhrrk..',
      '...kggk..kggk...',
      '..kghggkkghggk..',
      '.kghwgggghwgggk.',
      '.kggggggggggggk.',
      '.kgggddgggddggk.',
      '..kggkkgggkkggk.',
      '...kggk..kggk...',
      '....kk....kk....',
      '..w..........w..',
      '................',
      '................',
      '................',
    ],
  },
  'ghost-yarn': {
    palette: { k: '#0d1d2e', c: '#7beeff', h: '#e8fcff', b: '#3d98d6', d: '#1d568a', w: '#ffffff' },
    grid: [
      '....kkkkkkkk....',
      '..kkchhhhhhckk..',
      '.kchwwccbbccchk.',
      '.kchwccbbccbbck.',
      'kccbbbccbbccbbck',
      'kccbbccbbccbbbck',
      'kccckkccckkccbck',
      'kccckkccckkccbck',
      'kccbbccccccbbbck',
      'kccbbbccccbbbbck',
      '.kccbbbbbbbbddk.',
      '.kccbbddddbbddk.',
      '..kcck.kddk.kdk.',
      '..kkk...kk...kk.',
      '................',
      '................',
    ],
  },
};

const badgeUrlCache = new Map<string, string>();

/**
 * Renders a crisp 16x16 pixel achievement badge with a subtle white die-cut rim
 * (matching GTORAVERSE-style retro pixel icon craft) and caches its data URL.
 */
export function getAchievementBadgeUrl(badgeKey: string): string {
  const cached = badgeUrlCache.get(badgeKey);
  if (cached) return cached;

  const spec = BADGE_SPECS[badgeKey] ?? BADGE_SPECS['crown-lens'];
  const c = document.createElement('canvas');
  c.width = 18;
  c.height = 18;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Subtle 1px crisp outer rim around non-empty pixels so badges pop on dark plaques
  const filled = (x: number, y: number) => {
    if (x < 0 || x >= 16 || y < 0 || y >= 16) return false;
    const ch = spec.grid[y]?.[x];
    return Boolean(ch && ch !== '.');
  };

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (filled(x, y)) continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  }

  for (let y = 0; y < 16; y++) {
    const row = spec.grid[y] ?? '';
    for (let x = 0; x < 16; x++) {
      const raw = row[x];
      if (!raw || raw === '.') continue;
      const color = spec.palette[raw] ?? spec.palette[raw.toLowerCase()];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }

  const url = c.toDataURL('image/png');
  badgeUrlCache.set(badgeKey, url);
  return url;
}
