import * as THREE from "three";

/**
 * The training tree: roughly ten thousand voxels, each with its own kind and state.
 * Fire spreads between neighbours, frost makes wood brittle, and anything no longer
 * connected to the ground is handed back to the engine to fall.
 */

export const VS = 0.3; // voxel size in metres
export const GW = 46;
export const GH = 64;
export const GD = 46;
export const GX0 = -(GW * VS) / 2;
export const GZ0 = -(GD * VS) / 2;

export const BARK = 1;
export const LEAF = 2;
export const FRUIT = 3;

export const NORMAL = 0;
export const BURNING = 1;
export const CHARRED = 2;
export const FROZEN = 3;

const lin = (hex: number) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b] as const;
};

/* ── shared voxel material: Lambert plus a per-instance glow attribute ── */

export function glowBox(count: number) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  glow.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("glow", glow);
  return { geo, glow };
}

export function glowMaterial() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glow;\nvarying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * 2.2;",
      );
  };
  return mat;
}

/** writes a translate+uniform-scale matrix straight into an instance array */
export function writeTS(arr: Float32Array, i: number, x: number, y: number, z: number, s: number) {
  const o = i * 16;
  arr[o] = s;
  arr[o + 1] = 0;
  arr[o + 2] = 0;
  arr[o + 3] = 0;
  arr[o + 4] = 0;
  arr[o + 5] = s;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = 0;
  arr[o + 9] = 0;
  arr[o + 10] = s;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

/* ── deterministic noise for the tree's shape and colours ── */

function hash(i: number, j: number, k: number) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440865193)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vnoise(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - xi);
  const fy = s(y - yi);
  const fz = s(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy),
    l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz,
  );
}

const LEAF_SHADES = [0x2a5c3d, 0x356f4a, 0x3d7f56, 0x4d9668, 0x6fae7f, 0x9bdcab].map(lin);
const BARK_SHADES = [0x4f3220, 0x5a3a22, 0x6b4526, 0x7a4a2b, 0x8a5a36].map(lin);
const FRUIT_SHADES = [0xff6a1f, 0xff8a3d, 0xe8540f].map(lin);
const ICE = lin(0xcff2ff);
const EMBER = [0.55, 0.06, 0.008] as const;

const gidx = (i: number, j: number, k: number) => (j * GD + k) * GW + i;

function generate() {
  const fill = new Uint8Array(GW * GH * GD);
  const inb = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < GW && j < GH && k < GD;
  const ball = (x: number, y: number, z: number, r: number, kind: number) => {
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.ceil(y + r); j++)
      for (let k = Math.floor(z - r); k <= Math.ceil(z + r); k++)
        for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) {
          if (!inb(i, j, k)) continue;
          const dx = i + 0.5 - x;
          const dy = j + 0.5 - y;
          const dz = k + 0.5 - z;
          if (dx * dx + dy * dy + dz * dz <= r * r) fill[gidx(i, j, k)] = kind;
        }
  };

  const C = GW / 2;
  const TRUNK_H = 30;
  const centre: [number, number][] = [];
  for (let j = 0; j <= TRUNK_H + 6; j++) {
    const t = j / TRUNK_H;
    const ox = C + Math.sin(t * 2.2) * 1.2;
    const oz = C + Math.sin(t * 1.7 + 1) * 0.8;
    centre.push([ox, oz]);
    const r = j > TRUNK_H ? 1.4 - (j - TRUNK_H) * 0.12 : 2.6 - t * 1.1 + Math.max(0, 5 - j) * 0.45;
    for (let k = Math.floor(oz - r); k <= Math.ceil(oz + r); k++)
      for (let i = Math.floor(ox - r); i <= Math.ceil(ox + r); i++) {
        const dx = i + 0.5 - ox;
        const dz = k + 0.5 - oz;
        if (dx * dx + dz * dz <= r * r && inb(i, j, k)) fill[gidx(i, j, k)] = BARK;
      }
  }

  // roots spreading over the ground
  for (let a = 0; a < 6; a++) {
    const ang = a * 1.07 + 0.4;
    const len = 6 + (a % 3) * 1.6;
    for (let s = 0; s <= 1; s += 0.06) {
      const d = 2.2 + s * len;
      ball(C + Math.cos(ang) * d, (1 - s) * 1.6, C + Math.sin(ang) * d, 1.5 * (1 - s) + 0.55, BARK);
    }
  }

  // limbs, each ending in a crown of leaves
  const limbs = [
    { h: 18, a: 0.3, len: 11, up: 0.55 },
    { h: 21, a: 1.6, len: 12, up: 0.5 },
    { h: 23, a: 3.0, len: 11, up: 0.6 },
    { h: 20, a: 4.3, len: 12, up: 0.45 },
    { h: 25, a: 5.4, len: 10, up: 0.7 },
  ];
  const blobs: { x: number; y: number; z: number; rx: number; ry: number; rz: number }[] = [];
  for (const b of limbs) {
    const [sx, sz] = centre[b.h];
    let x = sx;
    let y = b.h;
    let z = sz;
    const dir = new THREE.Vector3(Math.cos(b.a), b.up, Math.sin(b.a)).normalize();
    for (let s = 0; s <= b.len; s += 0.5) {
      dir.y += 0.012;
      x += dir.x * 0.5;
      y += dir.y * 0.5;
      z += dir.z * 0.5;
      ball(x, y, z, 1.75 - (s / b.len) * 0.95, BARK);
    }
    blobs.push({ x, y: y + 2.2, z, rx: 6.6, ry: 4.8, rz: 6.6 });
  }
  const [tx, tz] = centre[TRUNK_H];
  blobs.push({ x: tx, y: 39, z: tz, rx: 8, ry: 6.2, rz: 8 });
  blobs.push({ x: tx + 4, y: 33, z: tz - 3, rx: 5.5, ry: 4.5, rz: 5.5 });
  blobs.push({ x: tx - 4, y: 34, z: tz + 3, rx: 5.5, ry: 4.5, rz: 5.5 });

  for (const b of blobs) {
    for (let j = Math.floor(b.y - b.ry * 1.3); j <= Math.ceil(b.y + b.ry * 1.3); j++)
      for (let k = Math.floor(b.z - b.rz * 1.3); k <= Math.ceil(b.z + b.rz * 1.3); k++)
        for (let i = Math.floor(b.x - b.rx * 1.3); i <= Math.ceil(b.x + b.rx * 1.3); i++) {
          if (!inb(i, j, k)) continue;
          const g = gidx(i, j, k);
          if (fill[g] === BARK) continue;
          const dx = (i + 0.5 - b.x) / b.rx;
          let dy = (j + 0.5 - b.y) / b.ry;
          if (dy < 0) dy *= 1.3;
          const dz = (k + 0.5 - b.z) / b.rz;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < 0.8 + vnoise(i * 0.33, j * 0.33, k * 0.33) * 0.34) fill[g] = LEAF;
        }
  }

  // keep only what connects to the ground
  const seen = new Uint8Array(fill.length);
  const q: number[] = [];
  for (let k = 0; k < GD; k++)
    for (let i = 0; i < GW; i++) {
      const g = gidx(i, 0, k);
      if (fill[g]) {
        seen[g] = 1;
        q.push(g);
      }
    }
  while (q.length) {
    const g = q.pop()!;
    const i = g % GW;
    const k = Math.floor(g / GW) % GD;
    const j = Math.floor(g / (GW * GD));
    const nb = [
      [i + 1, j, k],
      [i - 1, j, k],
      [i, j + 1, k],
      [i, j - 1, k],
      [i, j, k + 1],
      [i, j, k - 1],
    ];
    for (const [a, b, c] of nb) {
      if (!inb(a, b, c)) continue;
      const n = gidx(a, b, c);
      if (fill[n] && !seen[n]) {
        seen[n] = 1;
        q.push(n);
      }
    }
  }
  for (let g = 0; g < fill.length; g++) if (!seen[g]) fill[g] = 0;

  // orange fruit hanging from the underside and edges of the crown
  const empty = (i: number, j: number, k: number) => !inb(i, j, k) || !fill[gidx(i, j, k)];
  for (let j = 1; j < GH; j++)
    for (let k = 0; k < GD; k++)
      for (let i = 0; i < GW; i++) {
        const g = gidx(i, j, k);
        if (fill[g] !== LEAF) continue;
        const exposed = empty(i, j - 1, k) || empty(i + 1, j, k) || empty(i - 1, j, k) || empty(i, j, k + 1);
        if (exposed && hash(i, j, k) < 0.022) fill[g] = FRUIT;
      }
  return { fill, empty };
}

export interface TreeFx {
  flame: (x: number, y: number, z: number, strong: boolean) => void;
  ash: (x: number, y: number, z: number, r: number, g: number, b: number) => void;
  steam: (x: number, y: number, z: number) => void;
}

/* six faces first, then the twelve edges; upward entries repeat so fire climbs */
const NB: [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, 1, 0],
  [0, 1, 0],
  [0, -1, 0],
  [1, 1, 0],
  [-1, 1, 0],
  [0, 1, 1],
  [0, 1, -1],
  [1, 1, 0],
  [-1, 1, 0],
  [0, 1, 1],
  [0, 1, -1],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
];

export class VoxelTree {
  n: number;
  cx: Int16Array;
  cy: Int16Array;
  cz: Int16Array;
  kind: Uint8Array;
  orig: Uint8Array;
  state: Uint8Array;
  scar: Uint8Array;
  t: Float32Array;
  dur: Float32Array;
  cool: Float32Array;
  base: Float32Array;
  baseGlow: Float32Array;
  grid: Int32Array;
  mesh: THREE.InstancedMesh;
  color: Float32Array;
  glow: Float32Array;
  private glowAttr: THREE.InstancedBufferAttribute;
  private mat: Float32Array;

  alive: number;
  total: number;
  burning = new Set<number>();
  frozen = new Set<number>();
  cooling = new Set<number>();
  growing = new Map<number, number>();
  private regrowQ: number[] = [];
  private regrowPos = 0;
  private regrowAt = 0;
  private regrowRate = 0;
  regrowing = false;
  structureDirty = false;
  windBoost = 1;
  fireX = 0;
  fireY = 0;
  fireZ = 0;
  private colorDirty = true;
  private matDirty = true;
  private wob = { x: 0, z: 0, vx: 0, vz: 0 };
  private stamp = 0;
  private visit: Uint32Array;
  private queue: Int32Array;

  constructor(
    scene: THREE.Scene,
    private fx: TreeFx,
  ) {
    const { fill, empty } = generate();
    const cells: number[] = [];
    for (let g = 0; g < fill.length; g++) if (fill[g]) cells.push(g);
    const n = (this.n = cells.length);
    this.cx = new Int16Array(n);
    this.cy = new Int16Array(n);
    this.cz = new Int16Array(n);
    this.kind = new Uint8Array(n);
    this.orig = new Uint8Array(n);
    this.state = new Uint8Array(n);
    this.scar = new Uint8Array(n);
    this.t = new Float32Array(n);
    this.dur = new Float32Array(n);
    this.cool = new Float32Array(n);
    this.base = new Float32Array(n * 3);
    this.baseGlow = new Float32Array(n);
    this.grid = new Int32Array(GW * GH * GD).fill(-1);
    this.visit = new Uint32Array(n);
    this.queue = new Int32Array(n);

    for (let id = 0; id < n; id++) {
      const g = cells[id];
      const i = g % GW;
      const k = Math.floor(g / GW) % GD;
      const j = Math.floor(g / (GW * GD));
      this.cx[id] = i;
      this.cy[id] = j;
      this.cz[id] = k;
      const kind = fill[g];
      this.kind[id] = this.orig[id] = kind;
      this.grid[g] = id;

      let c: readonly [number, number, number];
      const h = hash(i, j, k);
      if (kind === LEAF) {
        let v = (j - 24) / 20 + (vnoise(i * 0.18, j * 0.18, k * 0.18) - 0.5) * 0.9 + (h - 0.5) * 0.25;
        if (empty(i, j + 1, k)) v += 0.2;
        if (empty(i, j - 1, k)) v -= 0.18;
        c = LEAF_SHADES[Math.max(0, Math.min(LEAF_SHADES.length - 1, Math.floor(v * LEAF_SHADES.length)))];
      } else if (kind === FRUIT) {
        c = FRUIT_SHADES[Math.floor(h * FRUIT_SHADES.length)];
        this.baseGlow[id] = 0.12;
      } else {
        // vertical grain: columns of slightly different brown
        const grain = hash(i, 0, k) * 0.7 + vnoise(i * 0.5, j * 0.12, k * 0.5) * 0.6 + (h - 0.5) * 0.2;
        const idx = j < 2 ? grain * 2.5 : 0.5 + grain * 3.4;
        c = BARK_SHADES[Math.max(0, Math.min(BARK_SHADES.length - 1, Math.floor(idx)))];
      }
      const jit = 0.94 + h * 0.12;
      this.base[id * 3] = c[0] * jit;
      this.base[id * 3 + 1] = c[1] * jit;
      this.base[id * 3 + 2] = c[2] * jit;
    }
    this.alive = this.total = n;

    const { geo, glow } = glowBox(n);
    this.glowAttr = glow;
    this.glow = glow.array as Float32Array;
    this.mesh = new THREE.InstancedMesh(geo, glowMaterial(), n);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.color = this.mesh.instanceColor.array as Float32Array;
    this.mat = this.mesh.instanceMatrix.array as Float32Array;
    this.mesh.frustumCulled = false;
    for (let id = 0; id < n; id++) {
      this.paint(id);
      this.place(id, 1);
    }
    scene.add(this.mesh);
  }

  /* ── geometry helpers ── */

  wx(id: number) {
    return GX0 + (this.cx[id] + 0.5) * VS;
  }
  wy(id: number) {
    return (this.cy[id] + 0.5) * VS;
  }
  wz(id: number) {
    return GZ0 + (this.cz[id] + 0.5) * VS;
  }

  private place(id: number, s: number) {
    writeTS(this.mat, id, this.wx(id), this.wy(id), this.wz(id), VS * s);
    this.matDirty = true;
  }

  /** the solid voxel at a world point, or -1 */
  at(x: number, y: number, z: number) {
    const i = Math.floor((x - GX0) / VS);
    const j = Math.floor(y / VS);
    const k = Math.floor((z - GZ0) / VS);
    return this.atCell(i, j, k);
  }

  atCell(i: number, j: number, k: number) {
    if (i < 0 || j < 0 || k < 0 || i >= GW || j >= GH || k >= GD) return -1;
    const id = this.grid[gidx(i, j, k)];
    return id >= 0 && this.kind[id] ? id : -1;
  }

  /** every solid voxel within r of a point */
  sphere(p: THREE.Vector3, r: number, fn: (id: number, d: number) => void) {
    const i0 = Math.max(0, Math.floor((p.x - r - GX0) / VS));
    const i1 = Math.min(GW - 1, Math.floor((p.x + r - GX0) / VS));
    const j0 = Math.max(0, Math.floor((p.y - r) / VS));
    const j1 = Math.min(GH - 1, Math.floor((p.y + r) / VS));
    const k0 = Math.max(0, Math.floor((p.z - r - GZ0) / VS));
    const k1 = Math.min(GD - 1, Math.floor((p.z + r - GZ0) / VS));
    const r2 = r * r;
    for (let j = j0; j <= j1; j++)
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const id = this.grid[gidx(i, j, k)];
          if (id < 0 || !this.kind[id]) continue;
          const dx = this.wx(id) - p.x;
          const dy = this.wy(id) - p.y;
          const dz = this.wz(id) - p.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 <= r2) fn(id, Math.sqrt(d2));
        }
  }

  /** first solid voxel along a ray (Amanatides–Woo grid walk) */
  raycast(o: THREE.Vector3, d: THREE.Vector3, max: number, out: THREE.Vector3) {
    // move into grid space
    let ox = (o.x - GX0) / VS;
    let oy = o.y / VS;
    let oz = (o.z - GZ0) / VS;
    const dx = d.x;
    const dy = d.y;
    const dz = d.z;
    // clip to the grid box
    let tmin = 0;
    let tmax = max / VS;
    const box = [
      [ox, dx, GW],
      [oy, dy, GH],
      [oz, dz, GD],
    ];
    for (const [p, v, size] of box) {
      if (Math.abs(v) < 1e-9) {
        if (p < 0 || p > size) return -1;
      } else {
        let t1 = (0 - p) / v;
        let t2 = (size - p) / v;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return -1;
      }
    }
    ox += dx * (tmin + 1e-4);
    oy += dy * (tmin + 1e-4);
    oz += dz * (tmin + 1e-4);
    let i = Math.floor(ox);
    let j = Math.floor(oy);
    let k = Math.floor(oz);
    const si = dx > 0 ? 1 : -1;
    const sj = dy > 0 ? 1 : -1;
    const sk = dz > 0 ? 1 : -1;
    const tdx = Math.abs(1 / dx);
    const tdy = Math.abs(1 / dy);
    const tdz = Math.abs(1 / dz);
    let tx = (dx > 0 ? i + 1 - ox : ox - i) * tdx;
    let ty = (dy > 0 ? j + 1 - oy : oy - j) * tdy;
    let tz = (dz > 0 ? k + 1 - oz : oz - k) * tdz;
    let t = tmin;
    for (let step = 0; step < 400; step++) {
      const id = this.atCell(i, j, k);
      if (id >= 0) {
        out.set(o.x + d.x * t * VS, o.y + d.y * t * VS, o.z + d.z * t * VS);
        return id;
      }
      if (tx < ty && tx < tz) {
        i += si;
        t = tmin + tx;
        tx += tdx;
      } else if (ty < tz) {
        j += sj;
        t = tmin + ty;
        ty += tdy;
      } else {
        k += sk;
        t = tmin + tz;
        tz += tdz;
      }
      if (t > tmax || i < -1 || j < -1 || k < -1 || i > GW || j > GH || k > GD) return -1;
    }
    return -1;
  }

  /** highest solid voxel near a world column, or -1 */
  topNear(x: number, z: number, rCells: number) {
    const ci = Math.floor((x - GX0) / VS);
    const ck = Math.floor((z - GZ0) / VS);
    for (let j = GH - 1; j >= 0; j--)
      for (let dk = -rCells; dk <= rCells; dk++)
        for (let di = -rCells; di <= rCells; di++) {
          const id = this.atCell(ci + di, j, ck + dk);
          if (id >= 0) return id;
        }
    return -1;
  }

  topY() {
    let top = 0;
    for (let id = 0; id < this.n; id++) if (this.kind[id] && this.cy[id] > top) top = this.cy[id];
    return (top + 1) * VS;
  }

  /* ── state changes ── */

  private paint(id: number) {
    const o = id * 3;
    const s = this.state[id];
    let r = this.base[o];
    let g = this.base[o + 1];
    let b = this.base[o + 2];
    let gl = this.baseGlow[id];
    if (s === FROZEN) {
      r = r * 0.3 + ICE[0] * 0.7;
      g = g * 0.3 + ICE[1] * 0.7;
      b = b * 0.3 + ICE[2] * 0.7;
      gl = 0.07;
    } else if (s === CHARRED) {
      const h = 0.016 + hash(this.cx[id], this.cy[id], this.cz[id]) * 0.02;
      const c = this.cool[id];
      r = h + (EMBER[0] - h) * c;
      g = h * 0.9 + (EMBER[1] - h * 0.9) * c;
      b = h * 0.8 + (EMBER[2] - h * 0.8) * c;
      gl = c * 0.9;
    }
    this.color[o] = r;
    this.color[o + 1] = g;
    this.color[o + 2] = b;
    this.glow[id] = gl;
    this.colorDirty = true;
  }

  removeCell(id: number) {
    if (!this.kind[id]) return false;
    this.kind[id] = 0;
    this.alive--;
    this.state[id] = NORMAL;
    this.burning.delete(id);
    this.frozen.delete(id);
    this.cooling.delete(id);
    this.growing.delete(id);
    this.place(id, 0);
    this.structureDirty = true;
    return true;
  }

  ignite(id: number) {
    const s = this.state[id];
    if (!this.kind[id] || s === BURNING || s === CHARRED) return;
    if (s === FROZEN) {
      this.thaw(id);
      this.fx.steam(this.wx(id), this.wy(id), this.wz(id));
      return;
    }
    this.state[id] = BURNING;
    this.t[id] = 0;
    const k = this.kind[id];
    this.dur[id] = k === LEAF ? 0.9 + Math.random() * 1.4 : k === FRUIT ? 1.8 : 3.5 + Math.random() * 4.5;
    this.burning.add(id);
  }

  private thaw(id: number) {
    this.frozen.delete(id);
    this.state[id] = this.scar[id] ? CHARRED : NORMAL;
    this.paint(id);
  }

  /** remove a ragged ball of voxels; frozen and charred wood breaks further out */
  blast(p: THREE.Vector3, r: number) {
    const out: number[] = [];
    this.sphere(p, r * 1.6, (id, d) => {
      const s = this.state[id];
      const reach = s === FROZEN ? r * 1.6 : s === CHARRED ? r * 1.3 : r;
      if (d <= reach * (0.8 + Math.random() * 0.35)) out.push(id);
    });
    for (const id of out) this.removeCell(id);
    return out;
  }

  igniteSphere(p: THREE.Vector3, r: number, chance: number) {
    this.sphere(p, r, (id, d) => {
      if (Math.random() < chance * (1 - (d / r) * 0.6)) this.ignite(id);
    });
  }

  freezeSphere(p: THREE.Vector3, r: number) {
    let n = 0;
    this.sphere(p, r, (id, d) => {
      if (d > r * (0.75 + Math.random() * 0.3)) return;
      if (this.state[id] === BURNING) {
        this.burning.delete(id);
        this.fx.steam(this.wx(id), this.wy(id), this.wz(id));
      }
      if (this.state[id] === CHARRED) this.scar[id] = 1;
      this.cooling.delete(id);
      this.state[id] = FROZEN;
      this.t[id] = 0;
      this.dur[id] = 22 + Math.random() * 8;
      this.frozen.add(id);
      this.paint(id);
      n++;
    });
    return n;
  }

  /** wind tears loose leaves and fruit, most of all on the side facing the wind */
  strip(dirX: number, dirZ: number, cap: number) {
    const out: number[] = [];
    const emptyAt = (i: number, j: number, k: number) => this.atCell(i, j, k) < 0;
    for (let id = 0; id < this.n && out.length < cap; id++) {
      const k = this.kind[id];
      if (k !== LEAF && k !== FRUIT) continue;
      const i = this.cx[id];
      const j = this.cy[id];
      const kk = this.cz[id];
      const exposed =
        emptyAt(i + 1, j, kk) ||
        emptyAt(i - 1, j, kk) ||
        emptyAt(i, j + 1, kk) ||
        emptyAt(i, j - 1, kk) ||
        emptyAt(i, j, kk + 1) ||
        emptyAt(i, j, kk - 1);
      if (!exposed) continue;
      const x = this.wx(id);
      const z = this.wz(id);
      const len = Math.hypot(x, z) || 1;
      const facing = 0.45 + 0.55 * Math.max(0, -(x * dirX + z * dirZ) / len);
      const brittle = this.state[id] !== NORMAL ? 1.6 : 1;
      if (Math.random() < 0.5 * facing * brittle) out.push(id);
    }
    for (const id of out) this.removeCell(id);
    return out;
  }

  /** bring every missing or damaged voxel back, bottom first */
  regrow() {
    const q: number[] = [];
    for (let id = 0; id < this.n; id++)
      if (this.kind[id] !== this.orig[id] || this.state[id] !== NORMAL || this.scar[id]) q.push(id);
    q.sort((a, b) => this.cy[a] + (this.orig[a] === BARK ? 0 : 8) - (this.cy[b] + (this.orig[b] === BARK ? 0 : 8)));
    this.regrowQ = q;
    this.regrowPos = 0;
    this.regrowAt = 0;
    this.regrowRate = Math.max(800, q.length / 2.4);
    this.regrowing = q.length > 0;
    // fire goes out straight away
    for (const id of this.burning) {
      this.state[id] = NORMAL;
      this.paint(id);
    }
    this.burning.clear();
    return q.length;
  }

  /** a nudge that makes the whole tree sway */
  shake(dx: number, dz: number, amount: number) {
    this.wob.vx += dz * amount;
    this.wob.vz -= dx * amount;
  }

  /* ── structure: anything not connected to the ground ── */

  findLoose() {
    const n = this.n;
    const stamp = ++this.stamp;
    const visit = this.visit;
    const q = this.queue;
    let head = 0;
    let tail = 0;
    for (let id = 0; id < n; id++)
      if (this.kind[id] && this.cy[id] === 0) {
        visit[id] = stamp;
        q[tail++] = id;
      }
    const walk = () => {
      while (head < tail) {
        const id = q[head++];
        const i = this.cx[id];
        const j = this.cy[id];
        const k = this.cz[id];
        for (let f = 0; f < 6; f++) {
          const a = f === 0 ? i + 1 : f === 1 ? i - 1 : i;
          const b = f === 2 ? j + 1 : f === 3 ? j - 1 : j;
          const c = f === 4 ? k + 1 : f === 5 ? k - 1 : k;
          const nb = this.atCell(a, b, c);
          if (nb >= 0 && visit[nb] !== stamp) {
            visit[nb] = stamp;
            q[tail++] = nb;
          }
        }
      }
    };
    walk();
    const groups: number[][] = [];
    for (let id = 0; id < n; id++) {
      if (!this.kind[id] || visit[id] === stamp) continue;
      const start = tail;
      visit[id] = stamp;
      q[tail++] = id;
      walk();
      groups.push(Array.from(q.subarray(start, tail)));
    }
    this.structureDirty = false;
    return groups;
  }

  /* ── per-frame simulation ── */

  update(dt: number) {
    // fire
    let sx = 0;
    let sy = 0;
    let sz = 0;
    const burning = this.burning;
    const flameChance = Math.min(dt * 5, 80 / Math.max(1, burning.size));
    const done: number[] = [];
    for (const id of burning) {
      const t = (this.t[id] += dt);
      const k = this.kind[id];
      const x = this.wx(id);
      const y = this.wy(id);
      const z = this.wz(id);
      sx += x;
      sy += y;
      sz += z;
      const rate = (k === LEAF ? 2.6 : k === FRUIT ? 1.2 : 0.6) * this.windBoost;
      if (Math.random() < rate * dt) {
        const [a, b, c] = NB[(Math.random() * NB.length) | 0];
        const nb = this.atCell(this.cx[id] + a, this.cy[id] + b, this.cz[id] + c);
        if (nb >= 0) this.ignite(nb);
      }
      if (Math.random() < flameChance) this.fx.flame(x, y, z, k === BARK);
      // flicker
      const f = Math.random();
      const o = id * 3;
      const life = t / this.dur[id];
      this.color[o] = 1;
      this.color[o + 1] = 0.12 + f * 0.4 - life * 0.08;
      this.color[o + 2] = 0.01 + f * 0.03;
      this.glow[id] = 0.55 + f * 0.6;
      if (t >= this.dur[id]) done.push(id);
    }
    if (burning.size) {
      this.fireX = sx / burning.size;
      this.fireY = sy / burning.size;
      this.fireZ = sz / burning.size;
      this.colorDirty = true;
    }
    for (const id of done) {
      burning.delete(id);
      if (this.kind[id] === BARK) {
        this.state[id] = CHARRED;
        this.scar[id] = 1;
        this.cool[id] = 1;
        this.cooling.add(id);
        this.paint(id);
      } else {
        const o = id * 3;
        this.fx.ash(this.wx(id), this.wy(id), this.wz(id), this.color[o], this.color[o + 1], this.color[o + 2]);
        this.removeCell(id);
      }
    }

    // embers cooling on charred bark
    for (const id of this.cooling) {
      this.cool[id] -= dt * 0.22;
      if (this.cool[id] <= 0) {
        this.cool[id] = 0;
        this.cooling.delete(id);
      }
      this.paint(id);
    }

    // frost melting
    for (const id of this.frozen) {
      this.t[id] += dt;
      if (this.t[id] >= this.dur[id]) this.thaw(id);
    }

    // regrowth
    if (this.regrowing) {
      this.regrowAt += this.regrowRate * dt;
      while (this.regrowPos < this.regrowQ.length && this.regrowAt >= 1) {
        this.regrowAt -= 1;
        const id = this.regrowQ[this.regrowPos++];
        if (!this.kind[id]) this.alive++;
        this.kind[id] = this.orig[id];
        this.state[id] = NORMAL;
        this.scar[id] = 0;
        this.cool[id] = 0;
        this.burning.delete(id);
        this.frozen.delete(id);
        this.cooling.delete(id);
        this.paint(id);
        this.growing.set(id, 0);
      }
      if (this.regrowPos >= this.regrowQ.length) this.regrowing = false;
    }
    for (const [id, t] of this.growing) {
      const nt = t + dt * 4;
      if (nt >= 1) {
        this.growing.delete(id);
        this.place(id, 1);
      } else {
        this.growing.set(id, nt);
        this.place(id, Math.max(0.001, nt * (1.25 - nt * 0.25)));
      }
    }

    // sway spring
    const w = this.wob;
    w.vx += (-w.x * 14 - w.vx * 2.2) * dt;
    w.vz += (-w.z * 14 - w.vz * 2.2) * dt;
    w.x += w.vx * dt;
    w.z += w.vz * dt;
    this.mesh.rotation.set(w.x, 0, w.z);

    if (this.colorDirty) {
      this.mesh.instanceColor!.needsUpdate = true;
      this.glowAttr.needsUpdate = true;
      this.colorDirty = false;
    }
    if (this.matDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.matDirty = false;
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
