export interface PixelStickerDef {
  id: string;
  name: string;
  palette: Record<string, string>;
  /** 12x12 pixel art pattern (rendered with a crisp white die-cut sticker border on 16x16). */
  rows: string[];
}

export const STICKER_POOL: PixelStickerDef[] = [
  {
    id: 'cinnamoroll',
    name: 'Cinnamoroll',
    palette: { w: '#ffffff', s: '#dcebf7', b: '#4aa3e8', p: '#ff9eb8', k: '#36455c' },
    rows: [
      '............',
      '....wwww....',
      '..wwwwwwww..',
      'wwwwwwwwwwww',
      'wwswwwwwwsww',
      'ww.wbwwbw.ww',
      'w..wpwwpw..w',
      '...wwkkww...',
      '....wwww....',
      '...wwssww...',
      '....wwww....',
      '............',
    ],
  },
  {
    id: 'minchu-smile',
    name: 'Minchu Purr',
    palette: { o: '#282330', g: '#c8c6ce', d: '#7d7a88', w: '#f5f3fa', p: '#f29cb8', y: '#ffd95e' },
    rows: [
      '..oo....oo..',
      '.ogpo..opgo.',
      '.oggooooggo.',
      '.oggdggdggo.',
      '.oggggggggo.',
      '.ogooGGooGo.'.replace(/G/g, 'g'),
      '.ogggwwgggo.',
      '.ogggppgggo.',
      '..ooggggoo..',
      '...oppppo...',
      '....oyyo....',
      '............',
    ],
  },
  {
    id: 'minchu-loaf',
    name: 'Minchu Loaf',
    palette: { o: '#282330', g: '#c8c6ce', d: '#7d7a88', p: '#f29cb8', w: '#f5f3fa' },
    rows: [
      '............',
      '............',
      '..oo..oo....',
      '.ogpoopgo...',
      '.oggggggoo..',
      '.ogoogogggo.',
      '.oggpggdggo.',
      '.ogggggdggo.',
      '.oggggggggo.',
      '..owwoowwo..',
      '...oooooo...',
      '............',
    ],
  },
  {
    id: 'yato-chibi',
    name: 'Yato Chibi',
    palette: { h: '#1a1822', H: '#343042', s: '#f5cfb6', k: '#111018', g: '#d8f0ff', b: '#22222c' },
    rows: [
      '...hhhhhh...',
      '..hhHhhHhh..',
      '.hhhhhhhhhh.',
      '.hhsssssshh.',
      '.hskgkkgksh.',
      '.hskgkkgksh.',
      '.hhsssssshh.',
      '..hhsssshh..',
      '...bbbbbb...',
      '..bbbbbbbb..',
      '..bbbbbbbb..',
      '............',
    ],
  },
  {
    id: 'yato-sparkle',
    name: 'Yato Dev Star',
    palette: { h: '#1a1822', s: '#f5cfb6', k: '#111018', y: '#ffd95e', c: '#5ce1e6' },
    rows: [
      '.y.hhhhhh...',
      'yyyhhhhhh...',
      '.yhhhhhhh.c.',
      '..hssssshccc',
      '..hsksksh.c.',
      '..hsssssh...',
      '...hsssh....',
      '..hhhhhhh...',
      '..h.hhh.h...',
      '............',
      '............',
      '............',
    ],
  },
  {
    id: 'pixel-heart',
    name: '16-Bit Heart',
    palette: { o: '#4a0d22', r: '#ff4d79', l: '#ffa6be', d: '#c7224d' },
    rows: [
      '............',
      '..ooo..ooo..',
      '.orllooorro.',
      '.orlrrrrrdo.',
      '.orrrrrrrdo.',
      '.orrrrrrrdo.',
      '..orrrrrdo..',
      '...orrrdo...',
      '....orrdo...',
      '.....odo....',
      '......o.....',
      '............',
    ],
  },
  {
    id: 'gold-star',
    name: 'Gold Star',
    palette: { o: '#6b4308', y: '#ffd95e', l: '#fff5b8', d: '#d99a1e' },
    rows: [
      '.....oo.....',
      '....oyyo....',
      '....olyo....',
      '.ooooyyoooo.',
      'oylllyyyyydo',
      '.ooyyyyyddo.',
      '...oyyydo...',
      '..oyyddyyo..',
      '..oydooydo..',
      '.oydo..oydo.',
      '..oo....oo..',
      '............',
    ],
  },
  {
    id: 'iced-coffee',
    name: 'Iced Coffee',
    palette: { o: '#2b1d18', g: '#57e68b', l: '#e8f4ff', c: '#9e6238', d: '#6b3c1f', m: '#f2dec2' },
    rows: [
      '......gg....',
      '.....gg.....',
      '...oooooo...',
      '..ollllllo..',
      '..oooooooo..',
      '...ommmmo...',
      '...occcco...',
      '...ocdcdo...',
      '...oddddo...',
      '...oddddo...',
      '....oooo....',
      '............',
    ],
  },
  {
    id: 'boba-tea',
    name: 'Boba Milk Tea',
    palette: { o: '#2b1c26', p: '#ff85b3', t: '#e8c499', b: '#2b1812', l: '#fff2e6' },
    rows: [
      '.....pp.....',
      '.....pp.....',
      '..oooooooo..',
      '..ollllllo..',
      '...otttto...',
      '...otttto...',
      '...otbtto...',
      '...obttbo...',
      '...otbbto...',
      '...obbbbo...',
      '....oooo....',
      '............',
    ],
  },
  {
    id: 'gamepad',
    name: 'Retro Pad',
    palette: { o: '#151221', g: '#3b4259', l: '#626d8f', r: '#ff5f6d', c: '#5ce1e6', y: '#f5c84c' },
    rows: [
      '............',
      '............',
      '..oooooooo..',
      '.ogllllllgo.',
      '.oglyggcrgo.',
      '.ogyygggcgo.',
      '.oglygggggo.',
      '.oggggggggo.',
      '..oo....oo..',
      '............',
      '............',
      '............',
    ],
  },
  {
    id: 'cat-paw',
    name: 'Toe Beans',
    palette: { o: '#4a2335', p: '#ff99bd', l: '#ffd6e6', d: '#d96690' },
    rows: [
      '............',
      '...oo..oo...',
      '..oplooplo..',
      '.ooopoopooo.',
      'oplo....oplo',
      'oppo.oo.oppo',
      '.ooopllpooo.',
      '...opppdo...',
      '..opppppdo..',
      '..ooddddoo..',
      '............',
      '............',
    ],
  },
  {
    id: 'crescent-moon',
    name: 'Cozy Moon',
    palette: { o: '#362e59', y: '#ffe375', l: '#fff8c4', d: '#d4a635', s: '#8be9fd' },
    rows: [
      '....oooo....',
      '..ooyyyo..s.',
      '.oylloo..sss',
      '.oylo.....s.',
      '.oylo.......',
      '.oylo.......',
      '.oylo.......',
      '.oyydo......',
      '..oyyddoo...',
      '...ooyyyoo..',
      '.....oooo...',
      '............',
    ],
  },
  {
    id: 'ramen-bowl',
    name: 'Midnight Ramen',
    palette: { o: '#26181f', s: '#dce6f2', n: '#f5c84c', r: '#d93848', w: '#ffffff', g: '#57e68b' },
    rows: [
      '...s...s....',
      '....s...s...',
      '...s...s....',
      '..oooooooo..',
      '.onngnnwnno.',
      '.oooooooooo.',
      '.orrrrrrrro.',
      '..orwwwwro..',
      '..orrrrrro..',
      '...oooooo...',
      '....oooo....',
      '............',
    ],
  },
  {
    id: 'potted-cactus',
    name: 'Pixel Cactus',
    palette: { o: '#1d291e', g: '#4ec46a', l: '#8cf0a0', p: '#c76840', d: '#8c4123', f: '#ff7096' },
    rows: [
      '.....ff.....',
      '....oggo....',
      '.oo.olgo....',
      'oggoogo.oo..',
      'oggglggoggo.',
      '.ooogggoggo.',
      '....ogggoo..',
      '..oooooooo..',
      '..opppppdo..',
      '...opppdo...',
      '....oooo....',
      '............',
    ],
  },
  {
    id: 'cat-bell',
    name: 'Gold Bell',
    palette: { o: '#3b1c26', p: '#ff6699', y: '#ffd95e', l: '#fff4b8', d: '#c98a1c' },
    rows: [
      '..pp....pp..',
      '.pppppppppp.',
      '..pppppppp..',
      '....oooo....',
      '...oyyyyo...',
      '..oylyyydo..',
      '..oyyoooydo.',
      '..oyyoooydo.',
      '...oydddo...',
      '....oooo....',
      '............',
      '............',
    ],
  },
  {
    id: 'floppy-disk',
    name: 'Save Disk',
    palette: { o: '#131829', b: '#2b6cb8', l: '#5ca4f2', s: '#d8e0eb', w: '#f5f1e6', r: '#ff5f6d' },
    rows: [
      '.oooooooooo.',
      '.obssssssbo.',
      '.obssoossbo.',
      '.obssssssbo.',
      '.obbbbbbbbo.',
      '.obwwwwwwbo.',
      '.obwrrrrwbo.',
      '.obwwwwwwbo.',
      '.obwwwwwwbo.',
      '.obbbbbbbbo.',
      '..oooooooo..',
      '............',
    ],
  },
  {
    id: 'pixel-crown',
    name: 'Pixel Crown',
    palette: { o: '#523408', y: '#ffd95e', l: '#fff4b8', d: '#cf931b', r: '#ff4d79', c: '#5ce1e6' },
    rows: [
      '............',
      '............',
      '.o...oo...o.',
      'oyo.oyyo.oyo',
      'oyyoylyyoyyo',
      'oyyyryycyyyo',
      'oyyyyyyyyyyo',
      '.oddddddddo.',
      '.oooooooooo.',
      '............',
      '............',
      '............',
    ],
  },
  {
    id: 'sparkle-gem',
    name: 'Cyan Crystal',
    palette: { o: '#0e364f', c: '#3cd4e8', l: '#bdf8ff', d: '#1d7ba6' },
    rows: [
      '.....oo.....',
      '....occo....',
      '...oclcco...',
      '..oclcccco..',
      '.oclccccddo.',
      '.occcccccdo.',
      '..occcccdo..',
      '...occcdo...',
      '....occdo...',
      '.....odo....',
      '......o.....',
      '............',
    ],
  },
];

const dataUrlCache = new Map<string, string>();

/** Renders a 12x12 sticker pattern onto a 16x16 canvas with a crisp die-cut white vinyl outline. */
export function renderStickerCanvas(def: PixelStickerDef): HTMLCanvasElement {
  const size = 16;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const filled = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (let y = 0; y < def.rows.length; y++) {
    for (let x = 0; x < def.rows[y].length; x++) {
      const ch = def.rows[y][x];
      if (ch !== '.' && def.palette[ch]) {
        filled[y + 2][x + 2] = true;
      }
    }
  }

  // Die-cut warm-white sticker border (1px around every filled pixel)
  ctx.fillStyle = '#faf6f0';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (filled[y][x]) continue;
      let neighbor = false;
      for (let dy = -1; dy <= 1 && !neighbor; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          if (ny >= 0 && ny < size && nx >= 0 && nx < size && filled[ny][nx]) {
            neighbor = true;
            break;
          }
        }
      }
      if (neighbor) ctx.fillRect(x, y, 1, 1);
    }
  }

  // Draw pixel art interior
  for (let y = 0; y < def.rows.length; y++) {
    for (let x = 0; x < def.rows[y].length; x++) {
      const col = def.palette[def.rows[y][x]];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x + 2, y + 2, 1, 1);
      }
    }
  }
  return c;
}

export function getStickerDataUrl(def: PixelStickerDef): string {
  const cached = dataUrlCache.get(def.id);
  if (cached) return cached;
  const url = renderStickerCanvas(def).toDataURL('image/png');
  dataUrlCache.set(def.id, url);
  return url;
}

export function drawRandomStickers(count = 4): PixelStickerDef[] {
  const copy = [...STICKER_POOL];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}
