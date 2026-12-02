import type * as T from "three";
import type { Builder, StageApi, StageCtx, Three } from "@/components/three/stage";

/*
 * The voxel kit behind every picture on the site. Nothing here is painted: each front is a
 * small diorama built from cubes in code, in the same palette as the Spell Grove, and the
 * stills on the page are frames rendered from these same models.
 */

export const C = {
  teal: 0x013230,
  tealMid: 0x0d5c57,
  tealSoft: 0x2c7a80,
  cream: 0xf3ebdd,
  paper: 0xf7efe1,
  orange: 0xff6a1f,
  orangeSoft: 0xff8a3d,
  grass: 0x4d9668,
  grassDark: 0x3d7f56,
  grassLight: 0x6fae7f,
  leaf: 0x356f4a,
  leafDeep: 0x2a5c3d,
  mint: 0x9bdcab,
  dirt: 0x7a4a2b,
  dirtDark: 0x5a3a22,
  dirtLight: 0x8a5a36,
  soil: 0x4f3220,
  stone: 0xa9a294,
  stoneLight: 0xcfc8b6,
  wood: 0x8a5a36,
  woodDark: 0x5a3a22,
  plank: 0xb9834f,
  water: 0x6fb3e0,
  waterDeep: 0x3f8fc4,
  yellow: 0xf5bd4a,
  pink: 0xe58aa0,
  lilac: 0x9a86d6,
  peach: 0xffb37a,
  white: 0xf7f3ea,
  grey: 0xa9a9a9,
  greyDark: 0x6f7472,
  black: 0x161616,
  skin: 0xc68e64,
  skinDark: 0x9a6a48,
  glass: 0xcfe9e4,
  steel: 0x8c9896,
  cloud: 0xfbf6ec,
};

/* ── the grid ─────────────────────────────────────────────────────────────── */

const K = (x: number, y: number, z: number) => x + 512 + (y + 512) * 1024 + (z + 512) * 1048576;

export function hash3(x: number, y: number, z: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Fill = number | ((x: number, y: number, z: number) => number | null);

/** anything voxels can be written into: the grid itself, or a moved and turned view of it */
export interface Writer {
  set(x: number, y: number, z: number, c: number): void;
  del(x: number, y: number, z: number): void;
  has(x: number, y: number, z: number): boolean;
}

/** a sparse grid of unit cubes; integer coordinates, a cube at (x,y,z) fills [x,x+1] */
export class Vox implements Writer {
  cells = new Map<number, number>();

  set(x: number, y: number, z: number, c: number) {
    this.cells.set(K(x, y, z), c);
  }
  del(x: number, y: number, z: number) {
    this.cells.delete(K(x, y, z));
  }
  has(x: number, y: number, z: number) {
    return this.cells.has(K(x, y, z));
  }
  get(x: number, y: number, z: number) {
    return this.cells.get(K(x, y, z));
  }
  get size() {
    return this.cells.size;
  }

  forEach(fn: (x: number, y: number, z: number, c: number) => void) {
    for (const [k, c] of this.cells) {
      const x = (k % 1024) - 512;
      const y = (Math.floor(k / 1024) % 1024) - 512;
      const z = Math.floor(k / 1048576) - 512;
      fn(x, y, z, c);
    }
  }

  /** one exposed-faces-only geometry with vertex colours and baked corner shading */
  geometry(THREE: Three, jitter = 0.05) {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const c3 = new THREE.Color();
    const AO = [0.58, 0.74, 0.88, 1];
    const p = [0, 0, 0];
    const q = [0, 0, 0];
    const has = (a: number[]) => this.cells.has(K(a[0], a[1], a[2]));

    this.forEach((x, y, z, c) => {
      c3.setHex(c);
      const j = 1 + (hash3(x, y, z) - 0.5) * 2 * jitter;
      for (let a = 0; a < 3; a++) {
        for (const s of [1, -1]) {
          p[0] = x;
          p[1] = y;
          p[2] = z;
          q[0] = x;
          q[1] = y;
          q[2] = z;
          q[a] += s;
          if (has(q)) continue;
          const u = (a + 1) % 3;
          const v = (a + 2) % 3;
          const shade = a === 1 ? (s > 0 ? 1 : 0.7) : a === 0 ? 0.86 : 0.94;
          const corners = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
          const base = pos.length / 3;
          const ao: number[] = [];
          for (const [du, dv] of corners) {
            const w = [x, y, z];
            w[a] = p[a] + (s > 0 ? 1 : 0);
            w[u] = p[u] + du;
            w[v] = p[v] + dv;
            pos.push(w[0], w[1], w[2]);
            nor.push(a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0);
            const s1 = [...q];
            s1[u] += du ? 1 : -1;
            const s2 = [...q];
            s2[v] += dv ? 1 : -1;
            const cc = [...q];
            cc[u] += du ? 1 : -1;
            cc[v] += dv ? 1 : -1;
            const o1 = has(s1) ? 1 : 0;
            const o2 = has(s2) ? 1 : 0;
            const level = o1 && o2 ? 0 : 3 - (o1 + o2 + (has(cc) ? 1 : 0));
            ao.push(level);
            const k = shade * j * AO[level];
            col.push(c3.r * k, c3.g * k, c3.b * k);
          }
          if (ao[0] + ao[2] >= ao[1] + ao[3]) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          else idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        }
      }
    });

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** a view of a grid, moved to (ox,oy,oz) and turned in quarter turns about y (0 faces +z) */
export function at(w: Writer, ox: number, oy: number, oz: number, turn = 0): Writer {
  const map = (x: number, z: number): [number, number] => {
    switch (((turn % 4) + 4) % 4) {
      case 1:
        return [z, -x - 1];
      case 2:
        return [-x - 1, -z - 1];
      case 3:
        return [-z - 1, x];
      default:
        return [x, z];
    }
  };
  return {
    set: (x, y, z, c) => {
      const [X, Z] = map(x, z);
      w.set(ox + X, oy + y, oz + Z, c);
    },
    del: (x, y, z) => {
      const [X, Z] = map(x, z);
      w.del(ox + X, oy + y, oz + Z);
    },
    has: (x, y, z) => {
      const [X, Z] = map(x, z);
      return w.has(ox + X, oy + y, oz + Z);
    },
  };
}

/* ── shapes ───────────────────────────────────────────────────────────────── */

export function box(w: Writer, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: Fill) {
  for (let i = 0; i < sx; i++)
    for (let j = 0; j < sy; j++)
      for (let k = 0; k < sz; k++) {
        const X = x + i;
        const Y = y + j;
        const Z = z + k;
        const v = typeof c === "number" ? c : c(X, Y, Z);
        if (v !== null) w.set(X, Y, Z, v);
      }
}

/** recolour only the cubes already there */
export function paint(w: Writer, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number) {
  for (let i = 0; i < sx; i++)
    for (let j = 0; j < sy; j++)
      for (let k = 0; k < sz; k++) if (w.has(x + i, y + j, z + k)) w.set(x + i, y + j, z + k, c);
}

/** an upright cylinder centred on the cube (cx, cz) */
export function cyl(w: Writer, cx: number, y: number, cz: number, r: number, h: number, c: Fill, hollow = false) {
  const R = Math.ceil(r);
  for (let dx = -R; dx <= R; dx++)
    for (let dz = -R; dz <= R; dz++) {
      const d = dx * dx + dz * dz;
      if (d > r * r + r * 0.6) continue;
      if (hollow && d < (r - 1) * (r - 1) + (r - 1) * 0.6) continue;
      box(w, cx + dx, y, cz + dz, 1, h, 1, c);
    }
}

export function ball(w: Writer, cx: number, cy: number, cz: number, r: number, c: Fill) {
  const R = Math.ceil(r);
  for (let dx = -R; dx <= R; dx++)
    for (let dy = -R; dy <= R; dy++)
      for (let dz = -R; dz <= R; dz++)
        if (dx * dx + dy * dy + dz * dz <= r * r + r * 0.5) box(w, cx + dx, cy + dy, cz + dz, 1, 1, 1, c);
}

export function line(w: Writer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    w.set(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), Math.round(z0 + (z1 - z0) * t), c);
  }
}

/**
 * A floating block of land: a grass top whose surface sits at y = 0 (the top cubes are at
 * y = -1), stepping in toward a rough underside of earth and stone.
 */
export function island(
  w: Writer,
  opts: { w: number; d: number; depth?: number; seed?: number; top?: (x: number, z: number) => number | null | undefined },
) {
  const depth = opts.depth ?? 6;
  const seed = opts.seed ?? 1;
  const R = 4;
  for (let k = 0; k < depth; k++) {
    const inset = k === 0 ? 0 : k * 0.9 + k * k * 0.12;
    for (let x = -Math.ceil(opts.w / 2); x < Math.ceil(opts.w / 2); x++)
      for (let z = -Math.ceil(opts.d / 2); z < Math.ceil(opts.d / 2); z++) {
        const rough = k === 0 ? 0 : hash3(x, k, z + seed * 31) * 1.4;
        const hw = opts.w / 2 - inset - rough;
        const hd = opts.d / 2 - inset - rough;
        const r = Math.max(1, R - inset * 0.25);
        const dx = Math.max(0, Math.abs(x + 0.5) - (hw - r));
        const dz = Math.max(0, Math.abs(z + 0.5) - (hd - r));
        if (hw < 1 || hd < 1 || Math.hypot(dx, dz) > r) continue;
        const y = -1 - k;
        if (k === 0) {
          const t = opts.top?.(x, z);
          if (t === null) continue;
          const h = hash3(x, seed, z);
          w.set(x, y, z, t ?? (h < 0.12 ? C.grassDark : h > 0.9 ? C.grassLight : C.grass));
        } else {
          const h = hash3(x, y, z + seed);
          const c = k === 1 ? C.dirtLight : k < 3 ? (h < 0.3 ? C.dirt : C.dirtLight) : h < 0.18 ? C.stone : h < 0.6 ? C.dirt : C.dirtDark;
          w.set(x, y, z, c);
        }
      }
  }
}

/* ── things that grow ─────────────────────────────────────────────────────── */

export type Bloom = "daisy" | "sunflower" | "tulip" | "lavender" | "poppy" | "sprout";

/** a flower standing on the cube at (x, y0, z): stem first, then the head */
export function flower(w: Writer, x: number, y0: number, z: number, kind: Bloom, color: number, h = 4) {
  const stem = C.grassDark;
  if (kind === "sprout") {
    w.set(x, y0, z, stem);
    w.set(x + 1, y0 + 1, z, C.grassLight);
    w.set(x - 1, y0 + 1, z, C.grassLight);
    w.set(x, y0 + 1, z, C.grassLight);
    return;
  }
  const stemH = kind === "sunflower" ? h + 2 : h;
  box(w, x, y0, z, 1, stemH, 1, stem);
  w.set(x + 1, y0 + 1, z, C.grassLight);
  w.set(x - 1, y0 + Math.min(2, stemH - 1), z, C.grassLight);
  const t = y0 + stemH;
  switch (kind) {
    case "daisy":
      box(w, x - 1, t, z - 1, 3, 1, 3, color);
      w.del(x - 1, t, z - 1);
      w.del(x + 1, t, z + 1);
      w.set(x, t, z, C.yellow);
      w.set(x, t + 1, z, C.yellow);
      break;
    case "tulip":
      box(w, x - 1, t, z - 1, 3, 2, 3, color);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) w.del(x + dx, t, z + dz);
      w.set(x - 1, t + 2, z, color);
      w.set(x + 1, t + 2, z, color);
      w.set(x, t + 2, z - 1, color);
      w.set(x, t + 2, z + 1, color);
      break;
    case "lavender":
      for (let i = 0; i < 4; i++) {
        w.set(x, t + i, z, color);
        if (i % 2 === 0) {
          w.set(x - 1, t + i, z, color);
          w.set(x + 1, t + i, z, color);
        } else {
          w.set(x, t + i, z - 1, color);
          w.set(x, t + i, z + 1, color);
        }
      }
      w.set(x, t + 4, z, color);
      break;
    case "poppy":
      box(w, x - 1, t, z - 1, 3, 1, 3, color);
      w.set(x - 2, t, z, color);
      w.set(x + 2, t, z, color);
      w.set(x, t, z - 2, color);
      w.set(x, t, z + 2, color);
      w.set(x, t + 1, z, 0x2a1a1a);
      break;
    case "sunflower":
      // a face turned to the front: a ring of petals round a brown seed head
      for (let dx = -2; dx <= 2; dx++)
        for (let dy = -2; dy <= 2; dy++) {
          if (Math.abs(dx) === 2 && Math.abs(dy) === 2) continue;
          w.set(x + dx, t + 1 + dy, z + 1, Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? C.woodDark : C.yellow);
        }
      w.set(x, t, z, stem);
      w.set(x - 1, y0 + 3, z, C.leaf);
      w.set(x + 1, y0 + 4, z, C.leaf);
      w.set(x + 2, y0 + 4, z, C.leaf);
      break;
  }
}

/** a clay pot with soil, its rim on top */
export function pot(w: Writer, x: number, y: number, z: number, r = 1, h = 2, color = C.orange) {
  cyl(w, x, y, z, r, h, color);
  cyl(w, x, y + h, z, r + 0.4, 1, color);
  cyl(w, x, y + h, z, Math.max(0.4, r - 0.6), 1, C.soil);
}

export function sapling(w: Writer, x: number, y: number, z: number, h = 4, crown = C.grassLight) {
  box(w, x, y, z, 1, h, 1, C.wood);
  ball(w, x, y + h + 1, z, 1.6, (X, Y, Z) => (hash3(X, Y, Z) < 0.25 ? C.leaf : crown));
}

export function tree(w: Writer, x: number, y: number, z: number, h = 7, r = 3.2, seed = 1) {
  box(w, x, y, z, 1, h, 1, C.woodDark);
  box(w, x - 1, y, z, 1, 1, 1, C.woodDark);
  ball(w, x, y + h + 1, z, r, (X, Y, Z) => {
    const n = hash3(X, Y + seed, Z);
    return n < 0.08 ? null : n < 0.35 ? C.leafDeep : n < 0.8 ? C.leaf : C.grassDark;
  });
}

export function pine(w: Writer, x: number, y: number, z: number, h = 9) {
  box(w, x, y, z, 1, 2, 1, C.woodDark);
  for (let i = 0; i < h; i++) {
    const r = Math.max(0, (h - i) * 0.32);
    cyl(w, x, y + 2 + i, z, r, 1, i % 3 === 0 ? C.leafDeep : C.leaf);
  }
}

export function grassTufts(w: Writer, n: number, wx: number, dz: number, seed: number, keep?: (x: number, z: number) => boolean) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor((r() - 0.5) * wx);
    const z = Math.floor((r() - 0.5) * dz);
    if (keep && !keep(x, z)) continue;
    if (!w.has(x, -1, z) || w.has(x, 0, z)) continue;
    w.set(x, 0, z, r() < 0.5 ? C.grassLight : C.mint);
  }
}

/** a person about 13 cubes tall, facing +z; `arms` raises one or both forearms */
export function person(
  w: Writer,
  o: { shirt: number; pants: number; hair?: number; skin?: number; cap?: number; apron?: number; reach?: "right" | "both" },
) {
  const skin = o.skin ?? C.skin;
  // legs and shoes
  box(w, -2, 0, -1, 2, 1, 2, C.black);
  box(w, 1, 0, -1, 2, 1, 2, C.black);
  box(w, -2, 1, -1, 2, 4, 2, o.pants);
  box(w, 1, 1, -1, 2, 4, 2, o.pants);
  box(w, -2, 5, -1, 5, 1, 2, o.pants);
  // body
  box(w, -2, 6, -1, 5, 4, 2, o.shirt);
  if (o.apron) box(w, -1, 4, 1, 3, 5, 1, o.apron);
  // arms
  box(w, -3, 6, -1, 1, 4, 2, o.shirt);
  box(w, 3, 6, -1, 1, 4, 2, o.shirt);
  w.set(-3, 5, 0, skin);
  if (o.reach) {
    box(w, 3, 7, 1, 1, 1, 2, skin);
    w.del(3, 6, 0);
    w.del(3, 6, -1);
  } else w.set(3, 5, 0, skin);
  if (o.reach === "both") {
    box(w, -3, 7, 1, 1, 1, 2, skin);
    w.del(-3, 5, 0);
  }
  // head
  box(w, -1, 10, -1, 3, 3, 3, skin);
  w.set(-1, 11, 1, C.black);
  w.set(1, 11, 1, C.black);
  box(w, -1, 13, -1, 3, 1, 3, o.hair ?? C.woodDark);
  box(w, -1, 11, -1, 3, 2, 1, o.hair ?? C.woodDark);
  if (o.cap) {
    box(w, -2, 13, -2, 5, 1, 5, o.cap);
    box(w, -1, 14, -1, 3, 1, 3, o.cap);
    box(w, -1, 13, 3, 3, 1, 1, o.cap);
  }
}

/* ── Carlos ───────────────────────────────────────────────────────────────── */

export type CarlosPose = "sitting" | "gardener" | "oops" | "astronaut" | "desk" | "asleep" | "walking";

const CAT = { white: 0xf7f3ea, grey: 0xa9a9a9, stripe: 0x8d8d8d, pink: 0xf4a3b5, shades: 0x111111 };

/**
 * Carlos, a white cat with a grey cap and patch and black sunglasses, about 25 cubes tall,
 * sitting and facing +z. Written at the same proportions as the Carlos in the Spell Grove.
 */
export function carlos(w: Writer, pose: CarlosPose = "sitting") {
  const { white, grey, stripe, pink, shades } = CAT;
  if (pose === "asleep") {
    // curled up: a loaf with the head tucked to one side
    box(w, -6, 0, -4, 12, 6, 9, white);
    box(w, -5, 6, -3, 10, 1, 7, white);
    paint(w, -6, 2, -2, 1, 4, 4, grey);
    box(w, 4, 0, -5, 6, 7, 8, white);
    box(w, 4, 6, -5, 6, 1, 8, grey);
    box(w, 5, 7, -4, 2, 2, 2, grey);
    box(w, 8, 7, -4, 2, 2, 2, grey);
    box(w, 5, 2, 3, 4, 1, 1, shades);
    box(w, 6, 1, 3, 2, 1, 1, shades);
    box(w, -8, 0, 2, 9, 2, 2, white);
    box(w, -8, 0, 2, 2, 2, 2, grey);
    return;
  }

  const walking = pose === "walking";
  // body
  if (walking) {
    box(w, -4, 4, -8, 9, 8, 15, white);
    paint(w, -4, 7, -4, 1, 4, 6, grey);
    for (const [x, z] of [[-4, -8], [3, -8], [-4, 4], [3, 4]]) box(w, x, 0, z, 2, 4, 3, white);
    box(w, 0, 10, -11, 2, 2, 3, white);
    box(w, 0, 12, -12, 2, 3, 2, white);
    box(w, 0, 15, -12, 2, 2, 2, grey);
  } else {
    box(w, -5, 0, -5, 10, 12, 10, white);
    box(w, -6, 0, -5, 12, 4, 11, white);
    paint(w, -6, 5, -1, 1, 6, 5, grey);
    paint(w, -5, 5, -1, 1, 6, 5, grey);
    box(w, -4, 0, 5, 3, 7, 2, white);
    box(w, 1, 0, 5, 3, 7, 2, white);
    // the tail curls round the front
    box(w, 6, 0, -4, 2, 2, 9, white);
    box(w, 3, 0, 6, 5, 2, 2, white);
    box(w, 1, 0, 7, 2, 2, 2, grey);
  }

  // head
  const hy = walking ? 10 : 12;
  const hz = walking ? 3 : 0;
  box(w, -6, hy, hz - 5, 12, 9, 11, white);
  box(w, -6, hy + 7, hz - 5, 12, 2, 11, grey);
  for (const x of [-3, 0, 3]) box(w, x, hy + 8, hz + 1, 1, 1, 4, stripe);
  // ears
  const ear = (x0: number, dir: number) => {
    const rows = [3, 3, 2, 1];
    rows.forEach((n, i) => {
      for (let k = 0; k < n; k++) box(w, dir > 0 ? x0 + k : x0 - k, hy + 9 + i, hz - 2, 1, 1, 3, grey);
    });
    w.set(dir > 0 ? x0 + 1 : x0 - 1, hy + 9, hz, pink);
    w.set(dir > 0 ? x0 + 1 : x0 - 1, hy + 10, hz, pink);
  };
  ear(-6, 1);
  ear(5, -1);
  // sunglasses, nose and smile on the front face
  const f = hz + 6;
  if (pose === "oops") {
    box(w, -5, hy + 2, f, 4, 3, 1, shades);
    box(w, 1, hy + 3, f, 4, 3, 1, shades);
    line(w, -6, hy + 4, f, 5, hy + 5, f, shades);
  } else {
    box(w, -6, hy + 5, f, 12, 1, 1, shades);
    box(w, -5, hy + 3, f, 4, 3, 1, shades);
    box(w, 1, hy + 3, f, 4, 3, 1, shades);
    w.set(-4, hy + 4, f, 0x5f6f6c);
  }
  w.set(-1, hy + 2, f - 1, pink);
  w.set(0, hy + 2, f - 1, pink);
  if (pose === "oops") {
    box(w, -1, hy, f - 1, 2, 1, 1, C.teal);
  } else {
    w.set(-2, hy + 1, f - 1, C.teal);
    w.set(1, hy + 1, f - 1, C.teal);
    w.set(-1, hy, f - 1, C.teal);
    w.set(0, hy, f - 1, C.teal);
  }

  if (pose === "gardener") {
    // a green apron, and a straw hat with an orange band
    paint(w, -3, 4, 4, 6, 7, 1, C.grassDark);
    paint(w, -4, 0, 6, 8, 4, 1, C.grassDark);
    box(w, -8, hy + 9, hz - 7, 16, 1, 15, C.yellow);
    box(w, -5, hy + 10, hz - 4, 10, 3, 9, C.yellow);
    box(w, -5, hy + 10, hz - 4, 10, 1, 9, C.orange);
    for (const [dx, dz] of [[-8, -7], [7, -7], [-8, 7], [7, 7]]) w.del(dx, hy + 9, hz + dz);
  }
  if (pose === "astronaut") {
    // collar, pack and antenna; the glass dome is drawn separately
    box(w, -7, 11, -6, 14, 1, 13, C.orange);
    box(w, -4, 3, -8, 8, 9, 3, C.stoneLight);
    box(w, -3, 9, -9, 2, 2, 1, C.orange);
    box(w, 6, 22, -1, 1, 4, 1, C.steel);
    w.set(6, 26, -1, C.orange);
    paint(w, -5, 0, -5, 10, 11, 10, 0xe8ecea);
  }
}

/** the astronaut's glass dome, as its own grid so it can be drawn see-through */
export function carlosDome(w: Writer) {
  for (let x = -8; x <= 7; x++)
    for (let y = 11; y <= 24; y++)
      for (let z = -7; z <= 8; z++) {
        const d = Math.hypot((x + 0.5) / 8.2, (y - 17.5) / 7.4, (z - 0.5) / 8.2);
        if (d <= 1 && d > 0.86) w.set(x, y, z, C.glass);
      }
}

/* ── the stage ────────────────────────────────────────────────────────────── */

export type Tick = (t: number, dt: number) => void;

export type Kit = ReturnType<typeof stage>;

/** a vertical sky painted onto a canvas: stops from top (0) to bottom (1) */
function skyTexture(THREE: Three, stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  for (const [o, s] of stops) grad.addColorStop(o, s);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const SKIES = {
  day: [
    [0, "#7fbfb6"],
    [0.6, "#cfe3d6"],
    [1, "#f6e8cf"],
  ] as [number, string][],
  rain: [
    [0, "#6f8e8a"],
    [0.6, "#a9bdb4"],
    [1, "#e2e2d2"],
  ] as [number, string][],
  dusk: [
    [0, "#0d4f4b"],
    [0.55, "#2c7a80"],
    [1, "#f3c9a0"],
  ] as [number, string][],
  night: [
    [0, "#011d1c"],
    [0.6, "#013230"],
    [1, "#0d5c57"],
  ] as [number, string][],
};

/**
 * Lights, sky and the orbiting camera shared by every diorama. The camera sways a few degrees
 * (the page's one ambient motion) and turns when dragged; with reduced motion it holds still.
 */
export function stage(
  ctx: StageCtx,
  o: {
    sky?: [number, string][] | null;
    night?: boolean;
    yaw?: number;
    pitch?: number;
    dist: number;
    target: [number, number, number];
    hfov?: number;
    shadow?: number;
    sway?: number;
  },
) {
  const { THREE, scene, camera, renderer } = ctx;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (o.sky !== null) scene.background = skyTexture(THREE, o.sky ?? SKIES.day);

  const night = !!o.night;
  const hemi = new THREE.HemisphereLight(night ? 0x7fb0a8 : 0xe2f0ea, night ? 0x2a1c10 : 0x8a5a36, night ? 1.1 : 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(night ? 0xffd9b0 : 0xfff0d6, night ? 1.5 : 2.4);
  sun.position.set(-34, 60, 42);
  sun.castShadow = true;
  const S = o.shadow ?? 30;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 220 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glass = new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const cube = new THREE.BoxGeometry(1, 1, 1);

  const ticks: Tick[] = [];

  /** turn a grid into a mesh and add it (to the scene, or to a parent) */
  const add = (v: Vox, kind: "solid" | "glow" | "glass" = "solid", parent: T.Object3D = scene) => {
    const mesh = new THREE.Mesh(v.geometry(THREE, kind === "solid" ? 0.05 : 0), kind === "glow" ? glow : kind === "glass" ? glass : solid);
    mesh.castShadow = kind === "solid";
    mesh.receiveShadow = kind !== "glow";
    parent.add(mesh);
    return mesh;
  };

  /** a group whose origin sits at a pivot, holding a mesh drawn in world cube coordinates */
  const pivot = (v: Vox, px: number, py: number, pz: number, kind: "solid" | "glow" | "glass" = "solid", parent: T.Object3D = scene) => {
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    const m = add(v, kind, g);
    m.position.set(-px, -py, -pz);
    parent.add(g);
    return g;
  };

  /** many loose cubes of one size, for rain, smoke, sparks and stars */
  const cubes = (n: number, color: number, size = 1, lit = true) => {
    const mat = lit ? new THREE.MeshLambertMaterial({ color }) : new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.InstancedMesh(cube, mat, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    mesh.userData.size = size;
    scene.add(mesh);
    return mesh;
  };
  const dummy = new THREE.Object3D();
  const place = (m: T.InstancedMesh, i: number, x: number, y: number, z: number, s = 1) => {
    dummy.position.set(x, y, z);
    dummy.scale.setScalar((m.userData.size as number) * s);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  };

  /** far stars on a dome behind the island */
  const stars = (n: number, seed = 3) => {
    const m = cubes(n, 0xf3ebdd, 0.45, false);
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const a = (r() - 0.5) * 2.4;
      const e = 0.18 + r() * 0.9;
      place(m, i, Math.sin(a) * 160, 30 + Math.sin(e) * 120, -Math.cos(a) * 160, 0.6 + r());
    }
    m.instanceMatrix.needsUpdate = true;
    return m;
  };

  let yawDrag = 0;
  let pitchDrag = 0;
  const yaw0 = o.yaw ?? 0.62;
  const pitch0 = o.pitch ?? 0.5;
  const sway = o.sway ?? 0.14;
  const [tx, ty, tz] = o.target;
  const aim = (t: number) => {
    const yaw = yaw0 + (ctx.reduce ? 0 : Math.sin(t * 0.13) * sway) + yawDrag;
    const pitch = Math.min(1.1, Math.max(0.15, pitch0 + pitchDrag));
    camera.position.set(
      tx + Math.sin(yaw) * Math.cos(pitch) * o.dist,
      ty + Math.sin(pitch) * o.dist,
      tz + Math.cos(yaw) * Math.cos(pitch) * o.dist,
    );
    camera.lookAt(tx, ty, tz);
  };

  const api = (extra?: Partial<StageApi>): StageApi => ({
    hfov: o.hfov ?? 34,
    update: (t, dt) => {
      aim(t);
      for (const tick of ticks) tick(t, dt);
    },
    drag: (dx, dy) => {
      yawDrag -= dx * 0.008;
      pitchDrag = Math.min(0.45, Math.max(-0.3, pitchDrag + dy * 0.004));
    },
    ...extra,
  });

  return { THREE, scene, camera, renderer, ctx, add, pivot, cubes, place, stars, ticks, api, sun, hemi, solid, glow, glass };
}

/** fit the vertical field of view so a horizontal one holds, as ThreeStage does */
export function fitFov(camera: T.PerspectiveCamera, hfov: number) {
  const half = Math.tan((hfov * Math.PI) / 360) / camera.aspect;
  camera.fov = Math.min(70, (Math.atan(half) * 360) / Math.PI);
  camera.updateProjectionMatrix();
}

export type { Builder };
