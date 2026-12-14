import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' };

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function validateMagicBytes(buf, dest) {
  const ext = path.extname(dest).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') {
    if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error(`Invalid JPEG magic bytes for ${dest}`);
  } else if (ext === '.png') {
    const pngSig = [137, 80, 78, 71, 13, 10, 26, 10];
    if (!pngSig.every((b, i) => buf[i] === b)) throw new Error(`Invalid PNG magic bytes for ${dest}`);
  } else if (ext === '.webp') {
    if (buf.subarray(0, 4).toString('ascii') !== 'RIFF') throw new Error(`Invalid WebP magic bytes for ${dest}`);
  }
}

async function downloadFile(url, dest) {
  const res = await fetch(url, { headers: UA, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2000) throw new Error(`File too small (${buf.length}B) for ${url}`);
  validateMagicBytes(buf, dest);
  ensureDir(path.dirname(dest));
  fs.writeFileSync(dest, buf);
  return buf.length;
}

// 1. Missing Manhwa/Manga covers via AniList GraphQL (sorted by popularity desc for exact canonical hits)
const MISSING_MANHWA = [
  { id: 'orv', search: 'Omniscient Reader' },
  { id: 'blue-lock', search: 'Blue Lock' },
  { id: 'latna-saga', search: 'Survival Story of a Sword King in a Fantasy World' },
  { id: 'pick-me-up', search: 'Pick Me Up', countryHint: 'KR' },
  { id: 'reality-quest', search: 'Reality Quest', countryHint: 'KR' },
  { id: 'kaiju-no-8', search: 'Kaijuu 8-gou', countryHint: 'JP' },
  { id: 'lazy-lord', search: 'Reformation of the Deadbeat Noble', countryHint: 'KR' },
  { id: 'infinite-mage', search: 'Infinite Mage', countryHint: 'KR' },
  { id: 'leviathan', search: 'Leviathan', countryHint: 'KR' },
];

const ANILIST_QUERY = `
query ($search: String) {
  Page(perPage: 8) {
    media(search: $search, type: MANGA, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
      id
      countryOfOrigin
      popularity
      title { romaji english }
      coverImage { extraLarge large }
    }
  }
}
`;

async function fetchMissingManhwa() {
  console.log('=== Fetching Missing Manhwa Covers (AniList) ===');
  for (const item of MISSING_MANHWA) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...UA },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { search: item.search } }),
    });
    if (!res.ok) throw new Error(`AniList HTTP ${res.status} for "${item.search}"`);
    const json = await res.json();
    const list = json?.data?.Page?.media ?? [];
    const filtered = item.countryHint
      ? list.filter((m) => m.countryOfOrigin === item.countryHint)
      : list;
    // Prefer highest popularity among matching country/search results (avoids spin-offs like "Relax")
    const candidates = filtered.length > 0 ? filtered : list;
    const match = [...candidates].sort((a, b) => (b.popularity || 0) - (a.popularity || 0))[0];
    const url = match?.coverImage?.extraLarge || match?.coverImage?.large;
    if (!url) {
      console.warn(`[WARN] No cover found for ${item.id} (${item.search})`);
      continue;
    }
    const dest = path.join(root, 'public', 'assets', 'manhwa', `${item.id}.jpg`);
    const bytes = await downloadFile(url, dest);
    console.log(`[OK] manhwa/${item.id}.jpg (${bytes}B) <- ${match.title.english || match.title.romaji}`);
  }
}

// 2. Steam 600x900 library capsules (with Store API fallback for betas/early-access) + official vertical boxart
const STEAM_GAMES = [
  { id: 'dota-2', appId: 570 },
  { id: 'apex-legends', appId: 1172470 },
  { id: 'terraria', appId: 105600 },
  { id: 'tmodloader', appId: 1281930 },
  { id: 'mir4', appId: 1623660 },
  { id: 'where-winds-meet', appId: 3564740 },
  { id: 'delta-force', appId: 2507950 },
  { id: 'project-zomboid', appId: 108600 },
  { id: 'path-of-exile', appId: 238960 },
  { id: 'ark-survival-evolved', appId: 346110 },
  { id: 'holocure', appId: 2420510 },
  { id: 'csgo', appId: 730 },
  { id: 'battlefield-v', appId: 1238810 },
  { id: 'asphalt-legends', appId: 1815780 },
  { id: 'marvel-rivals', appId: 2767030 },
  { id: 'geometry-dash', appId: 322170 },
  { id: 'lets-build-a-zoo', appId: 1547890 },
  { id: 'tribes-of-midgard', appId: 858820 },
  { id: 'brawlhalla', appId: 291550 },
  { id: 'outlast-2', appId: 414700 },
  { id: 'the-survivalists', appId: 897450 },
  { id: 'man-of-medan', appId: 939850 },
  { id: 'little-hope', appId: 1194630 },
  { id: 'house-of-ashes', appId: 1281590 },
  { id: 'the-devil-in-me', appId: 1567020 },
  { id: 'valheim', appId: 892970 },
  { id: 'we-were-here', appId: 865360 },
  { id: 'gta-v', appId: 271590 },
  { id: 'palia', appId: 2707930 },
  { id: 'dark-hours-prologue', appId: 3064370 },
  { id: 'stick-fight', appId: 674940 },
  { id: 'goose-goose-duck', appId: 1568590 },
  { id: 'pankapu', appId: 418670 },
  { id: 'transformice', appId: 335240 },
  { id: 'left-4-dead-2', appId: 550 },
  { id: 'battlefield-6-open-beta', appId: 3081410 },
  { id: 'content-warning', appId: 2881650 },
  { id: 'prop-and-seek', appId: 1131720 },
  { id: 'snowbreak', appId: 2668080 },
  { id: 'terminull-brigade', appId: 3104410 },
  { id: 'war-thunder', appId: 236390 },
  { id: 'skate', appId: 3354750 },
  { id: 'one-armed-cook', appId: 1977530 },
  { id: 'sky-children-of-the-light', appId: 2325290 },
  { id: 'space-crew', appId: 1176710 },
];

const OFFICIAL_NON_STEAM_GAMES = [
  { id: 'valorant', url: 'https://static-cdn.jtvnw.net/ttv-boxart/516575-600x800.jpg' },
  { id: 'roblox', url: 'https://static-cdn.jtvnw.net/ttv-boxart/23020-600x800.jpg' },
  { id: 'minecraft', url: 'https://static-cdn.jtvnw.net/ttv-boxart/27471-600x800.jpg' },
];

async function downloadSteamCover(appId, dest) {
  const candidates = [
    `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900_2x.jpg`,
    `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900.jpg`,
    `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
  ];
  for (const url of candidates) {
    try {
      return await downloadFile(url, dest);
    } catch {
      // try next candidate
    }
  }
  const metaRes = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=english`, { headers: UA });
  if (metaRes.ok) {
    const json = await metaRes.json();
    const header = json?.[String(appId)]?.data?.header_image;
    if (header) return downloadFile(header, dest);
  }
  throw new Error(`No cover found for Steam appId ${appId}`);
}

async function fetchGames() {
  console.log('\n=== Fetching Game Covers ===');
  const staleValorant = path.join(root, 'public', 'assets', 'hobbies', 'games', 'valorant.png');
  if (fs.existsSync(staleValorant)) fs.unlinkSync(staleValorant);

  for (const g of STEAM_GAMES) {
    const dest = path.join(root, 'public', 'assets', 'hobbies', 'games', `${g.id}.jpg`);
    const bytes = await downloadSteamCover(g.appId, dest);
    console.log(`[OK] hobbies/games/${g.id}.jpg (${bytes}B)`);
  }

  for (const g of OFFICIAL_NON_STEAM_GAMES) {
    const dest = path.join(root, 'public', 'assets', 'hobbies', 'games', `${g.id}.jpg`);
    const bytes = await downloadFile(g.url, dest);
    console.log(`[OK] hobbies/games/${g.id}.jpg (${bytes}B)`);
  }
}

// 3. Project preview screenshots from portfolio_terminal
const PROJECT_PREVIEWS = [
  'cachedeck',
  'brainplay',
  'cashback-detective-v1',
  'universal-image-converter',
  'researchlify',
  'calamansee',
  'my-honorian-buddy',
];

async function fetchProjectPreviews() {
  console.log('\n=== Fetching Project Previews ===');
  for (const id of PROJECT_PREVIEWS) {
    const url = `https://yatoyataro.github.io/portfolio_terminal/previews/${id}.webp`;
    const dest = path.join(root, 'public', 'assets', 'projects', `${id}.webp`);
    const bytes = await downloadFile(url, dest);
    console.log(`[OK] projects/${id}.webp (${bytes}B)`);
  }
  const ogDest = path.join(root, 'public', 'assets', 'projects', 'portfolio-terminal.png');
  const ogBytes = await downloadFile('https://yatoyataro.github.io/portfolio_terminal/og-image.png', ogDest);
  console.log(`[OK] projects/portfolio-terminal.png (${ogBytes}B)`);
}

await fetchMissingManhwa();
await fetchGames();
await fetchProjectPreviews();
console.log('\n[fetch-covers] All covers and previews downloaded cleanly!');
