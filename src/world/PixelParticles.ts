import * as THREE from 'three';

type ParticleKind = 'heart' | 'zzz' | 'puff' | 'mote' | 'ripple';

interface Particle {
  mesh: THREE.Mesh;
  kind: ParticleKind;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  active: boolean;
}

function makePixelCanvasTex(rows: string[], palette: Record<string, string>): THREE.CanvasTexture {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = palette[rows[y][x]];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zero-asset procedural pixel particle emitter for HD-2D room life:
 * floating hearts, sleep zZz, sprint puffs, sunlit dust motes, and floor click ripples.
 */
export class PixelParticles {
  readonly group = new THREE.Group();
  private readonly textures: Record<ParticleKind, THREE.CanvasTexture>;
  private readonly geo = new THREE.PlaneGeometry(1, 1);
  private readonly pool: Particle[] = [];
  private moteTimer = 0;
  private readonly reducedMotion: boolean;

  constructor() {
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.textures = {
      heart: makePixelCanvasTex(
        [
          '.rr.rr.',
          'rPrrrRr',
          'rrrrrRr',
          '.rrrrr.',
          '..rrr..',
          '...r...',
        ],
        { r: '#ff6699', P: '#ffb8d0', R: '#cc2b63' }
      ),
      zzz: makePixelCanvasTex(
        [
          'cccc.',
          '...c.',
          '..c..',
          '.c...',
          'ccccc',
        ],
        { c: '#a8d8ff' }
      ),
      puff: makePixelCanvasTex(
        [
          '.ww.',
          'wwww',
          'wggw',
          '.gg.',
        ],
        { w: '#f5efe6', g: '#c8bfb3' }
      ),
      mote: makePixelCanvasTex(
        [
          '.y.',
          'yYy',
          '.y.',
        ],
        { y: '#ffe89c', Y: '#ffffff' }
      ),
      ripple: makePixelCanvasTex(
        [
          '...c...',
          '..c.c..',
          '.c...c.',
          'c.....c',
          '.c...c.',
          '..c.c..',
          '...c...',
        ],
        { c: '#5ce1e6' }
      ),
    };
  }

  private spawn(
    kind: ParticleKind,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxAge: number
  ) {
    if (this.reducedMotion && kind !== 'ripple') return;
    let p = this.pool.find((item) => !item.active && item.kind === kind);
    if (!p && this.pool.length < 56) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures[kind],
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      if (kind === 'ripple') {
        mesh.rotation.x = -Math.PI / 2;
      }
      mesh.renderOrder = 20;
      this.group.add(mesh);
      p = { mesh, kind, age: 0, maxAge, vx, vy, vz, baseScale: scale, active: false };
      this.pool.push(p);
    }
    if (!p) return;
    p.active = true;
    p.age = 0;
    p.maxAge = maxAge;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.baseScale = scale;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.set(scale, scale, 1);
    (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
    p.mesh.visible = true;
  }

  spawnHearts(x: number, y: number, z: number, count = 3) {
    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * 0.55;
      this.spawn(
        'heart',
        x + ox,
        y + i * 0.12,
        z + 0.15,
        (Math.random() - 0.5) * 0.25,
        0.75 + Math.random() * 0.35,
        0,
        0.24 + Math.random() * 0.08,
        0.95 + Math.random() * 0.35
      );
    }
  }

  spawnZzz(x: number, y: number, z: number) {
    this.spawn('zzz', x + 0.15, y, z + 0.12, 0.18, 0.42, 0, 0.2, 1.5);
  }

  spawnDustPuff(x: number, z: number, dirX: number) {
    this.spawn(
      'puff',
      x - dirX * 0.22,
      0.1,
      z + 0.04,
      -dirX * (0.45 + Math.random() * 0.35),
      0.28 + Math.random() * 0.18,
      (Math.random() - 0.5) * 0.15,
      0.18,
      0.38
    );
  }

  spawnClickRipple(x: number, z: number) {
    this.spawn('ripple', x, 0.02, z, 0, 0, 0, 0.28, 0.45);
  }

  update(dt: number, sunlitAnchors: Array<{ x: number; y: number; z: number }>) {
    if (!this.reducedMotion && sunlitAnchors.length > 0) {
      this.moteTimer += dt;
      if (this.moteTimer >= 0.7) {
        this.moteTimer = 0;
        const a = sunlitAnchors[Math.floor(Math.random() * sunlitAnchors.length)];
        this.spawn(
          'mote',
          a.x + (Math.random() - 0.5) * 2.2,
          a.y + (Math.random() - 0.5) * 2.0,
          a.z + (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 0.14,
          0.08 + Math.random() * 0.08,
          (Math.random() - 0.5) * 0.06,
          0.09,
          3.2
        );
      }
    }

    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      if (p.kind === 'ripple') {
        const s = p.baseScale * (1 + t * 2.2);
        p.mesh.scale.set(s, s, 1);
        mat.opacity = 1 - t;
      } else if (p.kind === 'mote') {
        p.mesh.position.x += p.vx * dt + Math.sin(p.age * 2.2) * 0.04 * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        mat.opacity = Math.sin(t * Math.PI) * 0.55;
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const s = p.kind === 'puff' ? p.baseScale * (1 + t * 0.7) : p.baseScale;
        p.mesh.scale.set(s, s, 1);
        mat.opacity = t < 0.7 ? 1 : (1 - t) / 0.3;
      }
    }
  }

  dispose() {
    this.geo.dispose();
    for (const p of this.pool) {
      (p.mesh.material as THREE.Material).dispose();
    }
    this.pool.length = 0;
    for (const tex of Object.values(this.textures)) {
      tex.dispose();
    }
  }
}
