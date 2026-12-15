import * as THREE from 'three';
import { loadPixelTexture } from '../pixelTexture';

function createYarnTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Cozy knitted coral-pink yarn strand bands with crisp pixel shading
    ctx.fillStyle = '#e85d75';
    ctx.fillRect(0, 0, 32, 32);
    const stripes = ['#ff859d', '#c73e58', '#f26d85', '#a62c44'];
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const wave = Math.floor((x + Math.sin(y * 0.45) * 3 + y * 0.7) / 3) % stripes.length;
        ctx.fillStyle = stripes[(wave + stripes.length) % stripes.length];
        if ((x + y) % 2 === 0) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Cross-wound yarn wraps
    ctx.fillStyle = '#ffa6b8';
    for (let i = 0; i < 32; i++) {
      ctx.fillRect(i, (i * 2) % 32, 2, 1);
      ctx.fillRect(i, (32 - i + 8) % 32, 1, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const RADIUS = 0.28;
const ROLL_AXIS = new THREE.Vector3();
const DELTA_Q = new THREE.Quaternion();

/**
 * 3D non-clickable knitted yarn ball with floor rolling physics, wall/furniture
 * rebounds, Yato collision kicks/bounces, and playful Minchu batting.
 */
export class YarnBall {
  readonly group = new THREE.Group();
  private readonly ballMesh: THREE.Mesh;
  private readonly shadowMesh: THREE.Mesh;
  private readonly yarnTex: THREE.CanvasTexture;

  x = 1.65;
  z = 1.95;
  vx = 0;
  vz = 0;

  private readonly minX: number;
  private readonly maxX: number;
  private readonly minZ: number;
  private readonly maxZ: number;
  private playerKickCooldown = 0;
  private catBatCooldown = 0;

  constructor(bounds: { minX: number; maxX: number; depthLanes: number[] }) {
    this.minX = bounds.minX + 0.35;
    this.maxX = bounds.maxX - 0.35;
    this.minZ = Math.min(...bounds.depthLanes) - 0.1;
    this.maxZ = Math.max(...bounds.depthLanes) + 0.35;

    this.yarnTex = createYarnTexture();
    const geo = new THREE.SphereGeometry(RADIUS, 12, 10);
    const mat = new THREE.MeshStandardMaterial({
      map: this.yarnTex,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.ballMesh = new THREE.Mesh(geo, mat);
    this.ballMesh.position.set(0, RADIUS, 0);

    const shadowTex = loadPixelTexture('./assets/sprites/ui/shadow-ellipse.png');
    this.shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(RADIUS * 2.1, RADIUS * 1.15),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      })
    );
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.set(0, 0.011, 0.02);

    this.group.add(this.shadowMesh);
    this.group.add(this.ballMesh);
    this.group.position.set(this.x, 0, this.z);
  }

  /** Called by Minchu when she playfully bats the yarn ball across the room. */
  batToward(targetX: number, targetZ: number, speed = 3.8) {
    if (this.catBatCooldown > 0) return;
    this.catBatCooldown = 1.4;
    const dx = targetX - this.x + (Math.random() - 0.5) * 1.1;
    const dz = targetZ - this.z + (Math.random() - 0.5) * 0.7;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    this.vx = (dx / len) * speed;
    this.vz = (dz / len) * speed;
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    minchuX: number,
    minchuZ: number,
    minchuAwake: boolean,
    onBounce?: () => void,
    onPlayerKick?: () => void
  ) {
    if (this.playerKickCooldown > 0) this.playerKickCooldown -= dt;
    if (this.catBatCooldown > 0) this.catBatCooldown -= dt;

    // 1. Player shoe collision: kick forward when Yato walks into it, or bounce back if rolled into Yato!
    const pdx = this.x - playerX;
    const pdz = this.z - playerZ;
    const pDist = Math.hypot(pdx, pdz);
    const playerRadius = 0.68;
    if (pDist < playerRadius && pDist > 0.0001) {
      const nx = pdx / pDist;
      const nz = pdz / pDist;
      // Push outside player's shoe radius so ball never clips through Yato
      this.x = playerX + nx * playerRadius;
      this.z = playerZ + nz * playerRadius;

      const ballSpeed = Math.hypot(this.vx, this.vz);
      if (this.playerKickCooldown <= 0) {
        this.playerKickCooldown = 0.22;
        if (playerSpeed > 0.5) {
          // Yato walked/sprinted into the yarn ball -> punt it briskly!
          const kick = Math.min(6.4, 2.8 + playerSpeed * 0.55);
          this.vx = nx * kick;
          this.vz = nz * kick * 0.65;
        } else if (ballSpeed > 0.35) {
          // Minchu rolled it into standing Yato -> elastic bounce back off his shoes!
          const bounce = Math.max(2.1, ballSpeed * 0.85);
          this.vx = nx * bounce;
          this.vz = nz * bounce;
        } else {
          this.vx = nx * 1.6;
          this.vz = nz * 1.1;
        }
        onBounce?.();
        onPlayerKick?.();
      }
    }

    // 2. Minchu playful batting when awake and close to the yarn ball
    if (minchuAwake && this.catBatCooldown <= 0) {
      const mdx = this.x - minchuX;
      const mdz = this.z - minchuZ;
      const mDist = Math.hypot(mdx, mdz);
      if (mDist < 0.78) {
        // 65% chance Minchu bats it right toward Yato so it bounces off his feet!
        if (Math.random() < 0.65) {
          this.batToward(playerX, playerZ, 3.6 + Math.random() * 1.4);
        } else {
          this.batToward(
            this.minX + Math.random() * (this.maxX - this.minX),
            this.minZ + Math.random() * (this.maxZ - this.minZ),
            3.4 + Math.random() * 1.2
          );
        }
        onBounce?.();
        onPlayerKick?.();
      }
    }

    // 3. Integrate motion + floor friction
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const damp = Math.exp(-1.95 * dt);
    this.vx *= damp;
    this.vz *= damp;
    if (Math.hypot(this.vx, this.vz) < 0.04) {
      this.vx = 0;
      this.vz = 0;
    }

    // 4. Room wall rebounds
    if (this.x < this.minX) {
      this.x = this.minX;
      this.vx = Math.abs(this.vx) * 0.74;
    } else if (this.x > this.maxX) {
      this.x = this.maxX;
      this.vx = -Math.abs(this.vx) * 0.74;
    }
    if (this.z < this.minZ) {
      this.z = this.minZ;
      this.vz = Math.abs(this.vz) * 0.74;
    } else if (this.z > this.maxZ) {
      this.z = this.maxZ;
      this.vz = -Math.abs(this.vz) * 0.74;
    }

    // 5. True rolling quaternion rotation proportional to floor travel distance
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > 0.04) {
      ROLL_AXIS.set(this.vz / speed, 0, -this.vx / speed).normalize();
      DELTA_Q.setFromAxisAngle(ROLL_AXIS, (speed * dt) / RADIUS);
      this.ballMesh.quaternion.premultiply(DELTA_Q);
    }

    this.group.position.set(this.x, 0, this.z);
  }

  dispose() {
    this.yarnTex.dispose();
    this.ballMesh.geometry.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
  }
}
