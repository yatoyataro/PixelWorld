import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const refs = path.join(root, 'references');
const pub = path.join(root, 'public', 'assets');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyIfExists(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[sync-references] Missing source: ${src}`);
    return;
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  console.log(`[sync-references] Copied -> ${path.relative(root, dest)}`);
}

// 1. CV PDF & Portrait
copyIfExists(
  path.join(refs, 'certifications', 'Dwight_Jairo_Pingul_CV.pdf'),
  path.join(pub, 'Dwight_Jairo_Pingul_CV.pdf')
);
copyIfExists(
  path.join(refs, 'character-me-myself-reference', 'portrait-profile-photo.jpg'),
  path.join(pub, 'portrait-profile-photo.jpg')
);

// 2. Certificates (clean URL-safe filenames)
const certs = [
  ['Screenshot 2026-01-19 020751.png', 'freecodecamp-python.png'],
  ['1763017639243-OpenxAI Hack Node Global_Dwight Jairo C. Pingul.png', 'openxai-hack-node.png'],
  ['IMG_20251007_151512.jpg', 'tesda-css-nc2.jpg'],
];
for (const [srcName, destName] of certs) {
  copyIfExists(
    path.join(refs, 'certifications', srcName),
    path.join(pub, 'certifications', destName)
  );
}

// 3. Manhwa Cover Art (clean URL-safe filenames)
const manhwaCovers = [
  ['Eleceed.jpg', 'eleceed.jpg'],
  ['One Piece.jpg', 'one-piece.jpg'],
  ['Eternal Club.jpg', 'eternal-club.jpg'],
  ['Astral Pet Store.jpg', 'astral-pet-store.jpg'],
  ["Dukedom's Legendary Prodigy.jpg", 'dukedoms-legendary-prodigy.jpg'],
  ["Battle for the World's End.jpg", 'battle-for-the-worlds-end.jpg'],
  ['Killer Peter.jpg', 'killer-peter.jpg'],
  ['Fog Land.jpg', 'fog-land.jpg'],
  ['The End Has Come.jpg', 'the-end-has-come.jpg'],
  ['The Knight King Who Returned With a God.jpg', 'knight-king-returned-with-a-god.jpg'],
  ['The Regressed Mercenary Has a Plan.jpg', 'regressed-mercenary-has-a-plan.jpg'],
  ['The School Life of the Earth Leader.jpg', 'school-life-of-the-earth-leader.jpg'],
  ['War Of The Corpses.jpg', 'war-of-the-corpses.jpg'],
];
for (const [srcName, destName] of manhwaCovers) {
  copyIfExists(
    path.join(refs, 'Hobbies', 'Manhwa', srcName),
    path.join(pub, 'manhwa', destName)
  );
}

console.log('[sync-references] Done.');
