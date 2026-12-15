/**
 * Builds `public/assets/games/minchu-run/creatures-biomes.png` (800x720):
 * 10 cols x 9 rows of 80x80 cells, painted at 40x40 native art-pixels and scaled 2x
 * to match hero-yato-minchu.png's exact 2x chunky pixel grid (zero mixels).
 *
 * Every creature faces LEFT (charging toward Yato & Minchu) with expressive eyes,
 * white specular catchlights, 4-tone hue-shifted shading, and 1px dark sel-out.
 *
 * Columns per world row:
 *   Cols 0-1: Patroller (1 HP, 2f stride/wheel cycle)
 *   Cols 2-4: Hopping Jumper (1 HP, Col 2 Run, Col 3 Squash Yellow-Eye Telegraph, Col 4 Mid-Air Leap)
 *   Cols 5-6: Flying Creature (1 HP, 2f wing/hover cycle)
 *   Cols 7-9: Armored Elite / Brute (2 HP, Col 7-8 Heavy March, Col 9 Cracked-Armor 1-HP Enraged!)
 */
import path from 'node:path';
import { PixelCanvas } from './pixel-canvas.mjs';

const OUT_RUN = path.join(process.cwd(), 'public', 'assets', 'games', 'minchu-run');
const CELL = 80;
const NATIVE = 40;

function stampCreature(atlas, col, row, drawFn, { centered = false, outline = '#160f22', topOutline = '#2c203e' } = {}) {
  const mini = new PixelCanvas(NATIVE, NATIVE);
  drawFn(mini);
  if (outline) mini.applyOutline(outline, topOutline);
  const dstX = col * CELL;
  const dstY = row * CELL + (centered ? 0 : 0);
  for (let y = 0; y < NATIVE; y++) {
    for (let x = 0; x < NATIVE; x++) {
      const c = mini.get(x, y);
      if (c[3] === 0) continue;
      const tx = dstX + x * 2;
      const ty = dstY + y * 2;
      atlas.set(tx, ty, c, false);
      atlas.set(tx + 1, ty, c, false);
      atlas.set(tx, ty + 1, c, false);
      atlas.set(tx + 1, ty + 1, c, false);
    }
  }
}

// Reusable crisp left-facing eye helper (dark socket, bright iris, white catchlight)
function drawEye(p, x, y, iris, angry = false, size = 3) {
  p.fillRect(x, y, size, size, '#120b1a');
  p.fillRect(x, y + (angry ? 1 : 0), size - 1, Math.max(1, size - (angry ? 1 : 0)), iris);
  p.set(x, y + (angry ? 1 : 0), '#ffffff');
}

// Reusable 1-HP cracked-armor / enraged overlay for Col 9 Brutes
function applyBruteCracks(p, cx, cy, crackCol = '#ff5478', sparkCol = '#ffe859') {
  // Jagged glowing fracture lines across chest/armor
  p.line(cx - 5, cy - 4, cx - 1, cy + 1, '#120b1a');
  p.line(cx - 1, cy + 1, cx + 4, cy - 2, '#120b1a');
  p.line(cx - 1, cy + 1, cx + 2, cy + 6, '#120b1a');
  p.set(cx - 4, cy - 3, crackCol);
  p.set(cx - 2, cy, sparkCol);
  p.set(cx, cy + 1, '#ffffff');
  p.set(cx + 2, cy - 1, crackCol);
  p.set(cx + 1, cy + 4, crackCol);
  // Floating rage steam/sparks
  p.fillRect(cx - 10, cy - 12, 2, 2, sparkCol);
  p.set(cx - 9, cy - 13, '#ffffff');
  p.fillRect(cx + 8, cy - 11, 2, 2, crackCol);
  p.set(cx + 9, cy - 12, sparkCol);
}

// Reusable telegraph spark ticks for Col 3 Hoppers
function drawTelegraphSparks(p, yTop) {
  p.fillRect(7, yTop, 2, 3, '#ffe859');
  p.set(7, yTop, '#ffffff');
  p.fillRect(30, yTop, 2, 3, '#ffe859');
  p.set(30, yTop, '#ffffff');
  p.fillRect(18, Math.max(2, yTop - 3), 4, 2, '#ffe859');
  p.set(19, Math.max(2, yTop - 3), '#ffffff');
}

export function buildCreaturesAtlas() {
  const atlas = new PixelCanvas(CELL * 10, CELL * 9); // 800x720

  // ==========================================================================
  // ROW 0 — W1: BEDROOM HALLWAY
  // Patroller: Clockwork Mouse | Hopper: Spring Dust-Bunny
  // Flyer: Origami Bat-Moth   | Brute: Tin Mecha-Teddy
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Clockwork Mouse (facing left, brass wind-up key on back, tiny wheels)
    stampCreature(atlas, f, 0, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Brass wind-up key spinning on back
      p.fillRect(23, 12 + bob, 3, 7, '#b87c24');
      if (f === 0) {
        p.fillEllipse(21, 11 + bob, 3, 2, '#ffd859');
        p.fillEllipse(28, 11 + bob, 3, 2, '#ffd859');
        p.set(21, 10 + bob, '#ffffff');
      } else {
        p.fillRect(22, 8 + bob, 5, 4, '#ffd859');
        p.fillRect(23, 9 + bob, 3, 2, '#fff5b8');
      }
      // Curled spring tail
      p.line(31, 27 + bob, 36, 23 + bob, '#8c99ad');
      p.line(36, 23 + bob, 35, 19 + bob, '#d8e2f0');
      // Metallic body dome
      p.fillEllipse(20, 26 + bob, 11, 7, '#647085');
      p.fillEllipse(19, 24 + bob, 10, 6, '#96a4ba');
      p.fillRect(13, 19 + bob, 12, 3, '#d8e3f2');
      // Seam + brass rivet
      p.fillRect(19, 19 + bob, 1, 13, '#454f63');
      p.set(23, 24 + bob, '#ffd859');
      // Round ears (pink inner)
      p.fillEllipse(14, 17 + bob, 4, 4, '#7a879e');
      p.fillEllipse(14, 17 + bob, 2, 2, '#f59ab2');
      // Pointed snout left + red LED eye + whiskers
      p.fillEllipse(9, 27 + bob, 5, 4, '#96a4ba');
      p.fillRect(4, 26 + bob, 3, 3, '#ff6b98');
      p.set(4, 26 + bob, '#ffd4e2');
      drawEye(p, 10, 23 + bob, '#ff3d68', true, 3);
      // Wheels at bottom
      p.fillEllipse(13, 34, 4, 4, '#363d4d');
      p.fillEllipse(26, 34, 4, 4, '#363d4d');
      p.fillRect(12 + f, 33, 2, 2, '#ffd859');
      p.fillRect(25 + f, 33, 2, 2, '#ffd859');
    });

    // Origami Bat-Moth (fuzzy lavender body, folded-paper geometric wings, glowing antennae)
    stampCreature(atlas, 5 + f, 0, (p) => {
      const wy = f === 0 ? 10 : 21;
      // Folded origami geometric wings
      p.fillRect(5, wy, 13, 6, '#e6eef8');
      p.fillRect(22, wy, 13, 6, '#e6eef8');
      p.fillRect(7, wy + 1, 9, 2, '#ffffff');
      p.fillRect(24, wy + 1, 9, 2, '#ffffff');
      p.line(5, wy + 5, 17, wy, '#9eb4d4');
      p.line(34, wy + 5, 22, wy, '#9eb4d4');
      p.fillRect(9, wy + 4, 6, 2, '#5cc8ff');
      p.fillRect(25, wy + 4, 6, 2, '#5cc8ff');
      // Fuzzy moth body
      p.fillEllipse(20, 20, 6, 7, '#6b598a');
      p.fillEllipse(19, 19, 5, 5, '#9d88c4');
      p.fillRect(16, 15, 6, 2, '#dfd4f5');
      // Glowing antennae
      p.line(16, 13, 12, 8, '#ffd859');
      p.line(23, 13, 27, 8, '#ffd859');
      p.fillRect(11, 7, 2, 2, '#ffffff');
      p.fillRect(27, 7, 2, 2, '#ffffff');
      drawEye(p, 15, 18, '#ff62a8', false, 3);
      drawEye(p, 21, 18, '#ff62a8', false, 3);
    }, { centered: true });
  }

  // W1 Hopper: Spring Dust-Bunny (3f: Run, Crouch Yellow-Eye, Mid-Air Leap)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 0, (p) => {
      const yOff = mode === 1 ? 5 : mode === 2 ? -5 : 0;
      const bodyRx = mode === 1 ? 12 : mode === 2 ? 9 : 10;
      const bodyRy = mode === 1 ? 7 : mode === 2 ? 10 : 8;
      // Coiled steel spring underneath
      const springTop = 28 + yOff;
      for (let sy = springTop; sy < 37; sy += 3) {
        p.fillRect(14, sy, 12, 2, sy % 2 === 0 ? '#a8b8cf' : '#64728a');
      }
      // Floppy rabbit ears
      const earH = mode === 1 ? 6 : 10;
      p.fillRect(14, 10 + yOff - (earH - 6), 4, earH, '#9f90bd');
      p.fillRect(21, 10 + yOff - (earH - 6), 4, earH, '#9f90bd');
      p.fillRect(15, 11 + yOff - (earH - 6), 2, earH - 2, '#f5a6c2');
      p.fillRect(22, 11 + yOff - (earH - 6), 2, earH - 2, '#f5a6c2');
      // Fluffy dust-bunny body
      p.fillEllipse(20, 22 + yOff, bodyRx, bodyRy, '#7b6d96');
      p.fillEllipse(19, 21 + yOff, bodyRx - 1, bodyRy - 1, '#b5a6d1');
      p.fillRect(14, 16 + yOff, 10, 3, '#e8e0f7');
      // Cotton tail on right
      p.fillEllipse(30, 24 + yOff, 3, 3, '#f2ecfc');
      // Eyes (yellow glowing telegraph on mode 1!)
      const eyeCol = mode === 1 ? '#ffe859' : '#ff5c93';
      drawEye(p, 13, 20 + yOff, eyeCol, mode !== 0, 3);
      drawEye(p, 20, 20 + yOff, eyeCol, mode !== 0, 3);
      p.fillRect(17, 24 + yOff, 3, 2, '#ff8cb3');
      if (mode === 1) drawTelegraphSparks(p, 10);
    });
  }

  // W1 Brute: Tin Mecha-Teddy (3f: March 0, March 1, Enraged Cracked 2)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 0, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Round riveted bear ears
      p.fillEllipse(12, 9 + bob, 4, 4, '#6e7c94');
      p.fillEllipse(26, 9 + bob, 4, 4, '#6e7c94');
      p.fillRect(11, 8 + bob, 2, 2, '#ffd859');
      p.fillRect(25, 8 + bob, 2, 2, '#ffd859');
      // Heavy steel torso + chest plate
      p.shadedRect(10, 17 + bob, 19, 15, ['#9eb0c9', '#708099', '#495469']);
      p.fillRect(13, 20 + bob, 13, 9, '#c7d5e8');
      p.fillRect(17, 22 + bob, 5, 5, rage ? '#ff3d68' : '#38e8ff');
      p.set(18, 23 + bob, '#ffffff');
      // Head + glowing visor
      p.shadedRect(11, 8 + bob, 17, 11, ['#b4c4db', '#8192ab', '#526078']);
      p.fillRect(11, 12 + bob, 12, 4, '#181426');
      p.fillRect(12, 13 + bob, 9, 2, rage ? '#ff4769' : '#ffe859');
      p.set(13, 13 + bob, '#ffffff');
      // Arm swinging left
      p.fillRect(6, 19 + bob + (f === 1 ? -2 : 0), 5, 9, '#5e6d85');
      p.fillRect(6, 26 + bob + (f === 1 ? -2 : 0), 5, 3, '#ffd859');
      // Stomping boots
      p.fillRect(11, 31 + (f === 0 ? 0 : -1), 7, 6, '#3c4557');
      p.fillRect(21, 31 + (f === 1 ? 0 : -1), 7, 6, '#3c4557');
      if (rage) applyBruteCracks(p, 19, 24 + bob);
    });
  }

  // ==========================================================================
  // ROW 1 — W2: PAMPANGA SUNSET
  // Patroller: Chrome Bumper-Crab | Hopper: Fiesta Tuko-Gecko
  // Flyer: Parol Fire-Moth        | Brute: Bronze Carabao-Bot
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Chrome Bumper-Crab (jeepney-chrome dome, red/gold stripes, snapping claw left)
    stampCreature(atlas, f, 1, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Scuttling chrome legs
      for (let i = 0; i < 3; i++) {
        const lx = 13 + i * 6;
        const lift = (i + f) % 2 === 0 ? 0 : -2;
        p.fillRect(lx, 31 + lift, 3, 6, '#7a879e');
        p.fillRect(lx - 1, 35 + lift, 3, 2, '#d8e3f2');
      }
      // Snapping left jeepney-bumper pincer
      p.fillRect(4, 21 + bob, 9, 4, '#d9483b');
      p.fillRect(3, 18 + bob - f, 5, 4, '#ff7259');
      p.fillRect(3, 24 + bob + f, 5, 4, '#ff7259');
      // Chrome shell dome + fiesta racing stripes
      p.fillEllipse(22, 24 + bob, 11, 8, '#8d9cb5');
      p.fillEllipse(21, 22 + bob, 10, 6, '#dce6f5');
      p.fillRect(15, 19 + bob, 14, 3, '#e84338');
      p.fillRect(16, 22 + bob, 12, 2, '#ffd859');
      p.fillRect(16, 17 + bob, 9, 2, '#ffffff');
      // Headlight eye stalks
      p.fillRect(13, 13 + bob, 3, 5, '#7a879e');
      p.fillRect(20, 13 + bob, 3, 5, '#7a879e');
      drawEye(p, 12, 11 + bob, '#ffe859', false, 4);
      drawEye(p, 19, 11 + bob, '#ffe859', false, 4);
    });

    // Parol Fire-Moth (star-lantern winged golden moth with warm ember glow)
    stampCreature(atlas, 5 + f, 1, (p) => {
      const flap = f === 0 ? -3 : 3;
      // Glowing star-lantern wings
      p.fillEllipse(12, 19 + flap, 7, 5, '#e84638');
      p.fillEllipse(28, 19 + flap, 7, 5, '#e84638');
      p.fillEllipse(12, 19 + flap, 4, 3, '#ffe26b');
      p.fillEllipse(28, 19 + flap, 4, 3, '#ffe26b');
      p.set(11, 18 + flap, '#ffffff');
      p.set(27, 18 + flap, '#ffffff');
      // Star crest & body
      p.fillEllipse(20, 20, 6, 7, '#a83328');
      p.fillEllipse(19, 19, 5, 5, '#ff8547');
      p.fillRect(18, 10, 4, 5, '#ffe26b');
      p.fillRect(16, 12, 8, 2, '#ffe26b');
      // Trailing embers
      p.fillRect(32, 25, 2, 2, '#ffe26b');
      p.fillRect(35, 22 + f * 2, 2, 2, '#ff6842');
      drawEye(p, 16, 18, '#ffe859', true, 3);
      drawEye(p, 21, 18, '#ffe859', true, 3);
    }, { centered: true });
  }

  // W2 Hopper: Fiesta Tuko-Gecko (terracotta & gold gecko with sticky pads & flared frill)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 1, (p) => {
      const yOff = mode === 1 ? 4 : mode === 2 ? -5 : 0;
      // Curled fiesta tail
      p.fillRect(28, 24 + yOff, 7, 4, '#c94c24');
      p.fillRect(33, 20 + yOff, 3, 5, '#ff9c42');
      // Hind spring legs + sticky toe pads
      p.fillRect(23, 28 + yOff, 6, 7, '#a8381b');
      p.fillRect(21, 34 + yOff, 7, 3, '#ffd859');
      p.fillRect(10, 29 + yOff, 5, 6, '#c94c24');
      p.fillRect(8, 34 + yOff, 6, 3, '#ffd859');
      // Body + gold spots
      p.fillEllipse(21, 25 + yOff, 9, 6, '#d95326');
      p.fillEllipse(20, 23 + yOff, 8, 4, '#ff8a3d');
      p.fillRect(18, 22 + yOff, 2, 2, '#ffe859');
      p.fillRect(23, 23 + yOff, 2, 2, '#ffe859');
      // Flared orange/gold neck frill + gecko head
      p.fillEllipse(15, 21 + yOff, 4, 6, '#ff4d6d');
      p.fillEllipse(11, 21 + yOff, 6, 5, '#e8612c');
      p.fillRect(6, 20 + yOff, 6, 3, '#ffa44f');
      drawEye(p, 9, 18 + yOff, mode === 1 ? '#ffe859' : '#6bf0b4', mode !== 0, 3);
      if (mode === 1) drawTelegraphSparks(p, 12);
    });
  }

  // W2 Brute: Bronze Carabao-Bot (armored mechanical water buffalo with swept glowing horns)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 1, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Swept gleaming horns (iconic carabao crescent)
      p.fillRect(6, 7 + bob, 4, 7, '#ffe27a');
      p.fillRect(8, 12 + bob, 9, 3, '#d99e38');
      p.fillRect(18, 8 + bob, 4, 6, '#ffe27a');
      p.set(7, 8 + bob, '#ffffff');
      // Armored bronze hull
      p.shadedRect(13, 14 + bob, 20, 16, ['#c98744', '#945b28', '#5e3516']);
      p.fillRect(15, 16 + bob, 16, 4, '#e8aa5e');
      p.fillRect(22, 20 + bob, 6, 5, rage ? '#ff3d68' : '#ffe859');
      // Armored snout/head left + glowing eye + nose ring
      p.shadedRect(6, 14 + bob, 11, 13, ['#b57335', '#824c1f', '#4f2b10']);
      drawEye(p, 8, 17 + bob, rage ? '#ff3d68' : '#38e8ff', true, 3);
      p.strokeRect(5, 23 + bob, 4, 4, '#ffd859');
      // Piston legs
      p.fillRect(11, 29 + (f === 0 ? 0 : -1), 6, 8, '#4f2b10');
      p.fillRect(24, 29 + (f === 1 ? 0 : -1), 6, 8, '#4f2b10');
      p.fillRect(11, 34 + (f === 0 ? 0 : -1), 6, 3, '#d99e38');
      p.fillRect(24, 34 + (f === 1 ? 0 : -1), 6, 3, '#d99e38');
      if (rage) applyBruteCracks(p, 21, 22 + bob);
    });
  }

  // ==========================================================================
  // ROW 2 — W3: NEON CYBER GRID
  // Patroller: Cyber Bit-Spider | Hopper: Piston-Frog Bot
  // Flyer: Holo-Wasp Drone      | Brute: Aegis Riot-Mech
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Cyber Bit-Spider (6 neon-cyan legs, dark obsidian shell, pulsing magenta optic)
    stampCreature(atlas, f, 2, (p) => {
      const bob = f === 1 ? -1 : 0;
      // 6 sharp neon spider legs
      for (let i = 0; i < 3; i++) {
        const lx = 8 + i * 9;
        const s = (i + f) % 2 === 0 ? 0 : -2;
        p.line(lx + 3, 25 + bob, lx - 1, 30 + s, '#38e8ff');
        p.line(lx - 1, 30 + s, lx - 2, 36 + s, '#1fa6cf');
        p.line(lx + 5, 25 + bob, lx + 9, 30 - s, '#38e8ff');
        p.line(lx + 9, 30 - s, lx + 10, 36 - s, '#1fa6cf');
      }
      // Armored cyber abdomen & chassis
      p.fillEllipse(24, 22 + bob, 8, 6, '#1e254d');
      p.fillEllipse(23, 20 + bob, 6, 4, '#364282');
      p.fillRect(21, 18 + bob, 5, 2, '#38e8ff');
      p.fillEllipse(14, 23 + bob, 7, 6, '#283266');
      p.fillRect(9, 19 + bob, 8, 2, '#6beeff');
      // Pulsing magenta optic cyclops eye
      p.fillRect(8, 21 + bob, 6, 5, '#100c20');
      p.fillRect(9, 22 + bob, 4, 3, f === 0 ? '#ff3d9a' : '#ffe859');
      p.set(9, 22 + bob, '#ffffff');
    });

    // Holo-Wasp Drone (winged cyber-hornet with plasma stinger & scan eye)
    stampCreature(atlas, 5 + f, 2, (p) => {
      const wy = f === 0 ? 7 : 13;
      // Translucent cyan holo-wings
      p.fillRect(14, wy, 12, 4, '#38e8ff');
      p.fillRect(16, wy + 1, 8, 2, '#d4fcff');
      // Striped cyber abdomen + plasma stinger right
      p.fillEllipse(26, 22, 8, 5, '#202652');
      p.fillRect(21, 18, 3, 8, '#ffe859');
      p.fillRect(27, 18, 3, 8, '#ffe859');
      p.fillRect(33, 22, 4, 2, '#ff3d9a');
      p.set(36, 22, '#ffffff');
      // Wasp head + crimson scan eye
      p.fillEllipse(13, 20, 6, 6, '#2d376e');
      p.fillRect(9, 17, 6, 2, '#6beeff');
      drawEye(p, 8, 19, '#ff3d71', true, 4);
      // Antennae
      p.line(10, 14, 6, 10, '#38e8ff');
    }, { centered: true });
  }

  // W3 Hopper: Piston-Frog Bot (chrome tree-frog with hydraulic leg coils & visor)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 2, (p) => {
      const yOff = mode === 1 ? 5 : mode === 2 ? -5 : 0;
      // Hydraulic neon pistons
      p.fillRect(23, 27 + yOff, 7, 8, '#283666');
      p.fillRect(25, 29 + yOff, 3, 6, '#38e8ff');
      p.fillRect(10, 29 + yOff, 5, 7, '#283666');
      p.fillRect(8, 34 + yOff, 7, 3, '#ff4da6');
      p.fillRect(22, 34 + yOff, 9, 3, '#ff4da6');
      // Chrome frog body
      p.fillEllipse(19, 23 + yOff, 10, 7, '#27437a');
      p.fillEllipse(18, 21 + yOff, 9, 5, '#4682d4');
      p.fillRect(13, 17 + yOff, 10, 2, '#9ceeff');
      // Glowing cyan cyber-visor across top eyes
      p.fillRect(9, 15 + yOff, 12, 5, '#121833');
      p.fillRect(10, 16 + yOff, 10, 3, mode === 1 ? '#ffe859' : '#38e8ff');
      p.fillRect(11, 16 + yOff, 3, 1, '#ffffff');
      if (mode === 1) drawTelegraphSparks(p, 9);
    });
  }

  // W3 Brute: Aegis Riot-Mech (armored cyber trooper with glowing cyan plasma riot shield)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 2, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Heavy armored mech body
      p.shadedRect(14, 10 + bob, 17, 21, ['#3c4b85', '#232c59', '#141938']);
      p.fillRect(16, 12 + bob, 12, 4, '#12162e');
      p.fillRect(16, 13 + bob, 10, 2, rage ? '#ff3d68' : '#ff4da6');
      p.set(17, 13 + bob, '#ffffff');
      // Shoulder cannon/antenna
      p.fillRect(26, 5 + bob, 3, 7, '#6476b8');
      p.fillRect(25, 4 + bob, 5, 2, '#38e8ff');
      // Heavy mech boots
      p.fillRect(15, 30 + (f === 0 ? 0 : -1), 6, 7, '#1d2447');
      p.fillRect(24, 30 + (f === 1 ? 0 : -1), 6, 7, '#1d2447');
      // Prominent left-facing Energy Riot Shield (cracked when rage!)
      p.shadedRect(5, 11 + bob, 8, 21, rage ? ['#ff5c8d', '#a8224e', '#4d1028'] : ['#8ef7ff', '#28b8e8', '#155685']);
      p.fillRect(7, 13 + bob, 3, 16, '#ffffff');
      if (rage) applyBruteCracks(p, 16, 21 + bob, '#38e8ff', '#ffe859');
    });
  }

  // ==========================================================================
  // ROW 3 — W4: STARLIGHT ROOFTOPS
  // Patroller: Alley Bandit-Raccoon | Hopper: Gutter Spring-Toad
  // Flyer: Crescent Night-Owl       | Brute: Iron Gargoyle Hound
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Alley Bandit-Raccoon (masked rooftop critter dashing left with ringed tail)
    stampCreature(atlas, f, 3, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Ringed bushy tail on right
      p.fillEllipse(32, 23 + bob, 6, 4, '#7d8a9e');
      p.fillRect(29, 20 + bob, 2, 6, '#262c38');
      p.fillRect(33, 20 + bob, 2, 6, '#262c38');
      // Dashing body
      p.fillEllipse(21, 25 + bob, 9, 6, '#566275');
      p.fillEllipse(20, 23 + bob, 8, 4, '#8896ab');
      // Head + pointy ears + iconic bandit eye mask
      p.fillEllipse(12, 20 + bob, 7, 6, '#7d8a9e');
      p.fillRect(10, 12 + bob, 3, 5, '#465061');
      p.fillRect(15, 12 + bob, 3, 5, '#465061');
      p.fillRect(6, 18 + bob, 10, 4, '#1b202b');
      p.fillRect(5, 21 + bob, 5, 3, '#dbe4f0');
      p.set(5, 21 + bob, '#1b202b');
      drawEye(p, 8, 19 + bob, '#ffe26b', true, 3);
      // Running paws
      p.fillRect(11 + f * 3, 30, 4, 6, '#262c38');
      p.fillRect(23 - f * 3, 30, 4, 6, '#262c38');
    });

    // Crescent Night-Owl (horned starlight owl with wide amber eyes & swept wings)
    stampCreature(atlas, 5 + f, 3, (p) => {
      const wy = f === 0 ? 10 : 21;
      // Wide crescent wings
      p.fillEllipse(9, wy + 2, 7, 4, '#4e4270');
      p.fillEllipse(31, wy + 2, 7, 4, '#4e4270');
      p.fillRect(5, wy, 8, 2, '#9a8cc4');
      p.fillRect(27, wy, 8, 2, '#9a8cc4');
      // Plump owl body + feather chest
      p.fillEllipse(20, 20, 8, 8, '#3f355c');
      p.fillEllipse(20, 22, 6, 5, '#7e70a6');
      p.fillRect(17, 21, 6, 2, '#c8bee6');
      // Horned ear tufts + golden crescent mark
      p.fillRect(12, 10, 3, 5, '#594b80');
      p.fillRect(25, 10, 3, 5, '#594b80');
      p.fillRect(19, 13, 2, 2, '#ffe859');
      // Huge amber eyes + hooked beak
      drawEye(p, 14, 16, '#ffe26b', false, 4);
      drawEye(p, 22, 16, '#ffe26b', false, 4);
      p.fillRect(19, 20, 2, 3, '#ffad42');
    }, { centered: true });
  }

  // W4 Hopper: Gutter Spring-Toad (moonlit slate-blue frog with puffed glowing throat)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 3, (p) => {
      const yOff = mode === 1 ? 4 : mode === 2 ? -5 : 0;
      p.fillEllipse(21, 25 + yOff, 11, 7, '#3d5173');
      p.fillEllipse(20, 23 + yOff, 9, 5, '#6684b5');
      p.fillRect(16, 18 + yOff, 8, 2, '#a8c8f5');
      // Puffed glowing vocal sac throat on left!
      p.fillEllipse(11, 26 + yOff, mode === 1 ? 6 : 4, mode === 1 ? 5 : 4, mode === 1 ? '#ffe859' : '#85e8ff');
      p.set(9, 24 + yOff, '#ffffff');
      // Bulging rooftop toad eyes
      p.fillEllipse(13, 17 + yOff, 4, 4, '#506a94');
      p.fillEllipse(20, 17 + yOff, 4, 4, '#506a94');
      drawEye(p, 11, 16 + yOff, mode === 1 ? '#ffe859' : '#ffad42', mode !== 0, 3);
      drawEye(p, 18, 16 + yOff, mode === 1 ? '#ffe859' : '#ffad42', mode !== 0, 3);
      // Webbed feet
      p.fillRect(9, 32 + yOff, 8, 4, '#2d3c57');
      p.fillRect(23, 32 + yOff, 8, 4, '#2d3c57');
      if (mode === 1) drawTelegraphSparks(p, 10);
    });
  }

  // W4 Brute: Iron Gargoyle Hound (stone-plated rooftop beast with cyan eyes & back spikes)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 3, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Stone gargoyle wing ridge & back spikes
      p.fillRect(17, 7 + bob, 4, 6, '#7a8a9e');
      p.fillRect(23, 8 + bob, 4, 6, '#7a8a9e');
      p.fillRect(29, 10 + bob, 3, 5, '#596678');
      // Heavy stone torso
      p.shadedRect(13, 13 + bob, 20, 16, ['#8c9db3', '#5c6b80', '#384354']);
      // Fierce hound head + jaws + iron collar
      p.shadedRect(5, 13 + bob, 11, 12, ['#7b8ca3', '#505e73', '#303a4a']);
      p.fillRect(5, 22 + bob, 7, 3, '#d8e3f2'); // Fangs
      p.fillRect(14, 15 + bob, 3, 11, '#262d3b');
      drawEye(p, 7, 16 + bob, rage ? '#ff3d68' : '#48e8ff', true, 3);
      // Heavy stone claws
      p.fillRect(11, 28 + (f === 0 ? 0 : -1), 6, 9, '#384354');
      p.fillRect(25, 28 + (f === 1 ? 0 : -1), 6, 9, '#384354');
      p.fillRect(9, 34 + (f === 0 ? 0 : -1), 3, 3, '#c8d6e8');
      if (rage) applyBruteCracks(p, 21, 21 + bob, '#48e8ff', '#ff5478');
    });
  }

  // ==========================================================================
  // ROW 4 — W5: CLOUD KINGDOM
  // Patroller: Nimbus Storm-Imp | Hopper: Halo Sky-Hare
  // Flyer: Sun-Zephyr Griffin   | Brute: Aurelia Sky-Golem
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Nimbus Storm-Imp (grumpy thunder-cloud gremlin with lightning brows & feet!)
    stampCreature(atlas, f, 4, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Dark storm-cloud body (high contrast against bright sky!)
      p.fillEllipse(20, 22 + bob, 11, 8, '#364669');
      p.fillEllipse(14, 18 + bob, 6, 5, '#566d99');
      p.fillEllipse(25, 18 + bob, 6, 5, '#566d99');
      p.fillEllipse(20, 16 + bob, 7, 5, '#7c96c7');
      // Grumpy gold lightning horns/eyebrows
      p.line(11, 17 + bob, 16, 19 + bob, '#ffe859');
      p.line(23, 17 + bob, 19, 19 + bob, '#ffe859');
      drawEye(p, 12, 20 + bob, '#ffe859', true, 3);
      drawEye(p, 19, 20 + bob, '#ffe859', true, 3);
      // Little crackling feet
      p.fillRect(13 + f * 2, 30, 4, 6, '#ffe859');
      p.fillRect(23 - f * 2, 30, 4, 6, '#ffe859');
    });

    // Sun-Zephyr Griffin (golden-crested wind-bird with crisp white feathered wings)
    stampCreature(atlas, 5 + f, 4, (p) => {
      const wy = f === 0 ? 9 : 21;
      // Swept sky-feathered wings
      p.fillEllipse(22, wy + 2, 10, 4, '#dce8f7');
      p.fillRect(15, wy, 14, 2, '#ffffff');
      p.fillRect(18, wy + 4, 10, 2, '#62a4e8');
      // Golden griffin body & tail
      p.fillEllipse(20, 21, 9, 6, '#d99626');
      p.fillEllipse(19, 19, 7, 4, '#ffd859');
      p.fillRect(29, 19, 7, 4, '#f2a838');
      // Head, crest & sharp beak left
      p.fillEllipse(11, 18, 5, 5, '#ffffff');
      p.fillRect(12, 11, 5, 3, '#ffd859');
      p.fillRect(4, 18, 5, 3, '#ff8c2b');
      drawEye(p, 9, 16, '#2b6fd9', true, 3);
    }, { centered: true });
  }

  // W5 Hopper: Halo Sky-Hare (azure winged cloud-rabbit with golden ear-crest)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 4, (p) => {
      const yOff = mode === 1 ? 4 : mode === 2 ? -5 : 0;
      // Floating golden halo above head
      p.strokeRect(13, 6 + yOff, 12, 3, '#ffd859');
      // Long azure bunny ears
      p.fillRect(15, 10 + yOff, 3, 9, '#3988db');
      p.fillRect(21, 10 + yOff, 3, 9, '#3988db');
      p.fillRect(16, 11 + yOff, 1, 6, '#ffffff');
      // Plump sky-blue rabbit body + tiny back wings
      p.fillEllipse(20, 24 + yOff, 10, 7, '#296ec2');
      p.fillEllipse(19, 22 + yOff, 9, 5, '#68b8ff');
      p.fillRect(28, 19 + yOff, 6, 4, '#ffffff');
      drawEye(p, 12, 21 + yOff, mode === 1 ? '#ffe859' : '#ff62a8', mode !== 0, 3);
      drawEye(p, 18, 21 + yOff, mode === 1 ? '#ffe859' : '#ff62a8', mode !== 0, 3);
      // Paws
      p.fillRect(11, 31 + yOff, 6, 5, '#ffffff');
      p.fillRect(22, 31 + yOff, 7, 5, '#ffffff');
      if (mode === 1) drawTelegraphSparks(p, 10);
    });
  }

  // W5 Brute: Aurelia Sky-Golem (gold-trimmed marble knight construct with thunder core)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 4, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Golden crest helmet
      p.fillRect(15, 4 + bob, 8, 5, '#ffd859');
      p.shadedRect(12, 8 + bob, 14, 9, ['#dce8f7', '#a8bed9', '#6e84a3']);
      p.fillRect(12, 12 + bob, 9, 3, '#1e2c4a');
      p.fillRect(13, 13 + bob, 7, 1, rage ? '#ff3d68' : '#38e8ff');
      // Broad gold-rimmed marble shoulders & thunder core
      p.shadedRect(8, 16 + bob, 22, 15, ['#e8f2fc', '#b4c9e0', '#7389a6']);
      p.strokeRect(8, 16 + bob, 22, 4, '#ffd859');
      p.fillEllipse(18, 24 + bob, 4, 4, rage ? '#ff3d68' : '#38e8ff');
      p.fillRect(17, 23 + bob, 2, 2, '#ffffff');
      // Golem pillar legs
      p.fillRect(10, 30 + (f === 0 ? 0 : -1), 7, 7, '#6e84a3');
      p.fillRect(21, 30 + (f === 1 ? 0 : -1), 7, 7, '#6e84a3');
      if (rage) applyBruteCracks(p, 19, 23 + bob);
    });
  }

  // ==========================================================================
  // ROW 5 — W6: PASTEL ARCADE STREET
  // Patroller: Pixel Chomp-Pet | Hopper: Gacha Slime-Roo
  // Flyer: Chiptune Pixie-Bot  | Brute: Claw-Crane Juggernaut
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Pixel Chomp-Pet (walking pastel virtual-pet critter with chomping jaw)
    stampCreature(atlas, f, 5, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Round pastel pink/mint pixel-pet body
      p.fillEllipse(21, 22 + bob, 11, 10, '#cf468a');
      p.fillEllipse(20, 20 + bob, 10, 8, '#ff78ba');
      p.fillRect(15, 13 + bob, 10, 3, '#ffd1e8');
      // Chomping left jaw
      const mouthH = f === 0 ? 6 : 2;
      p.fillRect(8, 21 + bob, 8, mouthH, '#291233');
      p.fillRect(9, 21 + bob, 2, 2, '#ffffff');
      p.fillRect(13, 21 + bob, 2, 2, '#ffffff');
      // Cute star antenna + sparkling arcade eye
      p.fillRect(21, 8 + bob, 2, 5, '#7bf0e3');
      p.fillRect(20, 7 + bob, 4, 2, '#ffe859');
      drawEye(p, 15, 16 + bob, '#5cf2ff', false, 4);
      // Sneakers!
      p.fillRect(13 + f * 3, 31, 6, 5, '#5cf2ff');
      p.fillRect(23 - f * 3, 31, 6, 5, '#ffe859');
    });

    // Chiptune Pixie-Bot (winged pastel cassette-fairy with equalizer eyes)
    stampCreature(atlas, 5 + f, 5, (p) => {
      const wy = f === 0 ? 9 : 19;
      // Pastel mint pixel fairy wings
      p.fillEllipse(9, wy + 2, 6, 4, '#7bf0e3');
      p.fillEllipse(31, wy + 2, 6, 4, '#7bf0e3');
      p.fillRect(6, wy + 1, 6, 2, '#ffffff');
      p.fillRect(28, wy + 1, 6, 2, '#ffffff');
      // Cassette-body frame
      p.shadedRect(13, 13, 14, 14, ['#ff99cc', '#e05ca3', '#9e3371']);
      p.fillRect(15, 16, 10, 6, '#1f1736');
      // Equalizer eyes!
      p.fillRect(16, 17 + f, 2, 4 - f, '#7bf0e3');
      p.fillRect(19, 18 - f, 2, 3 + f, '#ffe859');
      p.fillRect(22, 17 + f, 2, 4 - f, '#ff6ea8');
      p.fillRect(17, 24, 6, 2, '#ffe859');
    }, { centered: true });
  }

  // W6 Hopper: Gacha Slime-Roo (bouncy bubblegum capsule-slime with star antennae)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 5, (p) => {
      const yOff = mode === 1 ? 5 : mode === 2 ? -5 : 0;
      const rx = mode === 1 ? 12 : 9;
      const ry = mode === 1 ? 7 : 10;
      // Star antennae
      p.fillRect(13, 9 + yOff, 2, 6, '#ffe859');
      p.fillRect(24, 9 + yOff, 2, 6, '#ffe859');
      p.fillRect(12, 8 + yOff, 4, 2, '#ffffff');
      p.fillRect(23, 8 + yOff, 4, 2, '#ffffff');
      // Top clear dome + bottom pink capsule shell
      p.fillEllipse(20, 23 + yOff, rx, ry, '#cf52b8');
      p.fillEllipse(19, 20 + yOff, rx - 1, Math.max(4, ry - 3), '#9cf7ff');
      p.fillRect(13, 16 + yOff, 6, 2, '#ffffff');
      p.fillRect(11, 24 + yOff, 18, 2, '#ffe859');
      drawEye(p, 13, 21 + yOff, mode === 1 ? '#ffe859' : '#261442', mode !== 0, 3);
      drawEye(p, 20, 21 + yOff, mode === 1 ? '#ffe859' : '#261442', mode !== 0, 3);
      if (mode === 1) drawTelegraphSparks(p, 9);
    });
  }

  // W6 Brute: Claw-Crane Juggernaut (pastel arcade mech with twin steel crane claws & glass dome)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 5, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Glass dome top + glowing prize brain
      p.fillEllipse(20, 12 + bob, 9, 6, '#9cf7ff');
      p.fillEllipse(20, 12 + bob, 5, 4, rage ? '#ff3d68' : '#ffe859');
      p.set(16, 9 + bob, '#ffffff');
      // Pastel arcade cabinet chassis
      p.shadedRect(12, 16 + bob, 18, 15, ['#ffb8dc', '#ff70b5', '#b83c7a']);
      p.fillRect(14, 19 + bob, 12, 6, '#211838');
      drawEye(p, 15, 20 + bob, rage ? '#ff3d68' : '#7bf0e3', true, 3);
      drawEye(p, 21, 20 + bob, rage ? '#ff3d68' : '#7bf0e3', true, 3);
      // Giant steel crane claw extending left!
      p.fillRect(5, 19 + bob, 8, 3, '#c8d6e8');
      p.fillRect(4, 15 + bob, 3, 5, '#8fa2bd');
      p.fillRect(4, 21 + bob, 3, 5, '#8fa2bd');
      // Tread feet
      p.fillRect(12, 31 + (f === 0 ? 0 : -1), 7, 6, '#4d3a73');
      p.fillRect(22, 31 + (f === 1 ? 0 : -1), 7, 6, '#4d3a73');
      if (rage) applyBruteCracks(p, 21, 23 + bob, '#7bf0e3', '#ffe859');
    });
  }

  // ==========================================================================
  // ROW 6 — W7: SUNSET MESA CANYON
  // Patroller: Sandstone Armadillo | Hopper: Cactus Jackrabbit
  // Flyer: Mesa Vulture-Wyvern     | Brute: Obsidian Scorpion-Tank
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Sandstone Armadillo (segmented terracotta armor bands scuttling left)
    stampCreature(atlas, f, 6, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Segmented terracotta dome
      p.fillEllipse(22, 25 + bob, 11, 8, '#9e4522');
      p.fillEllipse(21, 23 + bob, 10, 6, '#d96e38');
      p.fillRect(17, 17 + bob, 2, 13, '#6e2c14');
      p.fillRect(22, 17 + bob, 2, 13, '#6e2c14');
      p.fillRect(27, 18 + bob, 2, 11, '#6e2c14');
      p.fillRect(16, 18 + bob, 10, 2, '#ffb56b');
      // Pointy armored snout + ears
      p.fillEllipse(10, 26 + bob, 6, 4, '#c45e30');
      p.fillRect(12, 19 + bob, 3, 4, '#e8874a');
      drawEye(p, 9, 24 + bob, '#ffe859', true, 3);
      // Fast digging claws
      p.fillRect(12 + f * 3, 32, 5, 5, '#5e2712');
      p.fillRect(24 - f * 3, 32, 5, 5, '#5e2712');
    });

    // Mesa Vulture-Wyvern (crimson-winged canyon raptor with hooked beak)
    stampCreature(atlas, 5 + f, 6, (p) => {
      const wy = f === 0 ? 8 : 22;
      // Crimson jagged wyvern wings
      p.fillEllipse(21, wy + 2, 11, 4, '#a62638');
      p.fillRect(13, wy, 15, 2, '#f25757');
      // Body & feathered neck ruff
      p.fillEllipse(20, 21, 8, 6, '#6e222e');
      p.fillEllipse(15, 20, 4, 5, '#f2d9b8');
      // Fierce head + hooked golden beak left
      p.fillEllipse(10, 18, 5, 5, '#b83244');
      p.fillRect(4, 18, 5, 3, '#ffd859');
      p.fillRect(4, 21, 2, 2, '#d99626');
      drawEye(p, 8, 16, '#ffe859', true, 3);
    }, { centered: true });
  }

  // W7 Hopper: Cactus Jackrabbit (prickly desert hare with bright yellow blossom ears)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 6, (p) => {
      const yOff = mode === 1 ? 4 : mode === 2 ? -5 : 0;
      // Tall prickly cactus ears + yellow flowers on tips!
      p.fillRect(14, 9 + yOff, 4, 10, '#36943c');
      p.fillRect(21, 9 + yOff, 4, 10, '#36943c');
      p.fillRect(14, 7 + yOff, 4, 3, '#ffe859');
      p.fillRect(21, 7 + yOff, 4, 3, '#ffe859');
      // Cactus hare body + spine ribs
      p.fillEllipse(20, 24 + yOff, 9, 7, '#297530');
      p.fillEllipse(19, 22 + yOff, 8, 5, '#59c752');
      p.set(27, 20 + yOff, '#ffe859');
      p.set(29, 24 + yOff, '#ffe859');
      drawEye(p, 13, 21 + yOff, mode === 1 ? '#ffe859' : '#ff5478', mode !== 0, 3);
      drawEye(p, 19, 21 + yOff, mode === 1 ? '#ffe859' : '#ff5478', mode !== 0, 3);
      // Jackrabbit kicking legs
      p.fillRect(10, 30 + yOff, 6, 6, '#297530');
      p.fillRect(23, 30 + yOff, 7, 6, '#297530');
      if (mode === 1) drawTelegraphSparks(p, 10);
    });
  }

  // W7 Brute: Obsidian Scorpion-Tank (heavy plated mesa scorpion with glowing stinger)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 6, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Arched segmented obsidian tail + blazing stinger overhead!
      p.fillRect(28, 12 + bob, 6, 14, '#3d2c42');
      p.fillRect(20, 7 + bob, 12, 5, '#594263');
      p.fillRect(15, 7 + bob, 6, 4, rage ? '#ff3d68' : '#ff9c38');
      p.fillRect(13, 9 + bob, 3, 3, '#ffe859');
      // Heavy armored scorpion chassis
      p.shadedRect(12, 18 + bob, 20, 13, ['#6e5378', '#44324d', '#241a2b']);
      p.fillRect(14, 20 + bob, 14, 2, '#f59c42');
      // Left pincer claw + glowing eyes
      p.fillRect(4, 21 + bob, 9, 6, '#594263');
      p.fillRect(3, 19 + bob, 4, 3, '#f59c42');
      p.fillRect(3, 26 + bob, 4, 3, '#f59c42');
      drawEye(p, 12, 20 + bob, rage ? '#ff3d68' : '#ffe859', true, 3);
      // Armored tread legs
      p.fillRect(12, 31 + (f === 0 ? 0 : -1), 5, 6, '#241a2b');
      p.fillRect(19, 31 + (f === 1 ? 0 : -1), 5, 6, '#241a2b');
      p.fillRect(26, 31 + (f === 0 ? 0 : -1), 5, 6, '#241a2b');
      if (rage) applyBruteCracks(p, 21, 24 + bob);
    });
  }

  // ==========================================================================
  // ROW 7 — W8: ENCHANTED DUNGEON KEEP
  // Patroller: Violet Shadow-Slime | Hopper: Cursed Mimic-Imp
  // Flyer: Vampire Rune-Bat        | Brute: Crimson Warlock-Knight
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Violet Shadow-Slime (oozing royal-purple slime with fierce gold eyes & fangs)
    stampCreature(atlas, f, 7, (p) => {
      const sq = f === 1 ? 2 : 0;
      p.fillEllipse(20, 27 + sq, 12 + sq, 9 - sq, '#4a1b80');
      p.fillEllipse(19, 25 + sq, 10 + sq, 7 - sq, '#9647eb');
      p.fillRect(13, 19 + sq, 11, 3, '#e0b8ff');
      // Slime drips
      p.fillRect(9, 32, 4, 4, '#6d2eb5');
      p.fillRect(28, 31, 4, 5, '#6d2eb5');
      // Fierce gold eyes + fangs
      drawEye(p, 12, 23 + sq, '#ffe859', true, 4);
      drawEye(p, 20, 23 + sq, '#ffe859', true, 4);
      p.fillRect(14, 29 + sq, 2, 3, '#ffffff');
      p.fillRect(20, 29 + sq, 2, 3, '#ffffff');
    });

    // Vampire Rune-Bat (fanged purple bat with crimson eyes & jagged wings)
    stampCreature(atlas, 5 + f, 7, (p) => {
      const wy = f === 0 ? 9 : 21;
      // Jagged bat wings with arcane rune accents
      p.fillRect(3, wy, 13, 6, '#5c239c');
      p.fillRect(24, wy, 13, 6, '#5c239c');
      p.fillRect(5, wy + 1, 9, 2, '#b370ff');
      p.fillRect(26, wy + 1, 9, 2, '#b370ff');
      p.fillRect(4, wy + 6, 3, 2, '#421675');
      p.fillRect(33, wy + 6, 3, 2, '#421675');
      // Bat head & ears
      p.fillEllipse(20, 20, 6, 6, '#3c1566');
      p.fillRect(15, 11, 3, 5, '#5c239c');
      p.fillRect(22, 11, 3, 5, '#5c239c');
      drawEye(p, 15, 18, '#ff3d68', true, 3);
      drawEye(p, 21, 18, '#ff3d68', true, 3);
      p.fillRect(17, 23, 2, 2, '#ffffff');
      p.fillRect(21, 23, 2, 2, '#ffffff');
    }, { centered: true });
  }

  // W8 Hopper: Cursed Mimic-Imp (horned goblin-imp with wicked grin & glowing rune belly)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 7, (p) => {
      const yOff = mode === 1 ? 4 : mode === 2 ? -5 : 0;
      // Curved imp horns
      p.fillRect(12, 8 + yOff, 3, 6, '#ffd859');
      p.fillRect(24, 8 + yOff, 3, 6, '#ffd859');
      // Crimson-violet imp body + glowing cyan rune on belly
      p.fillEllipse(20, 23 + yOff, 9, 8, '#6e1d4a');
      p.fillEllipse(19, 21 + yOff, 8, 6, '#b83270');
      p.fillRect(17, 25 + yOff, 4, 4, '#48e8ff');
      p.set(18, 26 + yOff, '#ffffff');
      // Wicked grin + glowing eyes
      drawEye(p, 13, 18 + yOff, mode === 1 ? '#ffe859' : '#ffdf73', true, 3);
      drawEye(p, 20, 18 + yOff, mode === 1 ? '#ffe859' : '#ffdf73', true, 3);
      p.fillRect(14, 22 + yOff, 8, 2, '#ffffff');
      // Imp feet
      p.fillRect(12, 31 + yOff, 5, 5, '#471230');
      p.fillRect(23, 31 + yOff, 5, 5, '#471230');
      if (mode === 1) drawTelegraphSparks(p, 10);
    });
  }

  // W8 Brute: Crimson Warlock-Knight (armored ruby battle-mage with horned helm & crystal staff)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 7, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Horned obsidian/crimson helm
      p.fillRect(12, 5 + bob, 3, 6, '#ffd859');
      p.fillRect(24, 5 + bob, 3, 6, '#ffd859');
      p.shadedRect(13, 8 + bob, 13, 10, ['#eb3b5a', '#a81c3a', '#590d20']);
      p.fillRect(14, 12 + bob, 9, 4, '#140c1c');
      drawEye(p, 15, 13 + bob, rage ? '#ffffff' : '#ffe859', true, 2);
      drawEye(p, 19, 13 + bob, rage ? '#ffffff' : '#ffe859', true, 2);
      // Armored cloak & pauldrons
      p.shadedRect(11, 17 + bob, 17, 16, ['#d12848', '#8f1630', '#4d0a1a']);
      p.fillRect(13, 19 + bob, 13, 3, '#ffd859');
      // Arcane staff held forward (left)
      p.fillRect(6, 10 + bob, 3, 25, '#6e472b');
      p.fillEllipse(7, 9 + bob, 4, 4, rage ? '#ff3d68' : '#48e8ff');
      p.set(6, 8 + bob, '#ffffff');
      // Armored greaves
      p.fillRect(13, 32 + (f === 0 ? 0 : -1), 5, 5, '#3b2e4d');
      p.fillRect(22, 32 + (f === 1 ? 0 : -1), 5, 5, '#3b2e4d');
      if (rage) applyBruteCracks(p, 19, 24 + bob, '#48e8ff', '#ffe859');
    });
  }

  // ==========================================================================
  // ROW 8 — W9: SYNTHWAVE CRYSTAL COAST
  // Patroller: Laser Hermit-Crab | Hopper: Prism Jelly-Hopper
  // Flyer: Neon Sky-Manta        | Brute: Amethyst Sea-Titan
  // ==========================================================================
  for (let f = 0; f < 2; f++) {
    // Laser Hermit-Crab (amethyst crystal spiral shell on neon-cyan legs with visor eyes)
    stampCreature(atlas, f, 8, (p) => {
      const bob = f === 1 ? -1 : 0;
      // Glowing neon-cyan crab legs
      for (let i = 0; i < 3; i++) {
        const lx = 11 + i * 7;
        const lift = (i + f) % 2 === 0 ? 0 : -2;
        p.fillRect(lx, 31 + lift, 3, 6, '#38e8ff');
      }
      // Faceted amethyst crystal shell on back
      p.fillEllipse(24, 21 + bob, 10, 9, '#7a26c4');
      p.fillEllipse(23, 19 + bob, 8, 7, '#c759ff');
      p.fillRect(20, 14 + bob, 5, 4, '#ffffff');
      p.fillRect(27, 17 + bob, 4, 6, '#ff52b8');
      // Synthwave crab head + neon pincer left
      p.fillEllipse(12, 26 + bob, 6, 5, '#ff52b8');
      p.fillRect(4, 24 + bob - f, 6, 4, '#38e8ff');
      drawEye(p, 9, 23 + bob, '#ffe859', true, 3);
    });

    // Neon Sky-Manta (gliding synthwave manta ray with glowing cyan wingtips)
    stampCreature(atlas, 5 + f, 8, (p) => {
      const wy = f === 0 ? 11 : 22;
      // Gliding wide manta wings
      p.fillEllipse(20, 20, 13, 5, '#4c2694');
      p.fillEllipse(19, 19, 11, 3, '#9c4dff');
      p.fillRect(6, wy, 10, 4, '#48e8ff');
      p.fillRect(24, wy, 10, 4, '#48e8ff');
      p.fillRect(8, wy + 1, 6, 2, '#ffffff');
      // Long neon whip tail right
      p.line(31, 20, 38, 17 + f * 4, '#ff52b8');
      // Horned manta head left + glowing eyes
      p.fillRect(5, 18, 4, 2, '#ff52b8');
      p.fillRect(5, 22, 4, 2, '#ff52b8');
      drawEye(p, 11, 18, '#ffe859', false, 3);
    }, { centered: true });
  }

  // W9 Hopper: Prism Jelly-Hopper (bioluminescent bouncing crystal frog with pink crest)
  for (let mode = 0; mode < 3; mode++) {
    stampCreature(atlas, 2 + mode, 8, (p) => {
      const yOff = mode === 1 ? 4 : mode === 2 ? -5 : 0;
      // Glowing pink dorsal crystal crest
      p.fillRect(16, 10 + yOff, 3, 7, '#ff52b8');
      p.fillRect(21, 12 + yOff, 3, 6, '#ff52b8');
      // Bioluminescent translucent body
      p.fillEllipse(20, 24 + yOff, 10, 7, '#2985c4');
      p.fillEllipse(19, 22 + yOff, 9, 5, '#5cf2ff');
      p.fillRect(15, 18 + yOff, 7, 2, '#ffffff');
      drawEye(p, 12, 20 + yOff, mode === 1 ? '#ffe859' : '#ff3d9a', mode !== 0, 3);
      drawEye(p, 18, 20 + yOff, mode === 1 ? '#ffe859' : '#ff3d9a', mode !== 0, 3);
      // Glowing tentacle-legs
      p.fillRect(11, 31 + yOff, 5, 6, '#c759ff');
      p.fillRect(23, 31 + yOff, 6, 6, '#c759ff');
      if (mode === 1) drawTelegraphSparks(p, 10);
    });
  }

  // W9 Brute: Amethyst Sea-Titan (faceted crystal-armored leviathan golem with blazing core)
  for (let f = 0; f < 3; f++) {
    stampCreature(atlas, 7 + f, 8, (p) => {
      const bob = f === 1 ? -1 : 0;
      const rage = f === 2;
      // Crown of amethyst spires
      p.fillRect(13, 4 + bob, 4, 8, '#c759ff');
      p.fillRect(19, 3 + bob, 4, 9, '#48e8ff');
      p.fillRect(25, 5 + bob, 4, 7, '#ff52b8');
      // Massive faceted obsidian & crystal torso
      p.shadedRect(9, 12 + bob, 22, 19, ['#6b3ea8', '#3c1e6e', '#1e0e3d']);
      p.fillRect(10, 14 + bob, 14, 4, '#140929');
      p.fillRect(11, 15 + bob, 11, 2, rage ? '#ff3d68' : '#48e8ff');
      p.set(12, 15 + bob, '#ffffff');
      // Blazing diamond chest core
      p.fillEllipse(19, 24 + bob, 5, 4, rage ? '#ff3d68' : '#ff52b8');
      p.fillRect(18, 23 + bob, 3, 2, '#ffffff');
      // Crystal fist forward
      p.fillRect(4, 18 + bob, 6, 9, '#48e8ff');
      p.fillRect(5, 19 + bob, 2, 6, '#ffffff');
      // Heavy titan legs
      p.fillRect(11, 30 + (f === 0 ? 0 : -1), 7, 7, '#29144f');
      p.fillRect(22, 30 + (f === 1 ? 0 : -1), 7, 7, '#29144f');
      if (rage) applyBruteCracks(p, 19, 23 + bob, '#48e8ff', '#ffe859');
    });
  }

  atlas.save(path.join(OUT_RUN, 'creatures-biomes.png'));
}

// Allow running directly via `node scripts/build-creatures-atlas.mjs`
if (process.argv[1] && process.argv[1].endsWith('build-creatures-atlas.mjs')) {
  buildCreaturesAtlas();
  console.log('[build-creatures-atlas] Generated creatures-biomes.png (800x720, 36 unique creatures)');
}
