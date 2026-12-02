import * as THREE from "three";

/**
 * Voxel trees. Every voxel has a kind and a state: fire spreads between neighbours, frost makes
 * wood brittle, and anything no longer connected to the ground is handed back to the engine to fall.
 * Species set the size and shape; the Elder Tree in the middle uses bigger voxels and a huge trunk,
 * so the same spell takes a much smaller bite out of it.
 */

export const BARK = 1;
export const LEAF = 2;
export const FRUIT = 3;

export const NORMAL = 0;
export const BURNING = 1;
export const CHARRED = 2;
export const FROZEN = 3;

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

/* ── deterministic noise ── */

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

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── species ── */

export interface Species {
  key: string;
  name: string;
  vs: number;
  gw: number;
  gh: number;
  shape: "broad" | "conifer";
  trunkH: number;
  rBase: number;
  rTop: number;
  flare: number;
  bend: number;
  roots: number;
  rootLen: number;
  limbs: number;
  limbLo: number;
  limbHi: number;
  limbLen: number;
  limbUp: number;
  limbR: number;
  crownR: number;
  crownRy: number;
  topR: number;
  topRy: number;
  /** leaf shell thickness in voxels; the inside of the crown is branches, not leaves */
  shell: number;
  leaves: number[];
  bark: number[];
  fruit?: number[];
  fruitChance: number;
  spots?: number;
  /** dies when this share of its voxels is left */
  deathAt: number;
  /** seconds to grow back */
  regrowSecs: number;
}

const GREENS = [0x2a5c3d, 0x356f4a, 0x3d7f56, 0x4d9668, 0x6fae7f, 0x9bdcab];
const BROWNS = [0x4f3220, 0x5a3a22, 0x6b4526, 0x7a4a2b, 0x8a5a36];
const ORANGES = [0xff6a1f, 0xff8a3d, 0xe8540f];

const broad = (o: Partial<Species> & Pick<Species, "key" | "name">): Species => ({
  vs: 0.3,
  gw: 34,
  gh: 48,
  shape: "broad",
  trunkH: 20,
  rBase: 2.2,
  rTop: 1.1,
  flare: 0.4,
  bend: 1.2,
  roots: 5,
  rootLen: 6,
  limbs: 4,
  limbLo: 0.6,
  limbHi: 0.9,
  limbLen: 9,
  limbUp: 0.55,
  limbR: 1.5,
  crownR: 5,
  crownRy: 3.8,
  topR: 6,
  topRy: 4.4,
  shell: 2.5,
  leaves: GREENS,
  bark: BROWNS,
  fruitChance: 0,
  deathAt: 0.4,
  regrowSecs: 12,
  ...o,
});

export const SPECIES = {
  elder: broad({
    key: "elder",
    name: "Elder Tree",
    vs: 0.45,
    gw: 84,
    gh: 104,
    trunkH: 66,
    rBase: 8.5,
    rTop: 4.2,
    flare: 0.35,
    bend: 3,
    roots: 9,
    rootLen: 24,
    limbs: 9,
    limbLo: 0.5,
    limbHi: 0.92,
    limbLen: 24,
    limbUp: 0.5,
    limbR: 3.2,
    crownR: 12,
    crownRy: 8.5,
    topR: 15,
    topRy: 10.5,
    shell: 3,
    fruit: ORANGES,
    fruitChance: 0.02,
    deathAt: 0.3,
    regrowSecs: 36,
  }),
  oak: broad({ key: "oak", name: "Oak", fruit: ORANGES, fruitChance: 0.018 }),
  maple: broad({
    key: "maple",
    name: "Autumn Maple",
    gh: 44,
    trunkH: 16,
    limbs: 5,
    crownR: 5.4,
    crownRy: 4,
    leaves: [0xb5400c, 0xd94a12, 0xe8540f, 0xff6a1f, 0xf0a431, 0xffb347],
  }),
  blossom: broad({
    key: "blossom",
    name: "Blossom",
    gw: 36,
    gh: 36,
    trunkH: 11,
    rBase: 1.9,
    rTop: 1,
    limbs: 5,
    limbLo: 0.55,
    limbHi: 0.95,
    limbLen: 10,
    limbUp: 0.35,
    crownR: 5.2,
    crownRy: 3.2,
    topR: 5.5,
    topRy: 3.6,
    leaves: [0xc85a78, 0xd9768f, 0xe58aa0, 0xf4a3b5, 0xf7c6d0, 0xfbe3e8],
    bark: [0x3a2418, 0x4a3428, 0x5a3a22, 0x4f3220],
    regrowSecs: 11,
  }),
  birch: broad({
    key: "birch",
    name: "Birch",
    gw: 26,
    gh: 56,
    trunkH: 34,
    rBase: 1.3,
    rTop: 0.8,
    flare: 0.2,
    bend: 0.8,
    roots: 4,
    rootLen: 4,
    limbs: 5,
    limbLo: 0.45,
    limbHi: 0.9,
    limbLen: 6,
    limbUp: 0.6,
    limbR: 0.9,
    crownR: 3.6,
    crownRy: 3.2,
    topR: 4.2,
    topRy: 4,
    shell: 2,
    leaves: [0x6f8f3a, 0x86ab5c, 0x9bb35a, 0xb5c45a, 0xc9d46a, 0xe3e38a],
    bark: [0xd8cdb8, 0xe6dccb, 0xf3ebdd, 0xece3d2],
    spots: 0.13,
    regrowSecs: 11,
  }),
  pine: broad({
    key: "pine",
    name: "Pine",
    shape: "conifer",
    gw: 24,
    gh: 58,
    trunkH: 54,
    rBase: 1.4,
    rTop: 0.5,
    flare: 0.3,
    roots: 4,
    rootLen: 4,
    crownR: 9,
    leaves: [0x173f33, 0x1f4f3e, 0x2a5c3d, 0x2c5f55, 0x356f4a, 0x4d8a66],
    regrowSecs: 12,
  }),
} satisfies Record<string, Species>;

export type SpeciesKey = keyof typeof SPECIES;

/* ── generation ── */

function generate(sp: Species, seed: number) {
  const { gw, gh } = sp;
  const gd = gw;
  const rand = rng(seed);
  const fill = new Uint8Array(gw * gh * gd);
  const gi = (i: number, j: number, k: number) => (j * gd + k) * gw + i;
  const inb = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < gw && j < gh && k < gd;
  const put = (i: number, j: number, k: number, kind: number) => {
    if (!inb(i, j, k)) return;
    const g = gi(i, j, k);
    if (kind === LEAF && fill[g] === BARK) return;
    fill[g] = kind;
  };
  const ball = (x: number, y: number, z: number, r: number, kind: number) => {
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.ceil(y + r); j++)
      for (let k = Math.floor(z - r); k <= Math.ceil(z + r); k++)
        for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) {
          const dx = i + 0.5 - x;
          const dy = j + 0.5 - y;
          const dz = k + 0.5 - z;
          if (dx * dx + dy * dy + dz * dz <= r * r) put(i, j, k, kind);
        }
  };
  const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number) => {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    const steps = Math.max(1, Math.ceil(len / 0.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      ball(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, r0 + (r1 - r0) * t, BARK);
    }
  };

  const C = gw / 2;
  const phase = rand() * 6;
  const centre: [number, number][] = [];
  const top = sp.trunkH + (sp.shape === "broad" ? 5 : 3);
  for (let j = 0; j <= top; j++) {
    const t = j / sp.trunkH;
    const ox = C + Math.sin(t * 2.2 + phase) * sp.bend;
    const oz = C + Math.sin(t * 1.7 + phase * 1.3) * sp.bend * 0.7;
    centre.push([ox, oz]);
    const r =
      j > sp.trunkH
        ? Math.max(0.6, sp.rTop * (1 - (j - sp.trunkH) / 7))
        : sp.rBase + (sp.rTop - sp.rBase) * t + Math.max(0, sp.rBase * 2.2 - j) * sp.flare;
    for (let k = Math.floor(oz - r); k <= Math.ceil(oz + r); k++)
      for (let i = Math.floor(ox - r); i <= Math.ceil(ox + r); i++) {
        const dx = i + 0.5 - ox;
        const dz = k + 0.5 - oz;
        if (dx * dx + dz * dz <= r * r) put(i, j, k, BARK);
      }
  }

  // roots spreading over the ground
  for (let a = 0; a < sp.roots; a++) {
    const ang = (a / sp.roots) * Math.PI * 2 + rand() * 0.5;
    const len = sp.rootLen * (0.75 + rand() * 0.5);
    for (let s = 0; s <= 1; s += 0.04) {
      const d = sp.rBase * 0.9 + s * len;
      ball(C + Math.cos(ang) * d, (1 - s) * sp.rBase * 0.7, C + Math.sin(ang) * d, sp.rBase * 0.62 * (1 - s) + 0.55, BARK);
    }
  }

  const empty = (i: number, j: number, k: number) => !inb(i, j, k) || !fill[gi(i, j, k)];

  if (sp.shape === "conifer") {
    const j0 = Math.floor(sp.trunkH * 0.16);
    const j1 = sp.trunkH + 3;
    const tiers = 6;
    for (let j = j0; j <= j1; j++) {
      const f = (j - j0) / (j1 - j0);
      const tier = (f * tiers) % 1;
      const rr = sp.crownR * (1 - f) * (0.6 + 0.4 * (1 - tier)) + 0.9;
      const [ox, oz] = centre[Math.min(j, centre.length - 1)];
      for (let k = Math.floor(oz - rr - 1); k <= Math.ceil(oz + rr + 1); k++)
        for (let i = Math.floor(ox - rr - 1); i <= Math.ceil(ox + rr + 1); i++) {
          const d = Math.hypot(i + 0.5 - ox, k + 0.5 - oz);
          if (d <= rr + (vnoise(i * 0.4, j * 0.4, k * 0.4) - 0.5) * 1.4) put(i, j, k, LEAF);
        }
    }
  } else {
    const blobs: { x: number; y: number; z: number; rx: number; ry: number }[] = [];
    for (let b = 0; b < sp.limbs; b++) {
      const h = Math.floor(sp.trunkH * (sp.limbLo + ((sp.limbHi - sp.limbLo) * b) / Math.max(1, sp.limbs - 1)));
      const [sx, sz] = centre[Math.min(h, centre.length - 1)];
      const a = (b / sp.limbs) * Math.PI * 2 * 1.618 + rand() * 0.6 + phase;
      const dir = new THREE.Vector3(Math.cos(a), sp.limbUp * (0.8 + rand() * 0.4), Math.sin(a)).normalize();
      const len = sp.limbLen * (0.8 + rand() * 0.35);
      let x = sx;
      let y = h;
      let z = sz;
      for (let s = 0; s <= len; s += 0.5) {
        dir.y += 0.012;
        x += dir.x * 0.5;
        y += dir.y * 0.5;
        z += dir.z * 0.5;
        ball(x, y, z, sp.limbR * (1 - (s / len) * 0.5), BARK);
      }
      const k = 0.85 + rand() * 0.3;
      blobs.push({ x, y: y + sp.crownRy * 0.45, z, rx: sp.crownR * k, ry: sp.crownRy * k });
    }
    const [tx, tz] = centre[centre.length - 1];
    blobs.push({ x: tx, y: top + sp.topRy * 0.35, z: tz, rx: sp.topR, ry: sp.topRy });

    for (const b of blobs) {
      const inner = 1 - sp.shell / Math.min(b.rx, b.ry);
      for (let j = Math.floor(b.y - b.ry * 1.3); j <= Math.ceil(b.y + b.ry * 1.3); j++)
        for (let k = Math.floor(b.z - b.rx * 1.3); k <= Math.ceil(b.z + b.rx * 1.3); k++)
          for (let i = Math.floor(b.x - b.rx * 1.3); i <= Math.ceil(b.x + b.rx * 1.3); i++) {
            if (!inb(i, j, k)) continue;
            const dx = (i + 0.5 - b.x) / b.rx;
            let dy = (j + 0.5 - b.y) / b.ry;
            if (dy < 0) dy *= 1.3;
            const dz = (k + 0.5 - b.z) / b.rx;
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const edge = 0.82 + vnoise(i * 0.33, j * 0.33, k * 0.33) * 0.32;
            if (d < edge && d > edge * inner) put(i, j, k, LEAF);
          }
      // twigs from the middle of each crown out to its leaves, so the shell is held up
      const twigs = 7;
      for (let t = 0; t < twigs; t++) {
        const a = (t / twigs) * Math.PI * 2 + rand();
        const up = t === 0 ? 1 : (rand() - 0.25) * 1.2;
        const dir = new THREE.Vector3(Math.cos(a) * (t === 0 ? 0 : 1), up, Math.sin(a) * (t === 0 ? 0 : 1)).normalize();
        const reach = 0.92;
        line(
          b.x,
          b.y,
          b.z,
          b.x + dir.x * b.rx * reach,
          b.y + dir.y * b.ry * reach,
          b.z + dir.z * b.rx * reach,
          Math.max(0.7, sp.limbR * 0.45),
          0.55,
        );
      }
      // and a limb into the crown from below
      line(b.x, b.y - b.ry * 0.5, b.z, b.x, b.y, b.z, Math.max(0.7, sp.limbR * 0.5), Math.max(0.6, sp.limbR * 0.4));
    }
    // the leader joins the top crown
    line(tx, sp.trunkH, tz, tx, top + sp.topRy * 0.35, tz, sp.rTop, Math.max(0.7, sp.rTop * 0.5));
  }

  // keep only what connects to the ground
  const seen = new Uint8Array(fill.length);
  const q: number[] = [];
  for (let k = 0; k < gd; k++)
    for (let i = 0; i < gw; i++) {
      const g = gi(i, 0, k);
      if (fill[g]) {
        seen[g] = 1;
        q.push(g);
      }
    }
  while (q.length) {
    const g = q.pop()!;
    const i = g % gw;
    const k = Math.floor(g / gw) % gd;
    const j = Math.floor(g / (gw * gd));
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
      const n = gi(a, b, c);
      if (fill[n] && !seen[n]) {
        seen[n] = 1;
        q.push(n);
      }
    }
  }
  for (let g = 0; g < fill.length; g++) if (!seen[g]) fill[g] = 0;

  // fruit hanging from the underside and edges of the crown
  if (sp.fruit && sp.fruitChance > 0)
    for (let j = 1; j < gh; j++)
      for (let k = 0; k < gd; k++)
        for (let i = 0; i < gw; i++) {
          const g = gi(i, j, k);
          if (fill[g] !== LEAF) continue;
          const exposed = empty(i, j - 1, k) || empty(i + 1, j, k) || empty(i - 1, j, k) || empty(i, j, k + 1);
          if (exposed && hash(i + seed, j, k) < sp.fruitChance) fill[g] = FRUIT;
        }
  return { fill, empty };
}

export interface TreeFx {
  flame: (x: number, y: number, z: number, strong: boolean) => void;
  ash: (x: number, y: number, z: number, size: number) => void;
  steam: (x: number, y: number, z: number) => void;
}

/* six faces first, then edges; upward entries repeat so fire climbs */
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

const lin = (hex: number) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b] as const;
};
const ICE = lin(0xcff2ff);
const EMBER = [0.55, 0.06, 0.008] as const;

export class VoxelTree {
  readonly sp: Species;
  readonly vs: number;
  readonly gw: number;
  readonly gh: number;
  readonly gd: number;
  readonly ox: number;
  readonly oz: number;
  readonly gx0: number;
  readonly gz0: number;
  /** collision radius of the trunk, in metres */
  readonly trunkRadius: number;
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
  /** voxels that grew back this frame, for sparkles */
  sprouted: number[] = [];
  private regrowQ: number[] = [];
  private regrowPos = 0;
  private regrowAt = 0;
  private regrowRate = 0;
  regrowing = false;
  structureDirty = false;
  /**
   * In a shared game a guest's trees mirror the host's: they ignore damage from local spells,
   * stop spreading fire and thawing on their own, and change only through `applyCell`.
   */
  puppet = false;
  /** while hosting: every cell whose kind or state changed since the host last sent them */
  dirty: Set<number> | null = null;
  windBoost = 1;
  fireX = 0;
  fireY = 0;
  fireZ = 0;
  topCache: number;
  private colorDirty = true;
  private matDirty = true;
  private wob = { x: 0, z: 0, vx: 0, vz: 0 };
  private stamp = 0;
  private visit: Uint32Array;
  private queue: Int32Array;

  constructor(
    scene: THREE.Scene,
    private fx: TreeFx,
    sp: Species,
    ox: number,
    oz: number,
    seed: number,
  ) {
    this.sp = sp;
    this.vs = sp.vs;
    this.gw = sp.gw;
    this.gh = sp.gh;
    this.gd = sp.gw;
    this.ox = ox;
    this.oz = oz;
    this.gx0 = ox - (this.gw * this.vs) / 2;
    this.gz0 = oz - (this.gd * this.vs) / 2;
    this.trunkRadius = (sp.rBase + sp.rBase * 2.2 * sp.flare * 0.6) * sp.vs + 0.4;

    const { fill, empty } = generate(sp, seed);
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
    this.grid = new Int32Array(this.gw * this.gh * this.gd).fill(-1);
    this.visit = new Uint32Array(n);
    this.queue = new Int32Array(n);

    const leaves = sp.leaves.map(lin);
    const bark = sp.bark.map(lin);
    const fruit = (sp.fruit ?? ORANGES).map(lin);
    const SPOT = lin(0x2a2622);
    let top = 0;
    for (let id = 0; id < n; id++) {
      const g = cells[id];
      const i = g % this.gw;
      const k = Math.floor(g / this.gw) % this.gd;
      const j = Math.floor(g / (this.gw * this.gd));
      this.cx[id] = i;
      this.cy[id] = j;
      this.cz[id] = k;
      if (j > top) top = j;
      const kind = fill[g];
      this.kind[id] = this.orig[id] = kind;
      this.grid[g] = id;

      let c: readonly [number, number, number];
      const h = hash(i + seed, j, k);
      if (kind === LEAF) {
        let v = (j / this.gh - 0.45) * 1.6 + (vnoise(i * 0.18, j * 0.18, k * 0.18) - 0.5) * 0.9 + (h - 0.5) * 0.25;
        if (empty(i, j + 1, k)) v += 0.2;
        if (empty(i, j - 1, k)) v -= 0.18;
        c = leaves[Math.max(0, Math.min(leaves.length - 1, Math.floor(v * leaves.length)))];
      } else if (kind === FRUIT) {
        c = fruit[Math.floor(h * fruit.length)];
        this.baseGlow[id] = 0.12;
      } else if (sp.spots && hash(i, Math.floor(j / 2), k + 7) < sp.spots) {
        c = SPOT;
      } else {
        const grain = hash(i, 0, k) * 0.7 + vnoise(i * 0.5, j * 0.12, k * 0.5) * 0.6 + (h - 0.5) * 0.2;
        c = bark[Math.max(0, Math.min(bark.length - 1, Math.floor(grain * bark.length * 0.75)))];
      }
      const jit = 0.94 + h * 0.12;
      this.base[id * 3] = c[0] * jit;
      this.base[id * 3 + 1] = c[1] * jit;
      this.base[id * 3 + 2] = c[2] * jit;
    }
    this.topCache = (top + 1) * this.vs;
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
    this.mesh.position.set(ox, 0, oz);
    this.mesh.frustumCulled = false;
    for (let id = 0; id < n; id++) {
      this.paint(id);
      this.place(id, 1);
    }
    scene.add(this.mesh);
  }

  get integrity() {
    return this.alive / this.total;
  }
  get minX() {
    return this.gx0;
  }
  get maxX() {
    return this.gx0 + this.gw * this.vs;
  }
  get minZ() {
    return this.gz0;
  }
  get maxZ() {
    return this.gz0 + this.gd * this.vs;
  }
  get maxY() {
    return this.gh * this.vs;
  }

  /** does a sphere touch this tree's box at all */
  touches(p: THREE.Vector3, r: number) {
    return (
      p.x + r > this.gx0 &&
      p.x - r < this.maxX &&
      p.z + r > this.gz0 &&
      p.z - r < this.maxZ &&
      p.y - r < this.maxY &&
      p.y + r > 0
    );
  }

  /* ── geometry helpers ── */

  wx(id: number) {
    return this.gx0 + (this.cx[id] + 0.5) * this.vs;
  }
  wy(id: number) {
    return (this.cy[id] + 0.5) * this.vs;
  }
  wz(id: number) {
    return this.gz0 + (this.cz[id] + 0.5) * this.vs;
  }

  private gi(i: number, j: number, k: number) {
    return (j * this.gd + k) * this.gw + i;
  }

  private place(id: number, s: number) {
    writeTS(this.mat, id, this.wx(id) - this.ox, this.wy(id), this.wz(id) - this.oz, this.vs * s);
    this.matDirty = true;
  }

  /** the solid voxel at a world point, or -1 */
  at(x: number, y: number, z: number) {
    return this.atCell(
      Math.floor((x - this.gx0) / this.vs),
      Math.floor(y / this.vs),
      Math.floor((z - this.gz0) / this.vs),
    );
  }

  atCell(i: number, j: number, k: number) {
    if (i < 0 || j < 0 || k < 0 || i >= this.gw || j >= this.gh || k >= this.gd) return -1;
    const id = this.grid[this.gi(i, j, k)];
    return id >= 0 && this.kind[id] ? id : -1;
  }

  /** every solid voxel within r of a point */
  sphere(p: THREE.Vector3, r: number, fn: (id: number, d: number) => void) {
    if (!this.touches(p, r)) return;
    const vs = this.vs;
    const i0 = Math.max(0, Math.floor((p.x - r - this.gx0) / vs));
    const i1 = Math.min(this.gw - 1, Math.floor((p.x + r - this.gx0) / vs));
    const j0 = Math.max(0, Math.floor((p.y - r) / vs));
    const j1 = Math.min(this.gh - 1, Math.floor((p.y + r) / vs));
    const k0 = Math.max(0, Math.floor((p.z - r - this.gz0) / vs));
    const k1 = Math.min(this.gd - 1, Math.floor((p.z + r - this.gz0) / vs));
    const r2 = r * r;
    for (let j = j0; j <= j1; j++)
      for (let k = k0; k <= k1; k++)
        for (let i = i0; i <= i1; i++) {
          const id = this.grid[this.gi(i, j, k)];
          if (id < 0 || !this.kind[id]) continue;
          const dx = this.wx(id) - p.x;
          const dy = this.wy(id) - p.y;
          const dz = this.wz(id) - p.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 <= r2) fn(id, Math.sqrt(d2));
        }
  }

  /** first solid voxel along a ray (grid walk), returns id and distance */
  raycast(o: THREE.Vector3, d: THREE.Vector3, max: number, out: THREE.Vector3) {
    const vs = this.vs;
    let ox = (o.x - this.gx0) / vs;
    let oy = o.y / vs;
    let oz = (o.z - this.gz0) / vs;
    let tmin = 0;
    let tmax = max / vs;
    const box: [number, number, number][] = [
      [ox, d.x, this.gw],
      [oy, d.y, this.gh],
      [oz, d.z, this.gd],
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
    ox += d.x * (tmin + 1e-4);
    oy += d.y * (tmin + 1e-4);
    oz += d.z * (tmin + 1e-4);
    let i = Math.floor(ox);
    let j = Math.floor(oy);
    let k = Math.floor(oz);
    const si = d.x > 0 ? 1 : -1;
    const sj = d.y > 0 ? 1 : -1;
    const sk = d.z > 0 ? 1 : -1;
    const tdx = Math.abs(1 / d.x);
    const tdy = Math.abs(1 / d.y);
    const tdz = Math.abs(1 / d.z);
    let tx = (d.x > 0 ? i + 1 - ox : ox - i) * tdx;
    let ty = (d.y > 0 ? j + 1 - oy : oy - j) * tdy;
    let tz = (d.z > 0 ? k + 1 - oz : oz - k) * tdz;
    let t = tmin;
    for (let step = 0; step < 900; step++) {
      const id = this.atCell(i, j, k);
      if (id >= 0) {
        out.set(o.x + d.x * t * vs, o.y + d.y * t * vs, o.z + d.z * t * vs);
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
      if (t > tmax || i < -1 || j < -1 || k < -1 || i > this.gw || j > this.gh || k > this.gd) return -1;
    }
    return -1;
  }

  /** highest solid voxel near a world column, or -1 */
  topNear(x: number, z: number, rCells: number) {
    const ci = Math.floor((x - this.gx0) / this.vs);
    const ck = Math.floor((z - this.gz0) / this.vs);
    if (ci < -rCells || ck < -rCells || ci > this.gw + rCells || ck > this.gd + rCells) return -1;
    for (let j = this.gh - 1; j >= 0; j--)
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
    return (top + 1) * this.vs;
  }

  /** a random standing bark voxel below a height, or -1 */
  randomBarkBelow(y: number, tries = 40) {
    for (let i = 0; i < tries; i++) {
      const id = (Math.random() * this.n) | 0;
      if (this.kind[id] === BARK && this.wy(id) < y) return id;
    }
    return -1;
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
    if (this.puppet) return false;
    return this.drop(id);
  }

  private drop(id: number) {
    if (!this.kind[id]) return false;
    this.dirty?.add(id);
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
    if (this.puppet) return;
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
    this.dirty?.add(id);
  }

  private thaw(id: number) {
    this.dirty?.add(id);
    this.frozen.delete(id);
    this.state[id] = this.scar[id] ? CHARRED : NORMAL;
    this.paint(id);
  }

  /** remove a ragged ball of voxels; frozen and charred wood breaks further out */
  blast(p: THREE.Vector3, r: number) {
    if (this.puppet) return [] as number[];
    const out: number[] = [];
    this.sphere(p, r * 1.6, (id, d) => {
      const s = this.state[id];
      const reach = s === FROZEN ? r * 1.6 : s === CHARRED ? r * 1.3 : r;
      if (d <= reach * (0.8 + Math.random() * 0.35)) out.push(id);
    });
    for (const id of out) this.removeCell(id);
    return out;
  }

  /** remove a flat disc of voxels: a clean horizontal cut */
  slice(p: THREE.Vector3, radius: number, half: number) {
    if (this.puppet) return [] as number[];
    const out: number[] = [];
    this.sphere(p, Math.hypot(radius, half) + this.vs, (id) => {
      if (Math.abs(this.wy(id) - p.y) > half) return;
      if (Math.hypot(this.wx(id) - p.x, this.wz(id) - p.z) > radius) return;
      out.push(id);
    });
    for (const id of out) this.removeCell(id);
    return out;
  }

  /** remove a thin upright disc of voxels: a clean vertical cut through p, facing (nx, nz) */
  cutPlane(p: THREE.Vector3, nx: number, nz: number, radius: number, half: number) {
    if (this.puppet) return [] as number[];
    const out: number[] = [];
    this.sphere(p, radius, (id) => {
      const d = (this.wx(id) - p.x) * nx + (this.wz(id) - p.z) * nz;
      if (Math.abs(d) <= half) out.push(id);
    });
    for (const id of out) this.removeCell(id);
    return out;
  }

  igniteSphere(p: THREE.Vector3, r: number, chance: number) {
    if (this.puppet) return;
    this.sphere(p, r, (id, d) => {
      if (Math.random() < chance * (1 - (d / r) * 0.6)) this.ignite(id);
    });
  }

  extinguish(p: THREE.Vector3, r: number) {
    let n = 0;
    if (this.puppet) return n;
    this.sphere(p, r, (id) => {
      if (this.state[id] !== BURNING) return;
      this.dirty?.add(id);
      this.burning.delete(id);
      this.state[id] = this.kind[id] === BARK ? CHARRED : NORMAL;
      if (this.kind[id] === BARK) this.scar[id] = 1;
      this.cool[id] = 0;
      this.paint(id);
      if (n++ % 4 === 0) this.fx.steam(this.wx(id), this.wy(id), this.wz(id));
    });
    return n;
  }

  freezeSphere(p: THREE.Vector3, r: number) {
    let n = 0;
    if (this.puppet) return n;
    this.sphere(p, r, (id, d) => {
      if (d > r * (0.75 + Math.random() * 0.3)) return;
      this.dirty?.add(id);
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

  /** every frozen voxel within r, removed */
  shatter(p: THREE.Vector3, r: number) {
    if (this.puppet) return [] as number[];
    const out: number[] = [];
    this.sphere(p, r, (id) => {
      if (this.state[id] === FROZEN) out.push(id);
    });
    for (const id of out) this.removeCell(id);
    return out;
  }

  /** shaking or wind tears loose leaves and fruit, most of all on the side facing the push */
  strip(dirX: number, dirZ: number, cap: number, chance: number) {
    if (this.puppet) return [] as number[];
    const out: number[] = [];
    for (let id = 0; id < this.n && out.length < cap; id++) {
      const k = this.kind[id];
      if (k !== LEAF && k !== FRUIT) continue;
      const i = this.cx[id];
      const j = this.cy[id];
      const kk = this.cz[id];
      const exposed =
        this.atCell(i + 1, j, kk) < 0 ||
        this.atCell(i - 1, j, kk) < 0 ||
        this.atCell(i, j + 1, kk) < 0 ||
        this.atCell(i, j - 1, kk) < 0 ||
        this.atCell(i, j, kk + 1) < 0 ||
        this.atCell(i, j, kk - 1) < 0;
      if (!exposed) continue;
      const x = this.wx(id) - this.ox;
      const z = this.wz(id) - this.oz;
      const len = Math.hypot(x, z) || 1;
      const facing = dirX || dirZ ? 0.45 + 0.55 * Math.max(0, -(x * dirX + z * dirZ) / len) : 1;
      const brittle = this.state[id] !== NORMAL ? 1.6 : 1;
      if (Math.random() < chance * facing * brittle) out.push(id);
    }
    for (const id of out) this.removeCell(id);
    return out;
  }

  /** grow every missing or damaged voxel back over a few seconds, roots first */
  regrow(seconds: number) {
    if (this.puppet) return 0;
    const q: number[] = [];
    for (let id = 0; id < this.n; id++)
      if (this.kind[id] !== this.orig[id] || this.state[id] !== NORMAL || this.scar[id]) q.push(id);
    const lift = this.gh * 0.15;
    q.sort((a, b) => this.cy[a] + (this.orig[a] === BARK ? 0 : lift) - (this.cy[b] + (this.orig[b] === BARK ? 0 : lift)));
    this.regrowQ = q;
    this.regrowPos = 0;
    this.regrowAt = 0;
    this.regrowRate = Math.max(20, q.length / seconds);
    this.regrowing = q.length > 0;
    for (const id of this.burning) {
      this.state[id] = NORMAL;
      this.dirty?.add(id);
      this.paint(id);
    }
    this.burning.clear();
    return q.length;
  }

  /** a nudge that makes the whole tree sway */
  shake(dx: number, dz: number, amount: number) {
    const k = amount / Math.max(1, Math.sqrt(this.total / 4000));
    this.wob.vx += dz * k;
    this.wob.vz -= dx * k;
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

  update(dt: number, flameBudget: number) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    const burning = this.burning;
    const flameChance = Math.min(dt * 5, flameBudget / Math.max(1, burning.size));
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
      if (!this.puppet && Math.random() < rate * dt) {
        const [a, b, c] = NB[(Math.random() * NB.length) | 0];
        const nb = this.atCell(this.cx[id] + a, this.cy[id] + b, this.cz[id] + c);
        if (nb >= 0) this.ignite(nb);
      }
      if (Math.random() < flameChance) this.fx.flame(x, y, z, k === BARK);
      const f = Math.random();
      const o = id * 3;
      const life = t / this.dur[id];
      this.color[o] = 1;
      this.color[o + 1] = 0.12 + f * 0.4 - life * 0.08;
      this.color[o + 2] = 0.01 + f * 0.03;
      this.glow[id] = 0.55 + f * 0.6;
      if (t >= this.dur[id] && !this.puppet) done.push(id);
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
        this.dirty?.add(id);
        this.paint(id);
      } else {
        this.fx.ash(this.wx(id), this.wy(id), this.wz(id), this.vs);
        this.drop(id);
      }
    }

    for (const id of this.cooling) {
      this.cool[id] -= dt * 0.22;
      if (this.cool[id] <= 0) {
        this.cool[id] = 0;
        this.cooling.delete(id);
      }
      this.paint(id);
    }

    if (!this.puppet)
      for (const id of this.frozen) {
        this.t[id] += dt;
        if (this.t[id] >= this.dur[id]) this.thaw(id);
      }

    this.sprouted.length = 0;
    if (this.regrowing) {
      this.regrowAt += this.regrowRate * dt;
      while (this.regrowPos < this.regrowQ.length && this.regrowAt >= 1) {
        this.regrowAt -= 1;
        const id = this.regrowQ[this.regrowPos++];
        this.dirty?.add(id);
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
        if (this.sprouted.length < 24) this.sprouted.push(id);
      }
      if (this.regrowPos >= this.regrowQ.length) this.regrowing = false;
    }
    for (const [id, t] of this.growing) {
      const nt = t + dt * 2;
      if (nt >= 1) {
        this.growing.delete(id);
        this.place(id, 1);
      } else {
        this.growing.set(id, nt);
        this.place(id, Math.max(0.001, nt * (1.25 - nt * 0.25)));
      }
    }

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

  /* ── sharing a game ── */

  /** a cell as the host has it: true when this removed it, so the caller can show it breaking */
  applyCell(id: number, kind: number, state: number, scar: number) {
    if (id < 0 || id >= this.n) return false;
    if (!kind) return this.drop(id);
    if (!this.kind[id]) {
      this.alive++;
      this.growing.set(id, 0);
      if (this.sprouted.length < 24) this.sprouted.push(id);
      this.structureDirty = true;
    }
    this.kind[id] = kind;
    const prev = this.state[id];
    this.burning.delete(id);
    this.frozen.delete(id);
    this.state[id] = state;
    this.scar[id] = scar;
    if (state === BURNING) {
      // the host decides when it burns out; here it only flickers
      this.t[id] = 0;
      this.dur[id] = 1e9;
      this.burning.add(id);
    } else if (state === FROZEN) {
      this.t[id] = 0;
      this.dur[id] = 1e9;
      this.frozen.add(id);
    } else if (state === CHARRED && prev === BURNING) {
      this.cool[id] = 1;
      this.cooling.add(id);
    }
    this.paint(id);
    return false;
  }

  /** every cell back as it first grew, before a host's picture of the tree is laid over it */
  resetPristine() {
    this.burning.clear();
    this.frozen.clear();
    this.cooling.clear();
    this.growing.clear();
    this.regrowQ = [];
    this.regrowing = false;
    for (let id = 0; id < this.n; id++) {
      if (this.kind[id] === this.orig[id] && this.state[id] === NORMAL && !this.scar[id]) continue;
      if (!this.kind[id]) this.alive++;
      this.kind[id] = this.orig[id];
      this.state[id] = NORMAL;
      this.scar[id] = 0;
      this.cool[id] = 0;
      this.place(id, 1);
      this.paint(id);
    }
    this.structureDirty = true;
  }

  /** every cell that differs from how the tree first grew, for a player who has just joined */
  changedCells() {
    const out: number[] = [];
    for (let id = 0; id < this.n; id++)
      if (this.kind[id] !== this.orig[id] || this.state[id] !== NORMAL || this.scar[id]) out.push(id);
    return out;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}
