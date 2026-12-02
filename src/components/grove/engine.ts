import * as THREE from "three";
import { buildArms } from "./arms";
import { Avatar } from "./avatars";
import { GroveSfx } from "./audio";
import { Chunk, Debris, Particles } from "./fx";
import { CHAR, EVOLVE_VOXELS, evolvedSkill, FUSION_SECS, fusionKey, fusionName, SKILL, type CharId, type SkillId } from "./spells";
import { BARK, FROZEN, LEAF, SPECIES, VoxelTree, type SpeciesKey } from "./tree";
import { buildWorld, CLEARING, groundAt, type Plot } from "./world";
import type { Mode, Sender } from "./net";

/**
 * Spell Grove: walk a clearing in first person and take voxel trees apart with seven characters'
 * skills. The Elder Tree stands in the middle; a ring of smaller trees surrounds it. Every tree
 * that dies grows back after a short wait, and can be hit again while it grows. Destroying wood
 * fills an evolution meter; when it is full, two characters can fuse for a while, and every hand
 * sign then fires both of their skills at once, harder.
 */

export type TreeLife = "alive" | "dead" | "regrowing";

export interface TargetInfo {
  name: string;
  integrity: number;
  life: TreeLife;
  elder: boolean;
}

export interface NetPlayer {
  id: number;
  name: string;
  char: CharId;
  hp: number;
  score: number;
  alive: boolean;
  me: boolean;
}

export interface NetHud {
  role: "host" | "guest";
  mode: Mode;
  players: NetPlayer[];
  /** you are down: who did it, and seconds until you are back */
  down: { by: string; left: number } | null;
}

export interface Hud {
  standing: number;
  total: number;
  elder: { integrity: number; life: TreeLife };
  casts: number;
  cleared: number;
  felled: number;
  burning: number;
  frozen: number;
  cooldown: Record<SkillId, number>;
  target: TargetInfo | null;
  /** 0..1, full means two characters can be fused */
  meter: number;
  fusion: { a: CharId; b: CharId; name: string; left: number; cooldown: number[] } | null;
  /** a shared game on this Wi-Fi, if you are in one */
  net: NetHud | null;
}

export interface GroveCallbacks {
  onHud: (h: Hud) => void;
  onToast: (text: string) => void;
  onFlash: (color: string, strength: number) => void;
  onLock: (locked: boolean) => void;
  /** number keys 1–5 */
  onKeySlot: (slot: number) => void;
  /** Q and E */
  onKeySwitch: (dir: 1 | -1) => void;
  /** F */
  onKeyEvolve: () => void;
  /** a skill went off; `also` is the second skill when fused */
  onCast: (id: SkillId, also?: SkillId) => void;
}

type V3 = [number, number, number];
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const FIRE0: V3 = [1, 0.6, 0.12];
const FIRE1: V3 = [0.85, 0.06, 0.0];
const SMOKE0: V3 = [0.16, 0.14, 0.13];
const SMOKE1: V3 = [0.42, 0.4, 0.38];
const LILAC: V3 = [0.48, 0.38, 0.85];
const WATER: V3 = [0.35, 0.7, 1];
const ICEC: V3 = [0.85, 0.97, 1];
const SPARK: V3 = [1, 0.95, 0.55];
const AIR: V3 = [0.95, 0.97, 0.94];
const LEAFC: V3 = [0.15, 0.4, 0.2];
const STONE = [0x9f9886, 0x7d766a, 0xb5ad9b, 0x6b4526];

const lin = (hex: number) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b] as V3;
};

/** the ring of trees around the Elder Tree */
const RING: SpeciesKey[] = ["oak", "pine", "maple", "birch", "blossom", "pine", "oak", "maple", "birch", "blossom"];
const CARLOS: [number, number] = [-15, 17];

interface Slot {
  tree: VoxelTree;
  life: TreeLife;
  respawnAt: number;
  elder: boolean;
  structT: number;
}

export function createGrove(canvas: HTMLCanvasElement, wrap: HTMLElement, cb: GroveCallbacks) {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.25 : 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 1400);
  camera.rotation.order = "YXZ";

  /* ── layout ── */

  const spots: { sp: SpeciesKey; x: number; z: number; elder: boolean }[] = [{ sp: "elder", x: 0, z: 0, elder: true }];
  RING.forEach((sp, i) => {
    const a = Math.PI / 2 - Math.PI / RING.length + (i / RING.length) * Math.PI * 2;
    const r = 27 + (i % 3) * 3.5;
    spots.push({ sp, x: Math.cos(a) * r, z: Math.sin(a) * r, elder: false });
  });
  const plots: Plot[] = spots.map((s) => ({ x: s.x, z: s.z, soil: s.elder ? 11 : 3.2 }));

  const world = buildWorld(scene, plots, CARLOS, coarse ? 2048 : 4096);
  const glowFx = new Particles(scene, 9000, true);
  const smokeFx = new Particles(scene, 5000, false);
  const debris = new Debris(scene, 16000);
  const sfx = new GroveSfx();
  const arms = buildArms();

  const fxHooks = {
    flame(x: number, y: number, z: number, strong: boolean) {
      glowFx.emit(x + rnd(0.12), y + 0.1, z + rnd(0.12), rnd(0.35), 1.4 + Math.random() * 1.6, rnd(0.35), {
        life: 0.65,
        size: strong ? 0.55 : 0.42,
        grow: 0.25,
        c0: FIRE0,
        c1: FIRE1,
        grav: -2.4,
        drag: 1.2,
      });
      if (Math.random() < 0.2)
        smokeFx.emit(x, y + 0.5, z, rnd(0.3), 1 + Math.random(), rnd(0.3), {
          life: 2.6,
          size: 0.6,
          grow: 2.8,
          c0: SMOKE0,
          c1: SMOKE1,
          alpha: 0.4,
          grav: -1.2,
          drag: 0.8,
        });
    },
    ash(x: number, y: number, z: number, size: number) {
      if (Math.random() < 0.6)
        debris.spawn(x, y, z, rnd(0.6), 0.6, rnd(0.6), 0.03, 0.025, 0.02, {
          life: 2.4,
          size: size * 0.5,
          grav: 2.5,
          drag: 1.6,
          glow: 0.9,
          float: 1,
          spin: 4,
        });
      if (Math.random() < 0.4)
        glowFx.emit(x, y, z, rnd(0.5), 1.5 + Math.random() * 2, rnd(0.5), {
          life: 1.4,
          size: 0.12,
          c0: [1, 0.5, 0.1],
          c1: [0.6, 0.05, 0],
          grav: -0.8,
          drag: 0.6,
        });
    },
    steam(x: number, y: number, z: number) {
      if (Math.random() < 0.5)
        smokeFx.emit(x, y, z, rnd(0.3), 1.6, rnd(0.3), {
          life: 1.4,
          size: 0.45,
          grow: 2.4,
          c0: [0.9, 0.93, 0.95],
          alpha: 0.5,
          grav: -0.8,
          drag: 1,
        });
    },
  };

  const slots: Slot[] = spots.map((s, i) => ({
    tree: new VoxelTree(scene, fxHooks, SPECIES[s.sp], s.x, s.z, 11 + i * 97),
    life: "alive",
    respawnAt: 0,
    elder: s.elder,
    structT: 0,
  }));
  const elder = slots[0];

  /* ── shared projectile parts ── */

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const edges = new THREE.EdgesGeometry(unit);
  const ringGeo = new THREE.RingGeometry(0.85, 1, 48, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const basic = (color: number, extra: THREE.MeshBasicMaterialParameters = {}) =>
    new THREE.MeshBasicMaterial({ color, ...extra });
  const mats = {
    fireCore: basic(0xffe2a0),
    fire: basic(0xff6a1f),
    lava: basic(0xff8a3d),
    rock: new THREE.MeshLambertMaterial({ color: 0x3b2f2a }),
    stone: new THREE.MeshLambertMaterial({ color: 0x9f9886 }),
    stoneDark: new THREE.MeshLambertMaterial({ color: 0x6f685c }),
    ice: basic(0xbff0ff),
    iceCore: basic(0xffffff),
    iceBlock: new THREE.MeshLambertMaterial({ color: 0xbfeeff, emissive: 0x2a5a6a, transparent: true, opacity: 0.88 }),
    water: new THREE.MeshLambertMaterial({ color: 0x3f9fdc, emissive: 0x0d3a5a, transparent: true, opacity: 0.5, depthWrite: false }),
    air: basic(0xe9f5ee, { transparent: true, opacity: 0.35, depthWrite: false }),
    ballCore: basic(0xfffbe0),
    foam: new THREE.MeshLambertMaterial({ color: 0xf3ebdd, emissive: 0x2a2a2a }),
    blade: basic(0xdff6ff, { transparent: true, opacity: 0.9 }),
    cloud: new THREE.MeshLambertMaterial({ color: 0x4a5560, transparent: true, opacity: 0.92 }),
    voidCore: basic(0x07070c),
    voidEdge: new THREE.LineBasicMaterial({ color: 0xb9a4ee }),
    plate: basic(0xb9a4ee, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    bolt: basic(0xfff6c8),
    boltGlow: basic(0xffe680, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    ring: basic(0xffb347, {
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
  const shared = new Set<THREE.Material>(Object.values(mats));
  const cube = (m: THREE.Material, s: number | V3, p: V3 = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(unit, m);
    if (typeof s === "number") mesh.scale.setScalar(s);
    else mesh.scale.set(...s);
    mesh.position.set(...p);
    return mesh;
  };

  // a fixed pool of lights, so adding one never recompiles every material
  const lights = Array.from({ length: 6 }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 60, 1.6);
    scene.add(l);
    return { l, busy: false, t: 0, dur: 0, peak: 0, flash: false };
  });
  const fireLight = new THREE.PointLight(0xff7a2a, 0, 50, 1.4);
  scene.add(fireLight);
  const takeLight = () => lights.find((x) => !x.busy) ?? null;
  const flash = (p: THREE.Vector3, color: number, peak: number, dur: number) => {
    const s = takeLight();
    if (!s) return;
    s.busy = true;
    s.flash = true;
    s.t = 0;
    s.dur = dur;
    s.peak = peak;
    s.l.color.setHex(color);
    s.l.position.copy(p);
  };

  /* ── player ── */

  const EYE = 1.65;
  const player = { x: 0, z: 24, feet: 0, vy: 0, grounded: true, yaw: 0, pitch: 0.28, vx: 0, vz: 0, bob: 0 };
  const keys = new Set<string>();
  let locked = false;
  let shake = 0;
  let quakeUntil = 0;
  let jumpQueued = false;
  let joy: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
  let look: { id: number; x: number; y: number } | null = null;

  /* ── whoever is casting ── */

  /**
   * Skills ask `caster()` where the caster stands, `eyePos()` and `viewDir()` where they look and
   * `handWorld()` where the spell leaves from. Normally that is you. In a shared game the host
   * also runs the other players' spells for real, and everyone replays everyone else's spells to
   * see them, so those run with another player as the caster. Timers, channels, projectiles and
   * other lingering effects remember the caster they started with.
   */
  interface Caster {
    id: number;
    local: boolean;
    x: number;
    z: number;
    feet: number;
    eye: THREE.Vector3;
    dir: THREE.Vector3;
    hand: THREE.Vector3;
    power: number;
  }
  const me: Caster = {
    id: 0,
    local: true,
    x: 0,
    z: 0,
    feet: 0,
    eye: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    hand: new THREE.Vector3(),
    power: 1,
  };
  let cur: Caster = me;
  const withCaster = <R>(c: Caster, fn: () => R): R => {
    const prev = cur;
    cur = c;
    try {
      return fn();
    } finally {
      cur = prev;
    }
  };
  const caster = () => (cur.local ? player : cur);
  const eyePos = () => (cur.local ? camera.position : cur.eye);

  /* ── state ── */

  const ready = Object.fromEntries(Object.keys(SKILL).map((id) => [id, 0])) as Record<SkillId, number>;
  const stats = { casts: 0, cleared: 0, felled: 0 };
  let char: CharId = "fire";
  const hint = { shatter: false };
  let fusion: { a: CharId; b: CharId; until: number } | null = null;
  let meter = 0;
  let meterAnnounced = false;
  const fusedReady = [0, 0, 0, 0, 0];
  /** evolved casts hit harder */
  const power = () => (cur.local ? (fusion ? 1.3 : 1) : cur.power);
  const tornadoes: {
    x: number;
    z: number;
    tx: number;
    tz: number;
    t: number;
    life: number;
    obj: THREE.Group;
    tick: number;
    by?: Caster;
    /** what an evolved whirl does as it goes: burn, drown, scour */
    fx?: (p: THREE.Vector3) => void;
  }[] = [];
  const wind = new THREE.Vector3();
  let windHold = 0;
  const timers: { at: number; fn: () => void }[] = [];
  let t = 0;
  const later = (delay: number, fn: () => void) => {
    const by = cur;
    timers.push({ at: t + delay, fn: () => withCaster(by, fn) });
  };
  const channels: { until: number; every: number; next: number; tick: () => void }[] = [];
  const channel = (dur: number, every: number, tick: () => void) => {
    const by = cur;
    channels.push({ until: t + dur, every, next: t, tick: () => withCaster(by, tick) });
  };
  let tagSeq = 1;

  interface Bolt {
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    target: THREE.Vector3;
    grav: number;
    obj: THREE.Object3D;
    light: (typeof lights)[number] | null;
    age: number;
    spin: number;
    spinAxis?: "y";
    /** passes through wood instead of stopping, calling `bore` as it goes */
    pierce?: boolean;
    bore?: (p: THREE.Vector3, dt: number) => void;
    maxAge?: number;
    trail: (p: THREE.Vector3) => void;
    by?: Caster;
    hit: (p: THREE.Vector3, h: Hit | null) => void;
  }
  type Hit = { slot: Slot; id: number };
  const bolts: Bolt[] = [];
  const chunks: Chunk[] = [];
  const transient: { obj: THREE.Object3D; t: number; dur: number; tick: (k: number, obj: THREE.Object3D) => void; end?: () => void; by?: Caster }[] = [];
  const hole = {
    x: 0,
    y: 0,
    z: 0,
    on: false,
    t: 0,
    R: 3.4,
    life: 2.5,
    ring: 1.5,
    orbit: false,
    obj: null as THREE.Group | null,
  };
  const waves: { o: THREE.Vector3; dir: THREE.Vector3; s: number; obj: THREE.Group; hit: Set<Slot>; by?: Caster }[] = [];

  // lingering effects remember who cast them
  for (const list of [bolts, transient, tornadoes, waves] as unknown as { push: (...items: { by?: Caster }[]) => number }[]) {
    const push = list.push.bind(list);
    list.push = (...items) => push(...items.map((i) => Object.assign(i, { by: i.by ?? cur })));
  }
  let holeBy: Caster = me;

  /* ── helpers ── */

  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const handWorld = (out: THREE.Vector3) => (cur.local ? camera.localToWorld(out.copy(arms.handOffset)) : out.copy(cur.hand));
  const viewDir = () => (cur.local ? camera.getWorldDirection(new THREE.Vector3()) : cur.dir.clone());
  const flatDir = () => {
    const d = viewDir();
    d.y = 0;
    return d.normalize();
  };

  const hitAt = (x: number, y: number, z: number): Hit | null => {
    for (const s of slots) {
      const tr = s.tree;
      if (x < tr.minX || x > tr.maxX || z < tr.minZ || z > tr.maxZ || y > tr.maxY) continue;
      const id = tr.at(x, y, z);
      if (id >= 0) return { slot: s, id };
    }
    return null;
  };

  const raycastAll = (o: THREE.Vector3, d: THREE.Vector3, max: number, out: THREE.Vector3): Hit | null => {
    let best: Hit | null = null;
    let bestD = Infinity;
    const p = new THREE.Vector3();
    for (const s of slots) {
      const id = s.tree.raycast(o, d, max, p);
      if (id < 0) continue;
      const dist = p.distanceToSquared(o);
      if (dist < bestD) {
        bestD = dist;
        best = { slot: s, id };
        out.copy(p);
      }
    }
    return best;
  };

  /** highest voxel near a column across every tree */
  const topAt = (x: number, z: number, rCells: number) => {
    let best: THREE.Vector3 | null = null;
    for (const s of slots) {
      const tr = s.tree;
      if (x < tr.minX - 2 || x > tr.maxX + 2 || z < tr.minZ - 2 || z > tr.maxZ + 2) continue;
      const id = tr.topNear(x, z, rCells);
      if (id < 0) continue;
      const y = tr.wy(id) + tr.vs / 2;
      if (!best || y > best.y) best = new THREE.Vector3(tr.wx(id), y, tr.wz(id));
    }
    return best;
  };

  interface Aim {
    point: THREE.Vector3;
    hit: Hit | null;
    dir: THREE.Vector3;
  }
  /** where a skill should land: the voxel under the crosshair, the nearest tree you're facing, else ahead */
  const aim = (): Aim => {
    const o = eyePos();
    const dir = viewDir();
    const out = new THREE.Vector3();
    const hit = raycastAll(o, dir, 90, out);
    if (hit) return { point: out, hit, dir };
    let pick: Slot | null = null;
    let pickY = 0;
    let bestAngle = Infinity;
    const h2 = dir.x * dir.x + dir.z * dir.z;
    if (h2 > 1e-4)
      for (const s of slots) {
        const tr = s.tree;
        const rx = o.x - tr.ox;
        const rz = o.z - tr.oz;
        const k = -(rx * dir.x + rz * dir.z) / h2;
        if (k <= 0) continue;
        const miss = Math.hypot(rx + dir.x * k, rz + dir.z * k);
        const y = o.y + dir.y * k;
        const reach = s.elder ? 10 : 3.8;
        if (miss > reach || y < -3 || y > tr.topCache + 4) continue;
        const angle = miss / k;
        if (angle < bestAngle) {
          bestAngle = angle;
          pick = s;
          pickY = Math.max(0.8, Math.min(tr.topCache - 1, y));
        }
      }
    if (pick) {
      const target = new THREE.Vector3(pick.tree.ox, pickY, pick.tree.oz);
      const along = target.clone().sub(o).normalize();
      const p2 = new THREE.Vector3();
      const h = raycastAll(o, along, 90, p2);
      if (h) return { point: p2, hit: h, dir };
      return { point: target, hit: null, dir };
    }
    if (dir.y < -0.01) {
      const k = -(o.y - groundAt(o.x, o.z) - 0.01) / dir.y;
      if (k < 60) return { point: out.copy(o).addScaledVector(dir, k), hit: null, dir };
    }
    return { point: out.copy(o).addScaledVector(dir, 50), hit: null, dir };
  };

  const distToPlayer = (p: THREE.Vector3) => Math.hypot(p.x - player.x, p.z - player.z);
  const addShake = (amount: number, p: THREE.Vector3) => {
    shake = Math.min(1.8, shake + amount / (1 + distToPlayer(p) * 0.06));
  };

  const burst = (p: THREE.Vector3, n: number, speed: number, c0: V3, c1: V3, size: number, life: number, grav = 6, additive = true) => {
    const sys = additive ? glowFx : smokeFx;
    for (let i = 0; i < n; i++) {
      tmp2.set(rnd(), rnd(), rnd()).normalize().multiplyScalar(speed * (0.3 + Math.random() * 0.8));
      sys.emit(p.x, p.y, p.z, tmp2.x, tmp2.y + speed * 0.2, tmp2.z, {
        life,
        size,
        grow: 0.4,
        c0,
        c1,
        grav,
        drag: 0.9,
        alpha: additive ? 1 : 0.6,
      });
    }
  };

  const puff = (p: THREE.Vector3, n: number, spread: number, size = 0.9, c0: V3 = SMOKE0, c1: V3 = SMOKE1) => {
    for (let i = 0; i < n; i++)
      smokeFx.emit(p.x + rnd(spread), p.y + rnd(spread * 0.5), p.z + rnd(spread), rnd(1.2), 0.6 + Math.random() * 1.6, rnd(1.2), {
        life: 3,
        size,
        grow: 2.6,
        c0,
        c1,
        alpha: 0.5,
        grav: -0.7,
        drag: 0.9,
      });
  };

  const ring = (p: THREE.Vector3, color: number, max: number, dur: number) => {
    const m = mats.ring.clone();
    m.color.setHex(color);
    const mesh = new THREE.Mesh(ringGeo, m);
    mesh.position.set(p.x, Math.max(groundAt(p.x, p.z), p.y - 0.5) + 0.08, p.z);
    scene.add(mesh);
    transient.push({
      obj: mesh,
      t: 0,
      dur,
      tick: (k, o) => {
        o.scale.setScalar(0.5 + max * (1 - Math.pow(1 - k, 3)));
        m.opacity = 1 - k;
      },
    });
  };

  /** turn removed voxels into flying debris, as many as the pool allows */
  const fling = (tree: VoxelTree, ids: number[], from: THREE.Vector3, force: number, reach: number, bias?: THREE.Vector3) => {
    if (!ids.length) return;
    const budget = Math.min(debris.free, 2600);
    const keep = Math.min(1, budget / ids.length);
    let acc = 0;
    const size = tree.vs * 0.92;
    for (const id of ids) {
      acc += keep;
      if (acc < 1) continue;
      acc -= 1;
      const x = tree.wx(id);
      const y = tree.wy(id);
      const z = tree.wz(id);
      tmp.set(x - from.x, y - from.y, z - from.z);
      const d = tmp.length() || 0.01;
      tmp.divideScalar(d);
      const k = Math.max(0.15, 1 - d / (reach * 1.7));
      const sp = force * k * (0.5 + Math.random() * 0.8);
      const leafy = tree.orig[id] !== BARK;
      const o = id * 3;
      debris.spawn(
        x,
        y,
        z,
        tmp.x * sp + rnd(1) + (bias ? bias.x * (0.6 + Math.random() * 0.6) : 0),
        tmp.y * sp + force * 0.25 * Math.random() + (bias ? bias.y * (0.6 + Math.random() * 0.6) : 0),
        tmp.z * sp + rnd(1) + (bias ? bias.z * (0.6 + Math.random() * 0.6) : 0),
        tree.color[o],
        tree.color[o + 1],
        tree.color[o + 2],
        leafy
          ? { life: 7, size, grav: 9, drag: 0.9, float: 0.9, glow: tree.glow[id] }
          : { life: 9, size, grav: 18, drag: 0.12, float: 0.05, glow: tree.glow[id] },
      );
    }
  };

  /* every tree near a point */
  const near = (p: THREE.Vector3, r: number) => slots.filter((s) => s.tree.touches(p, r));

  const blastAt = (p: THREE.Vector3, r0: number, force: number, bias?: THREE.Vector3) => {
    const r = r0 * power();
    hurt(p, Math.max(1.2, r * 1.3), 5 + force * 1.5);
    let n = 0;
    for (const s of near(p, r * 1.6)) {
      const ids = s.tree.blast(p, r);
      fling(s.tree, ids, p, force, r, bias);
      n += ids.length;
    }
    return n;
  };
  const igniteAt = (p: THREE.Vector3, r0: number, chance: number) => {
    const r = r0 * power();
    hurt(p, r, 1.2);
    for (const s of near(p, r)) s.tree.igniteSphere(p, r, chance);
  };
  const freezeAt = (p: THREE.Vector3, r0: number) => {
    const r = r0 * power();
    hurt(p, r, 2);
    let n = 0;
    for (const s of near(p, r)) n += s.tree.freezeSphere(p, r);
    return n;
  };
  const extinguishAt = (p: THREE.Vector3, r: number) => {
    for (const s of near(p, r)) s.tree.extinguish(p, r);
  };
  const shakeNear = (p: THREE.Vector3, r: number, amount: number) => {
    for (const s of near(p, r)) s.tree.shake(p.x - player.x, p.z - player.z, amount);
  };
  /** remove a tube of voxels between two points */
  const carve = (a: THREE.Vector3, b: THREE.Vector3, r: number, force: number, bias?: THREE.Vector3) => {
    const len = a.distanceTo(b);
    const steps = Math.max(1, Math.ceil(len / (r * 0.8)));
    let n = 0;
    for (let i = 0; i <= steps; i++) n += blastAt(tmp2.lerpVectors(a, b, i / steps).clone(), r, force, bias);
    return n;
  };

  const crumble = (tree: VoxelTree, ids: number[]) => {
    const size = tree.vs * 0.92;
    for (const id of ids) {
      const o = id * 3;
      const bark = tree.orig[id] === BARK;
      debris.spawn(tree.wx(id), tree.wy(id), tree.wz(id), rnd(1.2), Math.random(), rnd(1.2), tree.color[o], tree.color[o + 1], tree.color[o + 2], {
        life: 7,
        size,
        grav: bark ? 18 : 9,
        drag: bark ? 0.12 : 0.9,
        float: bark ? 0.05 : 0.9,
        glow: tree.glow[id],
      });
      tree.removeCell(id);
    }
  };

  /** a piece of tree no longer attached to the ground falls as one body */
  const fell = (tree: VoxelTree, ids: number[]) => {
    let minY = Infinity;
    for (const id of ids) minY = Math.min(minY, tree.cy[id]);
    const pivot = new THREE.Vector3();
    const centre = new THREE.Vector3();
    let base = 0;
    const pos = new Float32Array(ids.length * 3);
    const col = new Float32Array(ids.length * 3);
    const glo = new Float32Array(ids.length);
    ids.forEach((id, i) => {
      const x = tree.wx(id);
      const y = tree.wy(id);
      const z = tree.wz(id);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      col[i * 3] = tree.color[id * 3];
      col[i * 3 + 1] = tree.color[id * 3 + 1];
      col[i * 3 + 2] = tree.color[id * 3 + 2];
      glo[i] = tree.glow[id];
      centre.x += x;
      centre.y += y;
      centre.z += z;
      if (tree.cy[id] <= minY + 1) {
        pivot.x += x;
        pivot.z += z;
        base++;
      }
    });
    centre.divideScalar(ids.length);
    pivot.set(pivot.x / base, minY * tree.vs, pivot.z / base);
    const away = centre.clone().sub(pivot);
    if (Math.hypot(away.x, away.z) < 0.4) away.set(pivot.x - player.x, 0, pivot.z - player.z);
    for (const id of ids) tree.removeCell(id);
    let chunk: Chunk | null = null;
    const vs = tree.vs;
    const supported = () => {
      const p = chunk!.group.position;
      if (p.y <= groundAt(p.x, p.z) + 0.15) return true;
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) if (tree.at(p.x + dx * vs, p.y - vs * 0.6, p.z + dz * vs) >= 0) return true;
      return false;
    };
    chunk = new Chunk(scene, vs, pivot, away, pos, col, glo, supported);
    chunks.push(chunk);
    if (ids.length > tree.total * 0.15) sfx.timber();
  };

  const landChunk = (c: Chunk) => {
    const n = c.size;
    const keep = Math.min(1, debris.free / n);
    let acc = 0;
    const where = new THREE.Vector3();
    let cnt = 0;
    const size = c.vs * 0.92;
    c.forEachWorld((x, y, z, vx, vy, vz, i) => {
      where.x += x;
      where.z += z;
      cnt++;
      acc += keep;
      if (acc < 1) return;
      acc -= 1;
      debris.spawn(
        x,
        y,
        z,
        vx * 0.45 + rnd(1.4),
        Math.max(0, -vy * 0.15) + Math.random() * 2.5,
        vz * 0.45 + rnd(1.4),
        c.colors[i * 3],
        c.colors[i * 3 + 1],
        c.colors[i * 3 + 2],
        { life: 9, size, grav: 18, drag: 0.25, float: 0.3, glow: c.glows[i] },
      );
    });
    where.divideScalar(Math.max(1, cnt));
    where.y = 0.3;
    const big = Math.min(2, 0.5 + n / 3000);
    sfx.boom(big);
    addShake(0.5 * big, where);
    puff(where, 18 + Math.min(60, Math.floor(n / 150)), 2.5 + big * 2, 1.2);
    world.startle(where.x, where.z, big * 0.6);
    c.dispose();
  };

  /* ── building blocks for skills ── */

  const launch = (o: Omit<Bolt, "age" | "light" | "grav"> & { grav?: number; lightColor?: number; lightI?: number }) => {
    const s = o.lightColor !== undefined ? takeLight() : null;
    if (s) {
      s.busy = true;
      s.flash = false;
      s.l.color.setHex(o.lightColor!);
      s.l.intensity = o.lightI ?? 40;
    }
    scene.add(o.obj);
    bolts.push({ grav: 0, ...o, age: 0, light: s });
  };

  const explode = (
    p: THREE.Vector3,
    o: { r: number; force: number; ignite?: number; chance?: number; shake: number; boom: number; light: number; color: number; scorch?: number },
  ) => {
    const n = blastAt(p, o.r, o.force);
    if (o.ignite) igniteAt(p, o.ignite, o.chance ?? 0.6);
    flash(p, o.color, o.light, 0.35 + o.boom * 0.2);
    addShake(o.shake, p);
    sfx.boom(o.boom);
    if (o.scorch && p.y - groundAt(p.x, p.z) < o.r + 1.5) world.scorch(p.x, p.z, o.scorch);
    world.startle(p.x, p.z, o.boom > 1 ? 1 : 0);
    shakeNear(p, o.r + 2, 0.004 * o.force);
    return n;
  };

  /** a column of voxels, stacked up a direction, tapering: rock or ice spikes */
  const spike = (base: THREE.Vector3, dir: THREE.Vector3, len: number, width: number, colors: THREE.Material[], hold: number, onBreak: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    const segs = Math.max(4, Math.round(len / (width * 0.9)));
    for (let i = 0; i < segs; i++) {
      const k = 1 - i / segs;
      const w = width * (0.35 + 0.65 * k);
      g.add(cube(colors[i % colors.length], [w, len / segs + 0.02, w], [0, (i + 0.5) * (len / segs), 0]));
    }
    g.position.copy(base);
    g.quaternion.setFromUnitVectors(up, dir);
    g.scale.set(1, 0.01, 1);
    scene.add(g);
    transient.push({
      obj: g,
      t: 0,
      dur: hold,
      tick: (k, o) => {
        const grow = Math.min(1, (k * hold) / 0.14);
        o.scale.set(1, Math.max(0.01, grow), 1);
      },
      end: () => onBreak(g),
    });
    return g;
  };

  /** break a voxel spike into falling pieces */
  const breakSpike = (g: THREE.Group, palette: number[], glow = 0) => {
    g.updateMatrixWorld();
    const p = new THREE.Vector3();
    for (const child of g.children) {
      child.getWorldPosition(p);
      const s = (child as THREE.Mesh).scale.x;
      const n = Math.max(2, Math.round(s * 3));
      for (let i = 0; i < n; i++) {
        const c = lin(palette[(Math.random() * palette.length) | 0]);
        debris.spawn(p.x + rnd(s * 0.4), p.y + rnd(0.3), p.z + rnd(s * 0.4), rnd(1.5), Math.random() * 2, rnd(1.5), c[0], c[1], c[2], {
          life: 5,
          size: Math.min(0.5, s * 0.45),
          glow,
        });
      }
    }
  };

  /** rock or ice falling from the sky onto a point */
  const drop = (target: THREE.Vector3, size: number, material: THREE.Material, speed: number, onHit: (p: THREE.Vector3) => void) => {
    const start = target.clone().add(tmp.set(rnd(2), 22 + Math.random() * 6, rnd(2)));
    const g = new THREE.Group();
    g.add(cube(material, size));
    g.add(cube(material, size * 0.6, [size * 0.4, size * 0.3, 0]));
    g.position.copy(start);
    launch({
      pos: start,
      vel: target.clone().sub(start).normalize().multiplyScalar(speed),
      target,
      obj: g,
      spin: 2,
      trail: (p) => {
        if (Math.random() < 0.5)
          smokeFx.emit(p.x, p.y, p.z, rnd(0.3), 0.5, rnd(0.3), { life: 1, size: size * 0.6, grow: 1.6, c0: [0.8, 0.8, 0.8], alpha: 0.3, drag: 1 });
      },
      hit: (p) => onHit(p),
    });
  };

  /** the strike of a lightning bolt on the highest voxel near a point */
  const strike = (x: number, z: number, big = false) => {
    const top = topAt(x, z, 3);
    const hitP = top ?? new THREE.Vector3(x, groundAt(x, z), z);
    hurt(new THREE.Vector3(x, groundAt(x, z) + 1, z), big ? 3.5 : 2.2, big ? 40 : 26);
    const g = new THREE.Group();
    const from = new THREE.Vector3(hitP.x + rnd(6), hitP.y + 55, hitP.z + rnd(6));
    const segs = 16;
    let prev = from.clone();
    const addSeg = (a: THREE.Vector3, b: THREE.Vector3, w: number) => {
      const len = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const core = cube(mats.bolt, [w, w, len]);
      core.position.copy(mid);
      core.lookAt(b);
      const halo = cube(mats.boltGlow, [w * 5, w * 5, len]);
      halo.position.copy(mid);
      halo.lookAt(b);
      g.add(core, halo);
    };
    for (let i = 1; i <= segs; i++) {
      const k = i / segs;
      const jit = (1 - k) * 1.8;
      const p = from.clone().lerp(hitP, k);
      if (i < segs) p.add(tmp.set(rnd(jit), 0, rnd(jit)));
      addSeg(prev, p, big ? 0.32 : 0.12);
      if (i > 3 && i < segs - 2 && Math.random() < 0.35) addSeg(p, p.clone().add(tmp.set(rnd(3), -2 - Math.random() * 3, rnd(3))), 0.06);
      prev = p;
    }
    scene.add(g);
    transient.push({
      obj: g,
      t: 0,
      dur: 0.4,
      tick: (k, o) => {
        o.visible = k < 0.2 || (k > 0.3 && k < 0.45) || (k > 0.6 && k < 0.7);
      },
    });
    if (top) {
      const depth = big ? hitP.y : 4.5;
      carve(hitP, hitP.clone().setY(Math.max(0.2, hitP.y - depth)), big ? 1.05 : 0.6, big ? 7 : 5);
      blastAt(hitP, big ? 1.8 : 1.25, 6);
      for (let d = 0; d < depth; d += 1.2) igniteAt(hitP.clone().setY(hitP.y - d), 1.5, big ? 0.7 : 0.6);
      if (big) world.scorch(hitP.x, hitP.z, 3);
    } else world.scorch(hitP.x, hitP.z, big ? 3 : 1.5);
    flash(hitP, 0xfff2c0, big ? 4000 : 1800, big ? 0.5 : 0.35);
    burst(hitP, 90, 9, [1, 1, 0.85], [1, 0.7, 0.2], 0.18, 0.5, 10);
    addShake(big ? 1 : 0.4, hitP);
    cb.onFlash("#fff6d6", big ? 0.8 : 0.5);
    sfx.thunder();
    if (big) sfx.boom(1.2);
    world.startle(hitP.x, hitP.z, 0.6);
    shakeNear(hitP, 3, 0.02);
  };

  /** a short-lived jagged arc of light between two points */
  const arc = (a: THREE.Vector3, b: THREE.Vector3, w: number, dur = 0.3) => {
    const g = new THREE.Group();
    const segs = Math.max(4, Math.round(a.distanceTo(b) / 1.2));
    let prev = a.clone();
    for (let i = 1; i <= segs; i++) {
      const p = a.clone().lerp(b, i / segs);
      if (i < segs) p.add(tmp.set(rnd(0.5), rnd(0.5), rnd(0.5)));
      const len = prev.distanceTo(p);
      const mid = prev.clone().add(p).multiplyScalar(0.5);
      const core = cube(mats.bolt, [w, w, len]);
      core.position.copy(mid);
      core.lookAt(p);
      const halo = cube(mats.boltGlow, [w * 4, w * 4, len]);
      halo.position.copy(mid);
      halo.lookAt(p);
      g.add(core, halo);
      prev = p;
    }
    scene.add(g);
    transient.push({ obj: g, t: 0, dur, tick: (k, o) => (o.visible = k < 0.35 || (k > 0.5 && k < 0.75)) });
  };

  /** a point in a tree's crown to aim at, or its trunk if the crown is gone */
  const treePoint = (s: Slot) => {
    const top = s.tree.topNear(s.tree.ox, s.tree.oz, 5);
    if (top < 0) return new THREE.Vector3(s.tree.ox, 1, s.tree.oz);
    return new THREE.Vector3(s.tree.wx(top), Math.max(1, s.tree.wy(top) - (s.elder ? 6 : 2)), s.tree.wz(top));
  };

  /** a stream from the hand to wherever you're looking, for a short while */
  const stream = (dur: number, range: number, c0: V3, c1: V3, size: number, additive: boolean, onPoint: (p: THREE.Vector3, dir: THREE.Vector3, tick: number) => void) => {
    let tick = 0;
    channel(dur, 0.06, () => {
      const a = aim();
      const h = handWorld(new THREE.Vector3());
      const to = a.point.clone();
      const dist = h.distanceTo(to);
      const dir = to.clone().sub(h).normalize();
      const reach = Math.min(dist, range);
      const sys = additive ? glowFx : smokeFx;
      for (let i = 0; i < 14; i++) {
        const sp = 24 + Math.random() * 6;
        sys.emit(h.x + rnd(0.05), h.y + rnd(0.05), h.z + rnd(0.05), dir.x * sp + rnd(1.5), dir.y * sp + rnd(1.5), dir.z * sp + rnd(1.5), {
          life: reach / sp,
          size,
          grow: 3,
          c0,
          c1,
          drag: 0.2,
          alpha: additive ? 1 : 0.8,
        });
      }
      if (dist <= range) onPoint(to, dir, tick);
      tick++;
    });
  };

  /* ── the skills ── */

  const SKILLS: Record<SkillId, (a: Aim) => void> = {
    /* fire */
    fireball(a) {
      const start = handWorld(new THREE.Vector3());
      const g = new THREE.Group();
      g.add(cube(mats.fireCore, 0.26));
      for (let i = 0; i < 6; i++) g.add(cube(mats.fire, 0.15, [rnd(0.18), rnd(0.18), rnd(0.18)]));
      g.position.copy(start);
      launch({
        pos: start,
        vel: a.point.clone().sub(start).normalize().multiplyScalar(28),
        target: a.point,
        obj: g,
        spin: 9,
        lightColor: 0xff7a2a,
        lightI: 60,
        trail: (p) => {
          for (let i = 0; i < 3; i++)
            glowFx.emit(p.x + rnd(0.1), p.y + rnd(0.1), p.z + rnd(0.1), rnd(0.4), rnd(0.4) + 0.3, rnd(0.4), {
              life: 0.45,
              size: 0.36,
              grow: 0.2,
              c0: FIRE0,
              c1: FIRE1,
              drag: 2,
            });
        },
        hit: (p) => {
          explode(p, { r: 1, force: 7, ignite: 2.2, chance: 0.9, shake: 0.12, boom: 0.45, light: 220, color: 0xff7a2a, scorch: 1.4 });
          burst(p, 45, 6, FIRE0, FIRE1, 0.22, 0.6);
          puff(p, 6, 0.4, 0.6);
        },
      });
      sfx.whoosh();
    },
    meteor(a) {
      const f = flatDir();
      const right = new THREE.Vector3(-f.z, 0, f.x);
      const start = a.point.clone().addScaledVector(f, 12).addScaledVector(right, 16);
      start.y += 55;
      const g = new THREE.Group();
      g.add(cube(mats.rock, [1.3, 1.1, 1.2]));
      g.add(cube(mats.rock, [0.8, 0.8, 0.9], [0.55, 0.35, 0.1]));
      g.add(cube(mats.rock, [0.7, 0.6, 0.7], [-0.5, -0.3, 0.3]));
      g.add(cube(mats.lava, [0.35, 0.35, 1.25], [0.2, -0.3, 0]));
      g.add(cube(mats.lava, [1.32, 0.25, 0.3], [0, 0.2, 0.5]));
      g.add(cube(mats.fireCore, [0.5, 0.5, 0.5], [-0.2, -0.45, -0.45]));
      g.scale.setScalar(1.7);
      g.position.copy(start);
      launch({
        pos: start,
        vel: a.point.clone().sub(start).normalize().multiplyScalar(40),
        target: a.point,
        obj: g,
        spin: 3,
        lightColor: 0xff8a3d,
        lightI: 500,
        trail: (p) => {
          for (let i = 0; i < 8; i++)
            glowFx.emit(p.x + rnd(0.8), p.y + rnd(0.8), p.z + rnd(0.8), rnd(1), rnd(1) + 2, rnd(1), {
              life: 0.7,
              size: 1.1,
              grow: 1.8,
              c0: FIRE0,
              c1: FIRE1,
              drag: 1.4,
            });
          for (let i = 0; i < 2; i++)
            smokeFx.emit(p.x + rnd(0.6), p.y + rnd(0.6), p.z + rnd(0.6), rnd(0.5), 1, rnd(0.5), {
              life: 3.5,
              size: 1.4,
              grow: 2.5,
              c0: [0.1, 0.09, 0.09],
              c1: SMOKE1,
              alpha: 0.6,
              grav: -0.4,
              drag: 1,
            });
        },
        hit: (p) => {
          explode(p, { r: 3.6, force: 18, ignite: 5.2, chance: 0.55, shake: 1.2, boom: 1.7, light: 2800, color: 0xff8a3d, scorch: 7 });
          burst(p, 170, 14, FIRE0, FIRE1, 0.45, 1.1, 8);
          puff(p, 40, 2.6, 1.5);
          ring(p, 0xffb347, 16, 0.7);
          debris.impulse(p.x, p.y, p.z, 9, 14);
          cb.onFlash("#ffb347", 0.25);
          world.startle(p.x, p.z, 1.2);
        },
      });
      sfx.whoosh();
      later(0.3, () => sfx.whoosh());
    },
    flamethrower() {
      sfx.whoosh();
      stream(1.6, 24, FIRE0, FIRE1, 0.35, true, (p, dir, tick) => {
        igniteAt(p, 1.3, 0.55);
        if (tick % 3 === 0) blastAt(p, 0.38, 4, dir.clone().multiplyScalar(3));
        if (tick % 2 === 0) burst(p, 6, 3, FIRE0, FIRE1, 0.25, 0.5, -2);
      });
    },
    eruption(a) {
      const x = a.point.x;
      const z = a.point.z;
      const g0 = groundAt(x, z);
      const lift = new THREE.Vector3(0, 13, 0);
      for (let k = 0; k < 10; k++)
        later(k * 0.05, () => {
          const p = new THREE.Vector3(x, g0 + 0.4 + k * 1.1, z);
          blastAt(p, 1.55, 12, lift);
          igniteAt(p, 2.5, 0.6);
          for (let i = 0; i < 10; i++)
            glowFx.emit(x + rnd(0.8), p.y, z + rnd(0.8), rnd(2), 10 + Math.random() * 8, rnd(2), {
              life: 1,
              size: 0.5,
              grow: 1.5,
              c0: [1, 0.55, 0.1],
              c1: [0.7, 0.05, 0],
              grav: 10,
              drag: 0.4,
            });
        });
      for (let i = 0; i < 26; i++) {
        const c = Math.random() < 0.5 ? lin(0xff6a1f) : lin(0xffb347);
        debris.spawn(x + rnd(0.6), g0 + 0.5, z + rnd(0.6), rnd(6), 12 + Math.random() * 10, rnd(6), c[0], c[1], c[2], {
          life: 5,
          size: 0.35,
          glow: 1.2,
        });
      }
      const p = new THREE.Vector3(x, g0, z);
      world.scorch(x, z, 4.5);
      ring(p, 0xff6a1f, 9, 0.6);
      flash(p.clone().setY(g0 + 2), 0xff6a1f, 1500, 0.6);
      addShake(0.8, p);
      sfx.boom(1.2);
      puff(p, 20, 1.6, 1.2);
      world.startle(x, z, 0.8);
    },
    inferno(a) {
      const p = a.point.clone();
      igniteAt(p, 6, 0.85);
      igniteAt(p.clone().add(tmp.set(0, 4, 0)), 5, 0.8);
      later(0.35, () => igniteAt(p, 7, 0.6));
      blastAt(p, 1.3, 6);
      let k = 0;
      channel(1.4, 0.05, () => {
        k++;
        for (let i = 0; i < 26; i++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 1 + Math.random() * 4;
          glowFx.emit(p.x + Math.cos(ang) * r, p.y - 2 + Math.random() * 3, p.z + Math.sin(ang) * r, rnd(0.5), 5 + Math.random() * 5, rnd(0.5), {
            life: 1,
            size: 0.9,
            grow: 1.4,
            c0: FIRE0,
            c1: FIRE1,
            grav: -2,
            drag: 0.8,
          });
        }
        if (k % 6 === 0) puff(p.clone().add(tmp.set(0, 4, 0)), 4, 2, 1.3);
      });
      flash(p, 0xff6a1f, 1800, 1.2);
      sfx.boom(0.8);
      sfx.whoosh();
      cb.onFlash("#ff6a1f", 0.15);
    },

    /* earth */
    rockfall(a) {
      for (let i = 0; i < 14; i++)
        later(i * 0.08, () => {
          const target = a.point.clone().add(tmp.set(rnd(4), rnd(1.5), rnd(4)));
          const size = 0.6 + Math.random() * 0.6;
          drop(target, size, Math.random() < 0.5 ? mats.stone : mats.stoneDark, 30, (p) => {
            blastAt(p, 0.95 * (size + 0.3), 9);
            breakRock(p, size);
            if (i % 3 === 0) sfx.boom(0.35);
            else sfx.crunch();
            addShake(0.12, p);
          });
        });
    },
    boulder(a) {
      const start = handWorld(new THREE.Vector3());
      const g = new THREE.Group();
      g.add(cube(mats.stone, [1.2, 1.1, 1.2]));
      g.add(cube(mats.stoneDark, [0.8, 0.8, 0.9], [0.45, 0.3, 0.1]));
      g.add(cube(mats.stone, [0.7, 0.7, 0.7], [-0.4, -0.25, 0.3]));
      g.position.copy(start);
      const grav = 14;
      const T = Math.max(0.35, start.distanceTo(a.point) / 24);
      const vel = a.point.clone().sub(start).divideScalar(T);
      vel.y += 0.5 * grav * T;
      launch({
        pos: start,
        vel,
        target: a.point,
        grav,
        obj: g,
        spin: 5,
        trail: (p) => {
          if (Math.random() < 0.4) smokeFx.emit(p.x, p.y, p.z, 0, 0.3, 0, { life: 0.8, size: 0.4, grow: 2, c0: [0.6, 0.55, 0.5], alpha: 0.3 });
        },
        hit: (p) => {
          explode(p, { r: 2.1, force: 15, shake: 0.5, boom: 0.9, light: 0, color: 0xffffff });
          breakRock(p, 1.6);
          puff(p, 12, 1.2, 1);
        },
      });
    },
    spikes(a) {
      const centre = new THREE.Vector3(a.point.x, groundAt(a.point.x, a.point.z), a.point.z);
      const offs: [number, number][] = [
        [0, 0],
        [1.7, 0.4],
        [-1.6, 0.8],
        [0.5, -1.7],
        [-0.6, 1.8],
      ];
      offs.forEach(([ox, oz], i) =>
        later(i * 0.07, () => {
          const base = centre.clone().add(tmp.set(ox, -0.4, oz));
          const dir = new THREE.Vector3(-ox * 0.15 + rnd(0.1), 1, -oz * 0.15 + rnd(0.1)).normalize();
          const len = 6 + Math.random() * 2.5;
          const tip = base.clone().addScaledVector(dir, len);
          carve(base, tip, 0.75, 7, new THREE.Vector3(0, 6, 0));
          spike(base, dir, len, 1.3, [mats.stone, mats.stoneDark], 3.5, (g) => breakSpike(g, STONE));
          puff(base.clone().setY(base.y + 0.5), 5, 0.8, 0.9, [0.45, 0.38, 0.3], [0.6, 0.55, 0.5]);
          sfx.crunch();
        }),
      );
      addShake(0.5, centre);
      sfx.boom(0.7);
      world.startle(centre.x, centre.z, 0.5);
    },
    fissure(a) {
      const dir = new THREE.Vector3(a.point.x - caster().x, 0, a.point.z - caster().z);
      const dist = Math.min(45, dir.length() + 6);
      dir.normalize();
      const start = new THREE.Vector3(caster().x, 0, caster().z).addScaledVector(dir, 1.5);
      const steps = Math.ceil(dist / 0.7);
      const push = dir.clone().multiplyScalar(3).setY(3);
      for (let i = 0; i < steps; i++)
        later(i * 0.022, () => {
          const p = start.clone().addScaledVector(dir, i * 0.7);
          const g = groundAt(p.x, p.z);
          world.scorch(p.x, p.z, 0.9);
          if (i % 2 === 0 && i * 0.7 > 3) puff(p.clone().setY(g + 0.3), 2, 0.4, 0.6, [0.45, 0.38, 0.3], [0.6, 0.55, 0.5]);
          // a slab cut through any trunk in the way
          blastAt(p.clone().setY(g + 0.7), 0.8, 5, push);
          blastAt(p.clone().setY(g + 1.5), 0.8, 5, push);
          if (i % 4 === 0) addShake(0.08, p);
        });
      sfx.rumble(1.2);
      sfx.crunch();
    },
    quake() {
      quakeUntil = t + 2.4;
      sfx.rumble(2.4);
      let tick = 0;
      channel(2.4, 0.2, () => {
        tick++;
        for (const s of slots) {
          const tr = s.tree;
          if (Math.hypot(tr.ox - caster().x, tr.oz - caster().z) > 48) continue;
          // cracks in the roots and a shower of leaves: it wears trees down, it does not flatten them
          const cracks = s.elder ? 5 : tick % 2;
          for (let c = 0; c < cracks; c++) {
            const id = tr.randomBarkBelow(s.elder ? 3.5 : 1.5);
            if (id < 0) continue;
            const p = new THREE.Vector3(tr.wx(id), tr.wy(id), tr.wz(id));
            fling(tr, tr.blast(p, s.elder ? 0.65 : 0.35), p, 4, 0.6);
          }
          const leaves = tr.strip(0, 0, s.elder ? 200 : 40, 0.012);
          for (const id of leaves) {
            const o = id * 3;
            debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), rnd(0.8), -0.5, rnd(0.8), tr.color[o], tr.color[o + 1], tr.color[o + 2], {
              life: 8,
              size: tr.vs * 0.8,
              grav: 4,
              drag: 1.4,
              float: 1,
              glow: tr.glow[id],
            });
          }
          tr.shake(rnd(), rnd(), 0.05);
        }
        for (let i = 0; i < 8; i++) {
          const ang = Math.random() * Math.PI * 2;
          const r = 3 + Math.random() * 25;
          const x = caster().x + Math.cos(ang) * r;
          const z = caster().z + Math.sin(ang) * r;
          smokeFx.emit(x, groundAt(x, z) + 0.2, z, rnd(0.6), 0.8, rnd(0.6), {
            life: 1.6,
            size: 0.35,
            grow: 2,
            c0: [0.45, 0.38, 0.3],
            c1: [0.6, 0.55, 0.5],
            alpha: 0.35,
            grav: -0.3,
            drag: 1,
          });
        }
        debris.impulse(caster().x, 0, caster().z, 40, 3);
        if (tick % 3 === 0) world.startle(caster().x, caster().z, 0.4);
      });
    },

    /* gravity */
    repulse(a) {
      const p = a.point;
      const push = a.dir.clone().multiplyScalar(16);
      blastAt(p, 1.9, 20, push);
      for (const s of near(p, 6)) {
        const ids = s.tree.strip(a.dir.x, a.dir.z, 700, 0.3);
        fling(s.tree, ids, p, 4, 6, a.dir.clone().multiplyScalar(12).setY(3));
        s.tree.shake(a.dir.x, a.dir.z, 0.12);
      }
      debris.impulse(caster().x + a.dir.x * 12, 1, caster().z + a.dir.z * 12, 16, 16, a.dir);
      const h = handWorld(new THREE.Vector3());
      for (let i = 0; i < 60; i++)
        glowFx.emit(h.x, h.y, h.z, a.dir.x * 30 + rnd(4), a.dir.y * 30 + rnd(4), a.dir.z * 30 + rnd(4), {
          life: 0.5,
          size: 0.14,
          c0: LILAC,
          c1: [0.1, 0.05, 0.25],
          drag: 0.5,
        });
      ring(p, 0xb9a4ee, 6, 0.5);
      flash(p, 0xb9a4ee, 500, 0.3);
      addShake(0.3, p);
      sfx.voidPop();
      sfx.whoosh();
    },
    crush(a) {
      const x = a.point.x;
      const z = a.point.z;
      const top = topAt(x, z, 4);
      const y0 = (top ? top.y : a.point.y) + 2;
      const g0 = groundAt(x, z);
      const plate = cube(mats.plate, [5, 0.4, 5], [x, y0, z]);
      scene.add(plate);
      const down = new THREE.Vector3(0, -16, 0);
      const dur = 0.75;
      transient.push({
        obj: plate,
        t: 0,
        dur,
        tick: (k, o) => {
          o.position.y = y0 + (g0 + 0.2 - y0) * k * k;
        },
        end: () => {
          const p = new THREE.Vector3(x, g0, z);
          ring(p, 0xb9a4ee, 10, 0.6);
          addShake(0.9, p);
          sfx.boom(1.1);
          puff(p, 20, 2.5, 1.1);
          debris.impulse(x, g0, z, 8, 9);
          world.startle(x, z, 0.8);
        },
      });
      const steps = Math.ceil((y0 - g0) / 0.9);
      for (let i = 0; i <= steps; i++)
        later(dur * Math.pow(i / steps, 0.5), () => {
          const p = new THREE.Vector3(x, y0 - i * 0.9, z);
          blastAt(p, 2.2, 8, down);
        });
      sfx.voidOpen();
    },
    lift(a) {
      const p = a.point.clone();
      const tag = (tagSeq = (tagSeq % 60000) + 1);
      for (const s of near(p, 2.5)) {
        const ids: number[] = [];
        s.tree.sphere(p, 2.5, (id, d) => {
          if (d < 2.5 * (0.8 + Math.random() * 0.3)) ids.push(id);
        });
        const size = s.tree.vs * 0.92;
        for (const id of ids) {
          const o = id * 3;
          debris.spawn(s.tree.wx(id), s.tree.wy(id), s.tree.wz(id), rnd(0.6), 1.5 + Math.random(), rnd(0.6), s.tree.color[o], s.tree.color[o + 1], s.tree.color[o + 2], {
            life: 9,
            size,
            grav: -1.6,
            drag: 1.8,
            glow: 0.25,
            tag,
          });
          s.tree.removeCell(id);
        }
      }
      burst(p, 50, 3, LILAC, [0.1, 0.05, 0.25], 0.14, 1.2, -1);
      sfx.voidOpen();
      later(1.5, () => {
        debris.slam(tag, -16, 42);
        sfx.whoosh();
        later(0.45, () => {
          const g = new THREE.Vector3(p.x, groundAt(p.x, p.z), p.z);
          sfx.boom(0.9);
          addShake(0.6, g);
          puff(g, 14, 2, 1);
          world.startle(p.x, p.z, 0.6);
        });
      });
    },
    blackhole(a) {
      orb(a.point, 15, () => openHole(a.point, false));
    },
    singularity(a) {
      orb(a.point, 11, () => openHole(a.point, true));
    },

    /* water */
    torrent() {
      sfx.splash();
      stream(1.5, 26, WATER, [0.8, 0.9, 1], 0.28, false, (p, dir, tick) => {
        extinguishAt(p, 1.8);
        blastAt(p, 0.45, 7, dir.clone().multiplyScalar(6));
        if (tick % 2 === 0) burst(p, 8, 4, [0.9, 0.95, 1], WATER, 0.16, 0.6, 9, false);
      });
    },
    tidal() {
      const dir = flatDir();
      const g = new THREE.Group();
      for (let i = -13; i <= 13; i++) {
        const h = 2.2 + Math.random() * 0.8;
        g.add(cube(mats.water, [1.02, h, 1.8], [i, h / 2, 0]));
        g.add(cube(mats.foam, [1.04, 0.35, 0.8], [i, h + 0.1, -0.3]));
      }
      for (const c of g.children) c.userData.y = c.position.y;
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
      const o = new THREE.Vector3(caster().x, 0, caster().z).addScaledVector(dir, 2);
      g.position.copy(o);
      scene.add(g);
      waves.push({ o, dir, s: 0, obj: g, hit: new Set() });
      sfx.gust();
      sfx.splash();
    },
    geyser(a) {
      const x = a.point.x;
      const z = a.point.z;
      const g0 = groundAt(x, z);
      const lift = new THREE.Vector3(0, 15, 0);
      for (let k = 0; k < 16; k++)
        later(k * 0.035, () => {
          const p = new THREE.Vector3(x, g0 + 0.4 + k * 0.85, z);
          blastAt(p, 1.3, 11, lift);
          extinguishAt(p, 2.5);
        });
      channel(1.8, 0.04, () => {
        for (let i = 0; i < 18; i++)
          smokeFx.emit(x + rnd(0.7), g0 + 0.2, z + rnd(0.7), rnd(1.6), 14 + Math.random() * 8, rnd(1.6), {
            life: 1.6,
            size: 0.3,
            grow: 1.5,
            c0: [0.85, 0.93, 1],
            c1: WATER,
            alpha: 0.8,
            grav: 11,
            drag: 0.3,
          });
      });
      ring(new THREE.Vector3(x, g0, z), 0x4fb0e8, 7, 0.6);
      addShake(0.6, a.point);
      sfx.boom(0.7);
      sfx.splash();
    },
    blade(a) {
      const start = handWorld(new THREE.Vector3());
      const g = new THREE.Group();
      g.add(cube(mats.blade, [1.9, 0.06, 0.5]));
      g.add(cube(mats.blade, [0.5, 0.06, 1.9]));
      g.add(cube(mats.iceCore, [0.4, 0.08, 0.4]));
      g.position.copy(start);
      launch({
        pos: start,
        vel: a.point.clone().sub(start).normalize().multiplyScalar(34),
        target: a.point,
        obj: g,
        spin: 22,
        spinAxis: "y",
        lightColor: 0x4fb0e8,
        lightI: 40,
        trail: (p) => {
          for (let i = 0; i < 2; i++)
            smokeFx.emit(p.x + rnd(0.5), p.y, p.z + rnd(0.5), rnd(0.5), rnd(0.2), rnd(0.5), {
              life: 0.6,
              size: 0.12,
              c0: [0.85, 0.95, 1],
              alpha: 0.8,
              grav: 6,
            });
        },
        hit: (p) => {
          const dir = a.dir.clone().setY(0).normalize();
          const side = new THREE.Vector3(-dir.z, 0.3, dir.x).multiplyScalar(4);
          for (const s of near(p, 4.5)) fling(s.tree, s.tree.slice(p, 4.5, 0.33), p, 3, 4, side);
          burst(p, 60, 7, [0.9, 0.97, 1], WATER, 0.16, 0.7, 9, false);
          shakeNear(p, 4, 0.04);
          sfx.shatter();
          sfx.splash();
        },
      });
      sfx.whoosh();
    },
    monsoon(a) {
      const x = a.point.x;
      const z = a.point.z;
      const top = topAt(x, z, 4);
      const cy = Math.max((top?.y ?? 0) + 7, 18);
      const cloud = new THREE.Group();
      for (let i = 0; i < 16; i++)
        cloud.add(cube(mats.cloud, [2 + Math.random() * 3, 1.2 + Math.random(), 2 + Math.random() * 3], [rnd(6), rnd(0.6), rnd(6)]));
      cloud.position.set(x, cy, z);
      cloud.scale.setScalar(0.01);
      scene.add(cloud);
      const dur = 5;
      transient.push({
        obj: cloud,
        t: 0,
        dur,
        tick: (k, o) => {
          const sc = k < 0.1 ? k / 0.1 : k > 0.88 ? (1 - k) / 0.12 : 1;
          o.scale.setScalar(Math.max(0.01, sc));
          o.rotation.y = k * 0.6;
        },
      });
      let k = 0;
      channel(dur - 0.4, 0.05, () => {
        k++;
        for (let i = 0; i < 40; i++)
          smokeFx.emit(x + rnd(8), cy - 0.5, z + rnd(8), 0, -26, 0, { life: cy / 26, size: 0.09, c0: [0.75, 0.85, 1], alpha: 0.6, drag: 0 });
        for (let i = 0; i < 4; i++) {
          const px = x + rnd(8);
          const pz = z + rnd(8);
          smokeFx.emit(px, groundAt(px, pz) + 0.1, pz, rnd(1), 1.5, rnd(1), { life: 0.4, size: 0.15, c0: [0.85, 0.92, 1], alpha: 0.7, grav: 8 });
        }
        if (k % 5 === 0) {
          for (let y = 2; y < cy; y += 5) extinguishAt(new THREE.Vector3(x, y, z), 9);
          for (const sl of near(new THREE.Vector3(x, cy / 2, z), 9)) {
            const tr = sl.tree;
            for (const id of tr.strip(0, 0, sl.elder ? 160 : 50, 0.02)) {
              const o = id * 3;
              debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), rnd(0.5), -6, rnd(0.5), tr.color[o], tr.color[o + 1], tr.color[o + 2], {
                life: 7,
                size: tr.vs * 0.85,
                grav: 12,
                drag: 0.6,
                float: 0.4,
              });
            }
          }
        }
      });
      sfx.rumble(1.2);
      sfx.splash();
    },

    /* lightning */
    chain(a) {
      const h = handWorld(new THREE.Vector3());
      const first = a.hit?.slot ?? null;
      const from = first ? new THREE.Vector3(first.tree.ox, 0, first.tree.oz) : a.point.clone();
      const others = slots
        .filter((sl) => sl !== first && sl.life !== "dead")
        .sort((p, q) => Math.hypot(p.tree.ox - from.x, p.tree.oz - from.z) - Math.hypot(q.tree.ox - from.x, q.tree.oz - from.z))
        .slice(0, 4);
      const points = [a.point.clone(), ...others.map(treePoint)];
      let prev = h;
      points.forEach((pt, i) => {
        const a0 = prev.clone();
        later(i * 0.13, () => {
          arc(a0, pt, i === 0 ? 0.12 : 0.1);
          const fall = 1 - i * 0.12;
          blastAt(pt, 1 * fall, 7);
          igniteAt(pt, 1.7, 0.6);
          burst(pt, 40, 7, SPARK, [1, 0.7, 0.2], 0.14, 0.5, 8);
          flash(pt, 0xfff2c0, 700, 0.25);
          shakeNear(pt, 3, 0.015);
          if (i === 0) sfx.thunder();
          else sfx.crunch();
        });
        prev = pt;
      });
      cb.onFlash("#fff6d6", 0.25);
    },
    thunderclap() {
      const p = new THREE.Vector3(caster().x, caster().feet + 1, caster().z);
      ring(p, 0xffe14d, 13, 0.6);
      flash(p.clone().setY(p.y + 2), 0xfff6c8, 1200, 0.4);
      burst(p, 120, 14, SPARK, [1, 0.7, 0.2], 0.14, 0.6, 2);
      cb.onFlash("#fff6d6", 0.35);
      sfx.thunder();
      sfx.boom(0.9);
      addShake(0.8, p);
      debris.impulse(caster().x, caster().feet + 0.5, caster().z, 15, 22);
      for (const sl of slots) {
        const tr = sl.tree;
        const dx = tr.ox - caster().x;
        const dz = tr.oz - caster().z;
        const d = Math.hypot(dx, dz) - tr.trunkRadius;
        if (d > 13) continue;
        const k = 1 - Math.max(0, d) / 13;
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        const push = dir.clone().multiplyScalar(12 * k).setY(3);
        fling(tr, tr.strip(dir.x, dir.z, sl.elder ? 900 : 400, 0.35 * k), new THREE.Vector3(caster().x, 2, caster().z), 3, 13, push);
        const face = new THREE.Vector3(tr.ox - dir.x * tr.trunkRadius * 0.8, 1.2, tr.oz - dir.z * tr.trunkRadius * 0.8);
        fling(tr, tr.blast(face, 0.9 * k * power()), face, 10, 1, push);
        tr.shake(dir.x, dir.z, 0.2 * k);
      }
    },
    smite(a) {
      const h = handWorld(new THREE.Vector3());
      burst(h, 30, 2, SPARK, [1, 0.7, 0.2], 0.08, 0.35, -2);
      later(0.25, () => strike(a.point.x, a.point.z, true));
    },
    ball(a) {
      const start = handWorld(new THREE.Vector3());
      const g = new THREE.Group();
      g.add(cube(mats.ballCore, 0.55));
      const e = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffe14d }));
      e.scale.setScalar(0.95);
      g.add(e);
      g.position.copy(start);
      let since = 0;
      launch({
        pos: start,
        vel: a.point.clone().sub(start).normalize().multiplyScalar(7),
        target: a.point,
        obj: g,
        spin: 6,
        pierce: true,
        maxAge: 4.5,
        lightColor: 0xffe14d,
        lightI: 160,
        trail: (p) => {
          for (let i = 0; i < 5; i++)
            glowFx.emit(p.x + rnd(0.4), p.y + rnd(0.4), p.z + rnd(0.4), rnd(3), rnd(3), rnd(3), { life: 0.25, size: 0.1, c0: SPARK, c1: [1, 0.6, 0.1], drag: 2 });
        },
        bore: (p, dt) => {
          since += dt;
          if (since < 0.08) return;
          since = 0;
          if (blastAt(p, 0.95, 5) > 0) igniteAt(p, 1.4, 0.3);
        },
        hit: (p) => {
          blastAt(p, 1.6, 10);
          igniteAt(p, 2, 0.6);
          burst(p, 90, 10, SPARK, [1, 0.6, 0.1], 0.16, 0.6, 6);
          flash(p, 0xffe14d, 1200, 0.35);
          addShake(0.4, p);
          sfx.thunder();
        },
      });
      sfx.whoosh();
    },
    overcharge(a) {
      const p = a.point.clone();
      const pts: THREE.Vector3[] = [];
      for (const sl of near(p, 3.6)) sl.tree.sphere(p, 3.6, (id) => {
        if (pts.length < 160 && Math.random() < 0.08) pts.push(new THREE.Vector3(sl.tree.wx(id), sl.tree.wy(id), sl.tree.wz(id)));
      });
      let k = 0;
      channel(2.1, 0.06, () => {
        k++;
        for (let i = 0; i < 6 && pts.length; i++) {
          const q = pts[(Math.random() * pts.length) | 0];
          glowFx.emit(q.x, q.y, q.z, rnd(2), rnd(2), rnd(2), { life: 0.25, size: 0.12, c0: SPARK, c1: [1, 0.7, 0.2], drag: 2 });
        }
        if (k % 4 === 0 && pts.length > 1) arc(pts[(Math.random() * pts.length) | 0], pts[(Math.random() * pts.length) | 0], 0.05, 0.15);
        if (k % 6 === 0) sfx.crunch();
      });
      flash(p, 0xffe14d, 300, 2.1);
      later(2.15, () => {
        blastAt(p, 3.3, 17);
        igniteAt(p, 4.3, 0.7);
        burst(p, 160, 13, SPARK, [1, 0.6, 0.1], 0.2, 0.8, 6);
        ring(p, 0xffe14d, 10, 0.6);
        flash(p, 0xfff2c0, 2600, 0.45);
        cb.onFlash("#fff6d6", 0.4);
        addShake(0.9, p);
        sfx.thunder();
        sfx.boom(1.3);
        world.startle(p.x, p.z, 0.9);
      });
    },

    /* wind */
    gust(a) {
      const dir = flatDir();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      for (let i = 0; i < 110; i++) {
        const sd = rnd(5);
        smokeFx.emit(
          caster().x + side.x * sd + dir.x * (2 + Math.random() * 2),
          caster().feet + 0.3 + Math.random() * 7,
          caster().z + side.z * sd + dir.z * (2 + Math.random() * 2),
          dir.x * (20 + Math.random() * 8),
          0.6,
          dir.z * (20 + Math.random() * 8),
          { life: 1.3, size: 0.2, c0: AIR, alpha: 0.5, drag: 0 },
        );
      }
      const delay = Math.max(0.1, a.point.distanceTo(eyePos()) / 24 - 0.2);
      later(delay, () => {
        for (const sl of near(a.point, 8)) {
          const tr = sl.tree;
          for (const id of tr.strip(dir.x, dir.z, sl.elder ? 2400 : 1200, 0.5 * power())) {
            const o = id * 3;
            debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), dir.x * (6 + Math.random() * 6) + rnd(2), 1.5 + Math.random() * 3, dir.z * (6 + Math.random() * 6) + rnd(2), tr.color[o], tr.color[o + 1], tr.color[o + 2], {
              life: 10,
              size: tr.vs * 0.8,
              grav: 4,
              drag: 1.2,
              float: 1,
              glow: tr.glow[id],
              spin: 9,
            });
          }
          tr.shake(dir.x, dir.z, 0.08);
        }
      });
      wind.copy(dir).multiplyScalar(9);
      windHold = 3.5;
      sfx.gust();
    },
    tornado(a) {
      const g = new THREE.Group();
      for (let y = 0; y < 12; y++) {
        const ringG = new THREE.Group();
        const r = 0.7 + y * 0.32;
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2;
          ringG.add(cube(mats.air, [0.55 + y * 0.05, 0.6, 0.55 + y * 0.05], [Math.cos(ang) * r, 0, Math.sin(ang) * r]));
        }
        ringG.position.y = y * 0.85 + 0.3;
        g.add(ringG);
      }
      const startX = a.point.x - (a.point.x - caster().x) * 0.25;
      const startZ = a.point.z - (a.point.z - caster().z) * 0.25;
      g.position.set(startX, groundAt(startX, startZ), startZ);
      g.scale.setScalar(0.01);
      scene.add(g);
      tornadoes.push({ x: startX, z: startZ, tx: a.point.x, tz: a.point.z, t: 0, life: 6.5 * power(), obj: g, tick: 0 });
      sfx.gust();
      sfx.rumble(2);
    },
    updraft(a) {
      const x = a.point.x;
      const z = a.point.z;
      const g0 = groundAt(x, z);
      const up = new THREE.Vector3(0, 24, 0);
      for (let k = 0; k < 10; k++) later(k * 0.03, () => blastAt(new THREE.Vector3(x, g0 + 0.3 + k * 0.8, z), 1.5, 6, up));
      for (const sl of near(new THREE.Vector3(x, 4, z), 6)) {
        const tr = sl.tree;
        for (const id of tr.strip(0, 0, 500, 0.15)) {
          const o = id * 3;
          debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), rnd(2), 14 + Math.random() * 10, rnd(2), tr.color[o], tr.color[o + 1], tr.color[o + 2], {
            life: 9,
            size: tr.vs * 0.8,
            grav: 5,
            drag: 0.8,
            float: 1,
          });
        }
      }
      later(0.15, () => debris.swirl(x, z, 6, 0, 60, 0.4));
      for (let i = 0; i < 80; i++)
        smokeFx.emit(x + rnd(1.5), g0 + Math.random() * 2, z + rnd(1.5), rnd(0.5), 20 + Math.random() * 10, rnd(0.5), { life: 1, size: 0.18, c0: AIR, alpha: 0.6, drag: 0.3 });
      ring(new THREE.Vector3(x, g0, z), 0xa8e0c8, 7, 0.5);
      addShake(0.4, a.point);
      sfx.gust();
      sfx.whoosh();
    },
    slash(a) {
      const start = handWorld(new THREE.Vector3());
      const dir = a.point.clone().sub(start).normalize();
      const g = new THREE.Group();
      g.add(cube(mats.air, [0.12, 3.2, 0.5]));
      g.add(cube(mats.blade, [0.05, 2.6, 0.2]));
      g.position.copy(start);
      g.lookAt(a.point);
      launch({
        pos: start,
        vel: dir.clone().multiplyScalar(36),
        target: a.point,
        obj: g,
        spin: 0,
        trail: (p) => {
          for (let i = 0; i < 3; i++)
            smokeFx.emit(p.x, p.y + rnd(1.4), p.z, rnd(0.3), rnd(0.3), rnd(0.3), { life: 0.4, size: 0.12, c0: AIR, alpha: 0.6, drag: 2 });
        },
        hit: (p) => {
          const n = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
          for (const sl of near(p, 4.6)) {
            const ids = sl.tree.cutPlane(p, n.x, n.z, 4.4 * power(), 0.32);
            // the two sides fall away from the cut
            fling(sl.tree, ids, p.clone().addScaledVector(n, -0.5), 2, 4.4, n.clone().multiplyScalar(2.5));
            sl.tree.shake(n.x, n.z, 0.05);
          }
          burst(p, 50, 6, AIR, [0.7, 0.85, 0.78], 0.14, 0.6, 3, false);
          sfx.shatter();
          sfx.whoosh();
        },
      });
      sfx.whoosh();
    },
    hurricane() {
      const dir = flatDir();
      wind.copy(dir).multiplyScalar(16);
      windHold = 5;
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      let k = 0;
      channel(5, 0.08, () => {
        k++;
        for (let i = 0; i < 26; i++) {
          const sd = rnd(18);
          const back = -10 + Math.random() * 8;
          smokeFx.emit(
            caster().x + side.x * sd + dir.x * back,
            caster().feet + 0.3 + Math.random() * 12,
            caster().z + side.z * sd + dir.z * back,
            dir.x * (26 + Math.random() * 10),
            rnd(1),
            dir.z * (26 + Math.random() * 10),
            { life: 1.4, size: 0.16, c0: AIR, alpha: 0.4, drag: 0 },
          );
        }
        if (k % 3 === 0)
          for (const sl of slots) {
            const tr = sl.tree;
            if (Math.hypot(tr.ox - caster().x, tr.oz - caster().z) > 55) continue;
            for (const id of tr.strip(dir.x, dir.z, sl.elder ? 400 : 90, 0.035 * power())) {
              const o = id * 3;
              debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), dir.x * 10 + rnd(2), 2 + Math.random() * 2, dir.z * 10 + rnd(2), tr.color[o], tr.color[o + 1], tr.color[o + 2], {
                life: 10,
                size: tr.vs * 0.8,
                grav: 4,
                drag: 1.2,
                float: 1,
                glow: tr.glow[id],
                spin: 9,
              });
            }
            tr.shake(dir.x, dir.z, 0.06);
          }
        if (k % 15 === 0) sfx.gust();
      });
      sfx.gust();
      sfx.rumble(2);
    },

    /* ice */
    blizzard() {
      sfx.frost();
      sfx.gust();
      stream(1.8, 24, ICEC, [0.6, 0.85, 1], 0.2, false, (p, _dir, tick) => {
        freezeAt(p, 1.8);
        extinguishAt(p, 2.2);
        if (tick % 2 === 0) burst(p, 8, 2.5, [1, 1, 1], [0.6, 0.85, 1], 0.12, 1, 2, false);
      });
    },
    avalanche(a) {
      for (let i = 0; i < 9; i++)
        later(i * 0.12, () => {
          const target = a.point.clone().add(tmp.set(rnd(4.5), rnd(1.5), rnd(4.5)));
          const size = 1 + Math.random() * 0.6;
          drop(target, size, mats.iceBlock, 28, (p) => {
            blastAt(p, 1.25, 10);
            freezeAt(p, 2.4);
            const n = 12;
            for (let j = 0; j < n; j++) {
              const c = lin(Math.random() < 0.5 ? 0xbfeeff : 0xdff6ff);
              debris.spawn(p.x + rnd(0.5), p.y + 0.3, p.z + rnd(0.5), rnd(4), 2 + Math.random() * 4, rnd(4), c[0], c[1], c[2], {
                life: 5,
                size: 0.3,
                glow: 0.15,
              });
            }
            burst(p, 30, 5, [1, 1, 1], [0.6, 0.85, 1], 0.14, 0.9, 6);
            sfx.shatter();
            if (i % 3 === 0) sfx.boom(0.5);
            addShake(0.2, p);
          });
        });
    },
    glacier(a) {
      const base = new THREE.Vector3(a.point.x, groundAt(a.point.x, a.point.z) - 0.5, a.point.z);
      const dir = new THREE.Vector3(rnd(0.15), 1, rnd(0.15)).normalize();
      const len = 11;
      const tip = base.clone().addScaledVector(dir, len);
      carve(base, tip, 1.3, 9, new THREE.Vector3(0, 7, 0));
      for (let d = 1; d < len; d += 3) freezeAt(base.clone().addScaledVector(dir, d), 2.7);
      spike(base, dir, len, 2.4, [mats.iceBlock, mats.ice], 4, (g) => {
        breakSpike(g, [0xbfeeff, 0xdff6ff, 0x9fe3ff], 0.15);
        sfx.shatter();
      });
      burst(base.clone().setY(base.y + 1), 60, 6, [1, 1, 1], [0.6, 0.85, 1], 0.16, 1, 5);
      flash(base.clone().setY(base.y + 3), 0x9fe3ff, 600, 0.5);
      addShake(0.6, base);
      sfx.boom(0.8);
      sfx.frost();
      world.startle(base.x, base.z, 0.6);
    },
    shard(a) {
      const start = handWorld(new THREE.Vector3());
      const g = new THREE.Group();
      g.add(cube(mats.ice, [0.16, 0.16, 0.7]));
      g.add(cube(mats.iceCore, [0.08, 0.08, 0.9]));
      g.add(cube(mats.ice, [0.28, 0.28, 0.2], [0, 0, 0.15]));
      g.position.copy(start);
      g.lookAt(a.point);
      launch({
        pos: start,
        vel: a.point.clone().sub(start).normalize().multiplyScalar(34),
        target: a.point,
        obj: g,
        spin: 0,
        lightColor: 0x9fe3ff,
        lightI: 40,
        trail: (p) => {
          smokeFx.emit(p.x, p.y, p.z, rnd(0.3), rnd(0.3), rnd(0.3), { life: 0.8, size: 0.12, c0: ICEC, alpha: 0.9, grav: 1, drag: 2 });
        },
        hit: (p, h) => {
          if (h && h.slot.tree.state[h.id] === FROZEN) {
            blastAt(p, 1.1, 8);
            sfx.shatter();
            burst(p, 50, 7, [0.9, 0.98, 1], [0.5, 0.8, 1], 0.16, 0.8, 9);
          } else {
            freezeAt(p, 2.9);
            sfx.frost();
          }
          burst(p, 60, 5, [1, 1, 1], [0.6, 0.85, 1], 0.14, 1.2, 3);
          flash(p, 0x9fe3ff, 160, 0.4);
          shakeNear(p, 2, 0.01);
        },
      });
      sfx.whoosh();
    },
    shatter(a) {
      const p = a.point;
      let n = 0;
      for (const s of near(p, 7.5)) {
        const ids = s.tree.shatter(p, 7.5);
        fling(s.tree, ids, p, 11, 7.5);
        n += ids.length;
      }
      if (!n) {
        blastAt(p, 1, 6);
        if (cur.local && !hint.shatter) {
          hint.shatter = true;
          cb.onToast("Shatter breaks frozen wood. Freeze it first.");
        }
      }
      burst(p, 80 + Math.min(200, n / 4), 9, [1, 1, 1], [0.6, 0.85, 1], 0.18, 1, 8);
      flash(p, 0x9fe3ff, 900, 0.4);
      addShake(0.3 + Math.min(0.8, n / 1500), p);
      sfx.shatter();
      if (n > 200) sfx.boom(0.8);
    },
  };

  const breakRock = (p: THREE.Vector3, size: number) => {
    const n = Math.round(6 + size * 8);
    for (let i = 0; i < n; i++) {
      const c = lin(STONE[(Math.random() * STONE.length) | 0]);
      debris.spawn(p.x + rnd(size * 0.4), p.y + 0.2, p.z + rnd(size * 0.4), rnd(4), 2 + Math.random() * 4, rnd(4), c[0], c[1], c[2], {
        life: 7,
        size: 0.25 + Math.random() * size * 0.25,
      });
    }
  };

  const orb = (target: THREE.Vector3, speed: number, onHit: () => void) => {
    const start = handWorld(new THREE.Vector3());
    const g = new THREE.Group();
    g.add(cube(mats.voidCore, 0.3));
    const e = new THREE.LineSegments(edges, mats.voidEdge);
    e.scale.setScalar(0.5);
    g.add(e);
    g.position.copy(start);
    if (hole.on) closeHole();
    launch({
      pos: start,
      vel: target.clone().sub(start).normalize().multiplyScalar(speed),
      target,
      obj: g,
      spin: 4,
      lightColor: 0xb9a4ee,
      lightI: 50,
      trail: (p) => {
        glowFx.emit(p.x + rnd(0.2), p.y + rnd(0.2), p.z + rnd(0.2), rnd(0.3), rnd(0.3), rnd(0.3), {
          life: 0.6,
          size: 0.16,
          c0: LILAC,
          c1: [0.1, 0.05, 0.25],
          drag: 2,
        });
      },
      hit: (p) => {
        target.copy(p);
        onHit();
      },
    });
  };

  const openHole = (p: THREE.Vector3, orbit: boolean) => {
    if (hole.on) closeHole();
    holeBy = cur;
    Object.assign(hole, {
      on: true,
      t: 0,
      x: p.x,
      y: p.y,
      z: p.z,
      orbit,
      R: orbit ? 5.5 : 3.6,
      life: orbit ? 3.2 : 2.5,
      ring: 1.4,
    });
    const g = new THREE.Group();
    g.add(cube(mats.voidCore, 1));
    const e1 = new THREE.LineSegments(edges, mats.voidEdge);
    e1.scale.setScalar(1.7);
    const e2 = new THREE.LineSegments(edges, mats.voidEdge);
    e2.scale.setScalar(2.4);
    g.add(e1, e2);
    g.position.copy(p);
    g.scale.setScalar(0.01);
    scene.add(g);
    hole.obj = g;
    sfx.voidOpen();
  };

  const closeHole = () => {
    if (!hole.on) return;
    const p = new THREE.Vector3(hole.x, hole.y, hole.z);
    if (hole.orbit) {
      debris.release(hole.x, hole.y, hole.z, 22);
      sfx.boom(1.4);
      addShake(1, p);
      ring(p, 0xb9a4ee, 14, 0.8);
      cb.onFlash("#b9a4ee", 0.3);
      blastAt(p, 2, 16);
    }
    hole.on = false;
    if (hole.obj) {
      hole.obj.removeFromParent();
      hole.obj = null;
    }
    burst(p, 130, 10, [0.75, 0.65, 1], LILAC, 0.2, 0.9, 2);
    ring(p, 0xb9a4ee, 9, 0.6);
    flash(p, 0xb9a4ee, 900, 0.4);
    addShake(0.45, p);
    cb.onFlash("#b9a4ee", 0.18);
    sfx.voidPop();
    world.startle(p.x, p.z, 0.5);
  };

  /** how long a skill keeps the hands up */
  const HOLD: Partial<Record<SkillId, number>> = {
    flamethrower: 1.6,
    torrent: 1.5,
    blizzard: 1.8,
    inferno: 0.8,
    quake: 2,
    monsoon: 1,
    overcharge: 1,
    hurricane: 1.5,
    tornado: 0.6,
  };

  /* ── evolved skills: two elements fused into one new thing ── */

  /*
   * A fused skill is not the two characters' skills fired together. Each fusion is a reaction:
   * both elements act on the same spot (`VERB`), and the pair adds an effect of its own that
   * neither has alone (`TWIST`): magma leaves burning pools, steam strips and scalds, frostfire
   * freezes then cracks the wood with fire, a quasar cuts columns straight down. The hand sign
   * picks the form it arrives in (`FORMS`): a bolt, a fall from the sky, a beam, a field, or the
   * whole reaction as a cataclysm.
   */

  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const tone = (id: CharId): { c0: V3; c1: V3; hex: number } => {
    const own: Partial<Record<CharId, [V3, V3]>> = {
      fire: [FIRE0, FIRE1],
      water: [WATER, [0.1, 0.3, 0.6]],
      ice: [ICEC, [0.4, 0.75, 0.95]],
      lightning: [SPARK, [1, 0.7, 0.2]],
      wind: [AIR, [0.6, 0.75, 0.7]],
      gravity: [LILAC, [0.08, 0.04, 0.2]],
      earth: [
        [0.78, 0.62, 0.42],
        [0.3, 0.22, 0.15],
      ],
    };
    const [c0, c1] = own[id] ?? [lin(CHAR[id].hex), [0.2, 0.2, 0.2] as V3];
    return { c0, c1, hex: CHAR[id].hex };
  };
  const bodyMat: Record<CharId, THREE.Material> = {
    fire: mats.fire,
    earth: mats.stone,
    gravity: mats.voidCore,
    water: mats.water,
    ice: mats.ice,
    lightning: mats.bolt,
    wind: mats.air,
  };

  /** pull loose leaves and wood off near a point */
  const stripNear = (p: THREE.Vector3, r: number, chance: number) => {
    for (const s of near(p, r)) {
      if (s.tree.puppet) continue;
      const ids: number[] = [];
      s.tree.sphere(p, r, (id) => {
        if (s.tree.kind[id] !== BARK && Math.random() < chance) ids.push(id);
      });
      for (const id of ids) s.tree.removeCell(id);
      fling(s.tree, ids, p, 4, r);
    }
  };
  /** every frozen voxel near a point, broken */
  const shatterAt = (p: THREE.Vector3, r: number) => {
    for (const s of near(p, r)) fling(s.tree, s.tree.shatter(p, r * power()), p, 6, r);
    burst(p, 40, 7, ICEC, [0.4, 0.75, 0.95], 0.12, 0.6, 9);
    sfx.shatter();
  };
  /** sparks drawn in toward a point, as something gathers there */
  const inward = (p: THREE.Vector3, r: number, n: number, c0: V3, c1: V3) => {
    for (let i = 0; i < n; i++) {
      tmp2.set(rnd(), rnd(), rnd()).normalize();
      glowFx.emit(p.x + tmp2.x * r, p.y + tmp2.y * r, p.z + tmp2.z * r, -tmp2.x * r * 1.8, -tmp2.y * r * 1.8, -tmp2.z * r * 1.8, {
        life: 0.5,
        size: 0.16,
        c0,
        c1,
        drag: 0,
      });
    }
  };
  /** the nearest standing trees to a point, as places to strike */
  const nearestWood = (p: THREE.Vector3, n: number, within: number) =>
    slots
      .filter((s) => s.life !== "dead" && Math.hypot(s.tree.ox - p.x, s.tree.oz - p.z) < within)
      .sort((x, y) => Math.hypot(x.tree.ox - p.x, x.tree.oz - p.z) - Math.hypot(y.tree.ox - p.x, y.tree.oz - p.z))
      .slice(0, n)
      .map(treePoint);

  /** a whirl that wanders and does something on the way: fire, water, sand, a vacuum */
  const whirl = (p: THREE.Vector3, life: number, mat: THREE.Material, fx: (q: THREE.Vector3) => void) => {
    if (tornadoes.length >= 10) return;
    const g = new THREE.Group();
    for (let y = 0; y < 10; y++) {
      const ringG = new THREE.Group();
      const r = 0.6 + y * 0.28;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        ringG.add(cube(mat, [0.5 + y * 0.05, 0.55, 0.5 + y * 0.05], [Math.cos(ang) * r, 0, Math.sin(ang) * r]));
      }
      ringG.position.y = y * 0.8 + 0.3;
      g.add(ringG);
    }
    g.position.set(p.x, groundAt(p.x, p.z), p.z);
    g.scale.setScalar(0.01);
    scene.add(g);
    tornadoes.push({ x: p.x, z: p.z, tx: p.x + rnd(6), tz: p.z + rnd(6), t: 0, life, obj: g, tick: 0, fx });
    sfx.gust();
  };

  /** a ring of tiles in both colours on the ground, for as long as a field lasts */
  const zone = (p: THREE.Vector3, r: number, dur: number, a: CharId, b: CharId) => {
    const g = new THREE.Group();
    const ma = new THREE.MeshBasicMaterial({ color: CHAR[a].hex, transparent: true, opacity: 0.6, depthWrite: false });
    const mb = new THREE.MeshBasicMaterial({ color: CHAR[b].hex, transparent: true, opacity: 0.6, depthWrite: false });
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2;
      g.add(cube(i % 2 ? ma : mb, [0.55, 0.1, 0.55], [Math.cos(ang) * r, 0.06, Math.sin(ang) * r]));
    }
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r * 0.85;
      g.add(cube(i % 2 ? ma : mb, [0.4, 0.06, 0.4], [Math.cos(ang) * d, 0.04, Math.sin(ang) * d]));
    }
    g.position.set(p.x, groundAt(p.x, p.z), p.z);
    scene.add(g);
    transient.push({
      obj: g,
      t: 0,
      dur,
      tick: (k, o) => {
        o.rotation.y = k * 1.5;
        const f = Math.min(1, k * 8, (1 - k) / 0.15);
        ma.opacity = mb.opacity = 0.6 * f;
      },
    });
  };

  /** a lingering pool on the ground that keeps acting on whatever stands in it */
  const pool = (p: THREE.Vector3, r: number, dur: number, c: V3, every: number, tick: (q: THREE.Vector3) => void) => {
    const base = v3(p.x, groundAt(p.x, p.z), p.z);
    channel(dur, every, () => {
      const ang = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * r;
      const q = v3(base.x + Math.cos(ang) * d, base.y + 0.3 + Math.random() * 1.6, base.z + Math.sin(ang) * d);
      for (let i = 0; i < 3; i++)
        glowFx.emit(q.x + rnd(0.3), base.y + 0.1, q.z + rnd(0.3), rnd(0.2), 0.8 + Math.random(), rnd(0.2), { life: 0.7, size: 0.3, c0: c, c1: [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4], drag: 1 });
      tick(q);
    });
  };

  /** each element's own action on a spot, at strength k */
  const VERB: Record<CharId, (p: THREE.Vector3, k: number) => void> = {
    fire: (p, k) => {
      igniteAt(p, 1.5 * k, 0.75);
      blastAt(p, 0.45 * k, 5);
    },
    earth: (p, k) => {
      blastAt(p, 0.9 * k, 12);
      puff(p, 4, 0.5 * k, 0.8, [0.45, 0.38, 0.3], [0.7, 0.62, 0.5]);
    },
    gravity: (p, k) => {
      blastAt(p, 0.8 * k, 3, v3(0, -6, 0));
      inward(p, 1.6 * k, 16, LILAC, [0.08, 0.04, 0.2]);
    },
    water: (p, k) => {
      extinguishAt(p, 2.2 * k);
      blastAt(p, 0.5 * k, 9);
      stripNear(p, 2.4 * k, 0.2);
      burst(p, 20, 5, WATER, [0.1, 0.3, 0.6], 0.12, 0.6, 9, false);
    },
    ice: (p, k) => {
      freezeAt(p, 1.4 * k);
      burst(p, 16, 4, ICEC, [0.4, 0.75, 0.95], 0.1, 0.6, 6);
    },
    lightning: (p, k) => {
      blastAt(p, 0.55 * k, 7);
      igniteAt(p, 0.9 * k, 0.35);
      burst(p, 24, 7, SPARK, [1, 0.7, 0.2], 0.12, 0.4, 8);
    },
    wind: (p, k) => {
      stripNear(p, 3.2 * k, 0.28);
      blastAt(p, 0.4 * k, 10, flatDir().multiplyScalar(6));
    },
  };

  /** what each pair does that neither element does alone */
  const TWIST: Record<string, (p: THREE.Vector3, k: number) => void> = {
    // Magma: a pool of lava that keeps burning and melting
    "earth+fire": (p, k) => {
      pool(p, 1.6 * k, 3 + k * 2, [1, 0.45, 0.1], 0.22, (q) => {
        igniteAt(q, 1, 0.6);
        blastAt(q, 0.32, 2);
      });
      flash(p, 0xff8a3d, 500, 0.6);
    },
    // Supernova: everything pulled in, then a burst of fire
    "fire+gravity": (p, k) => {
      inward(p, 3 * k, 60, [1, 0.85, 0.5], LILAC);
      debris.impulse(p.x, p.y, p.z, 6 * k, 6);
      later(0.45, () => {
        explode(p, { r: 1.3 * k, force: 15, ignite: 2.8 * k, chance: 0.75, shake: 0.4 * k, boom: 0.9 * k, light: 1600, color: 0xffd27a, scorch: 2 * k });
        ring(p, 0xffd27a, 7 * k, 0.5);
      });
    },
    // Steam: a scalding cloud that strips leaves and softens bark
    "fire+water": (p, k) => {
      puff(p, 16, 1.6 * k, 1.7, [0.92, 0.94, 0.96], [0.75, 0.78, 0.8]);
      stripNear(p, 2.8 * k, 0.45);
      blastAt(p, 0.6 * k, 4);
      sfx.splash();
    },
    // Frostfire: frozen, then set alight, then cracked
    "fire+ice": (p, k) => {
      freezeAt(p, 1.8 * k);
      later(0.45, () => {
        igniteAt(p, 1.8 * k, 0.9);
        shatterAt(p, 1.8 * k);
        puff(p, 8, 1, 1.2, [0.9, 0.94, 0.96], [0.7, 0.75, 0.8]);
      });
    },
    // Plasma: arcs to the nearest wood, each arc catching fire
    "fire+lightning": (p, k) => {
      nearestWood(p, 3, 9 + 4 * k).forEach((q, i) =>
        later(i * 0.1, () => {
          arc(p, q, 0.1);
          blastAt(q, 0.55 * k, 8);
          igniteAt(q, 1.3, 0.85);
          burst(q, 24, 6, [1, 0.8, 0.95], FIRE1, 0.12, 0.4, 8);
        }),
      );
      sfx.thunder();
    },
    // Firestorm: a whirl of flame that wanders and lights what it touches
    "fire+wind": (p, k) =>
      whirl(p, 1.8 + 1.4 * k, mats.fire, (q) => {
        igniteAt(q, 1.8, 0.35);
        fxHooks.flame(q.x, q.y, q.z, true);
      }),
    // Tectonic: rock lifted, then slammed back down
    "earth+gravity": (p, k) => {
      debris.impulse(p.x, p.y - 1, p.z, 5 * k, 12, v3(0, 1, 0));
      inward(p, 2 * k, 30, [0.7, 0.6, 0.5], LILAC);
      later(0.6, () => {
        blastAt(p, 1.2 * k, 16, v3(0, -14, 0));
        ring(p, 0x9a86d6, 6 * k, 0.45);
        sfx.boom(0.8 * k);
        addShake(0.4 * k, p);
      });
    },
    // Quagmire: mud that eats into the base of the nearest trunks
    "earth+water": (p, k) => {
      for (const s of near(p, 6 * k)) {
        const tr = s.tree;
        const toward = v3(p.x - tr.ox, 0, p.z - tr.oz).normalize().multiplyScalar(tr.trunkRadius * 0.6);
        const base = v3(tr.ox + toward.x, 0.6, tr.oz + toward.z);
        blastAt(base, 0.8 * k, 5);
        puff(base, 6, 0.6, 1, [0.32, 0.24, 0.16], [0.45, 0.36, 0.25]);
      }
      sfx.splash();
    },
    // Permafrost: spikes of ice burst up out of the ground
    "earth+ice": (p, k) => {
      const g0 = groundAt(p.x, p.z);
      for (let i = 0; i < 3; i++) {
        const q = v3(p.x + rnd(1.5 * k), g0, p.z + rnd(1.5 * k));
        later(i * 0.08, () => {
          for (let y = 0; y < 4; y++) {
            const c = v3(q.x, g0 + 0.4 + y * 0.8, q.z);
            freezeAt(c, 0.9 * k);
            blastAt(c, 0.35 * k, 8, v3(0, 10, 0));
          }
          burst(q, 30, 6, ICEC, [0.4, 0.75, 0.95], 0.14, 0.7, 4);
        });
      }
      sfx.frost();
    },
    // Magnetite: a rail that bores straight through
    "earth+lightning": (p, k) => {
      const from = handWorld(v3());
      const dir = p.clone().sub(from).normalize();
      const end = p.clone().addScaledVector(dir, 4 + 2 * k);
      carve(p.clone().addScaledVector(dir, -0.5), end, 0.32 * k + 0.15, 9);
      arc(from, end, 0.08, 0.25);
      igniteAt(end, 1, 0.5);
    },
    // Sandstorm: sand that scours many small patches at once
    "earth+wind": (p, k) => {
      for (let i = 0; i < 7; i++) {
        const q = p.clone().add(v3(rnd(1.8 * k), rnd(1.8 * k), rnd(1.8 * k)));
        later(i * 0.05, () => {
          blastAt(q, 0.3 * k, 6);
          puff(q, 2, 0.3, 0.7, [0.85, 0.72, 0.5], [0.7, 0.6, 0.45]);
        });
      }
      stripNear(p, 2.4 * k, 0.25);
    },
    // Maelstrom: a whirlpool that drags leaves in and drowns fire
    "gravity+water": (p, k) =>
      whirl(p, 1.6 + 1.2 * k, mats.water, (q) => {
        stripNear(q, 2.4, 0.18);
        extinguishAt(q, 3);
      }),
    // Comet: a wide freeze, then it all shatters
    "gravity+ice": (p, k) => {
      freezeAt(p, 2.2 * k);
      inward(p, 2 * k, 30, ICEC, LILAC);
      later(0.4, () => shatterAt(p, 2.2 * k));
    },
    // Quasar: a column of energy cut straight down
    "gravity+lightning": (p, k) => {
      const top = v3(p.x, p.y + 6 * k, p.z);
      const bottom = v3(p.x, groundAt(p.x, p.z) + 0.3, p.z);
      arc(top, bottom, 0.18, 0.35);
      for (let y = bottom.y; y < top.y; y += 0.7) blastAt(v3(p.x, y, p.z), 0.45 * k, 6);
      flash(p, 0xd6c8ff, 900, 0.3);
      sfx.thunder();
    },
    // Vortex: a vacuum that sucks leaves and loose wood toward it
    "gravity+wind": (p, k) =>
      whirl(p, 1.6 + 1.2 * k, mats.plate, (q) => {
        stripNear(q, 3, 0.25);
        inward(q, 2.5, 10, AIR, LILAC);
      }),
    // Tundra: a barrage of hail
    "ice+water": (p, k) => {
      for (let i = 0; i < 6 + Math.round(2 * k); i++) {
        const q = p.clone().add(v3(rnd(2 * k), 0, rnd(2 * k)));
        const top = topAt(q.x, q.z, 2);
        if (top) q.copy(top);
        later(i * 0.07, () =>
          drop(q, 0.25, mats.iceBlock, 34, (h) => {
            freezeAt(h, 0.7);
            blastAt(h, 0.3, 6);
          }),
        );
      }
    },
    // Tempest: the current runs from tree to tree
    "lightning+water": (p, k) => {
      let prev = p.clone();
      nearestWood(p, 2 + Math.round(2 * k), 22).forEach((q, i) => {
        const a0 = prev.clone();
        later(i * 0.12, () => {
          arc(a0, q, 0.1);
          blastAt(q, 0.6 * k, 8);
          stripNear(q, 1.8, 0.3);
          burst(q, 20, 6, WATER, SPARK, 0.12, 0.4, 8);
        });
        prev = q;
      });
      sfx.thunder();
    },
    // Typhoon: a waterspout that strips and puts fires out
    "water+wind": (p, k) =>
      whirl(p, 1.8 + 1.2 * k, mats.water, (q) => {
        stripNear(q, 2.8, 0.22);
        extinguishAt(q, 3);
      }),
    // Aurora: frozen wood catches the light and splinters
    "ice+lightning": (p, k) => {
      freezeAt(p, 1.7 * k);
      later(0.3, () => {
        for (let i = 0; i < 3; i++) {
          const q = p.clone().add(v3(rnd(1.6 * k), rnd(1.6 * k), rnd(1.6 * k)));
          arc(p, q, 0.07, 0.3);
          shatterAt(q, 1.1 * k);
        }
        burst(p, 50, 5, [0.6, 1, 0.8], [0.6, 0.4, 1], 0.14, 0.9, 1);
      });
    },
    // Whiteout: everything frozen, and the frozen leaves torn away
    "ice+wind": (p, k) => {
      freezeAt(p, 2 * k);
      later(0.3, () => stripNear(p, 2.8 * k, 0.4));
      puff(p, 12, 1.6 * k, 1.4, [0.95, 0.97, 1], [0.8, 0.85, 0.9]);
    },
    // Thunderhead: a cloud overhead that strikes again and again
    "lightning+wind": (p, k) => {
      const n = 2 + Math.round(k);
      for (let i = 0; i < n; i++) later(0.2 + i * 0.35, () => strike(p.x + rnd(2.5 * k), p.z + rnd(2.5 * k), i === n - 1 && k > 1.5));
    },
  };

  /** the reaction on a spot: both elements, then the pair's own effect */
  const react = (a: CharId, b: CharId, p: THREE.Vector3, k: number) => {
    VERB[a](p, k);
    VERB[b](p, k);
    TWIST[fusionKey(a, b)]?.(p, k);
  };

  /** two-tone cubes for a fused body */
  const fusedBody = (a: CharId, b: CharId, size: number) => {
    const g = new THREE.Group();
    g.add(cube(bodyMat[a], size));
    for (let i = 0; i < 6; i++) g.add(cube(i % 2 ? bodyMat[b] : bodyMat[a], size * 0.55, [rnd(size * 0.6), rnd(size * 0.6), rnd(size * 0.6)]));
    return g;
  };
  const fusedTrail = (a: CharId, b: CharId, size: number) => {
    const ta = tone(a);
    const tb = tone(b);
    return (p: THREE.Vector3) => {
      for (let i = 0; i < 3; i++) {
        const t2 = i % 2 ? tb : ta;
        glowFx.emit(p.x + rnd(0.15), p.y + rnd(0.15), p.z + rnd(0.15), rnd(0.4), rnd(0.4) + 0.2, rnd(0.4), {
          life: 0.5,
          size,
          grow: 0.4,
          c0: t2.c0,
          c1: t2.c1,
          drag: 2,
        });
      }
    };
  };

  /** the five forms, one per hand sign */
  const FORMS: ((a: CharId, b: CharId, aim: Aim) => void)[] = [
    // palm: one fused bolt
    (a, b, aim) => {
      const start = handWorld(v3());
      const g = fusedBody(a, b, 0.28);
      g.position.copy(start);
      launch({
        pos: start,
        vel: aim.point.clone().sub(start).normalize().multiplyScalar(30),
        target: aim.point,
        obj: g,
        spin: 8,
        lightColor: CHAR[a].hex,
        lightI: 70,
        trail: fusedTrail(a, b, 0.32),
        hit: (p) => {
          react(a, b, p, 1);
          flash(p, CHAR[b].hex, 450, 0.3);
          addShake(0.15, p);
          sfx.boom(0.45);
        },
      });
      sfx.whoosh();
    },
    // fist: a fused body from the sky
    (a, b, aim) => {
      const f = flatDir();
      const start = aim.point.clone().addScaledVector(f, 8).add(v3(rnd(6), 48, rnd(6)));
      const g = fusedBody(a, b, 1.1);
      g.scale.setScalar(1.6);
      g.position.copy(start);
      launch({
        pos: start,
        vel: aim.point.clone().sub(start).normalize().multiplyScalar(38),
        target: aim.point,
        obj: g,
        spin: 3,
        lightColor: CHAR[a].hex,
        lightI: 400,
        trail: fusedTrail(a, b, 1),
        hit: (p) => {
          react(a, b, p, 1.8);
          explode(p, { r: 1.2, force: 12, shake: 0.9, boom: 1.4, light: 2000, color: CHAR[a].hex });
          ring(p, CHAR[a].hex, 12, 0.6);
          ring(p, CHAR[b].hex, 8, 0.8);
          cb.onFlash(CHAR[b].color, 0.2);
          world.startle(p.x, p.z, 1);
        },
      });
      sfx.whoosh();
      later(0.3, () => sfx.whoosh());
    },
    // point: a beam you sweep, alternating the two elements, with the reaction now and then
    (a, b) => {
      const ta = tone(a);
      const tb = tone(b);
      const twist = TWIST[fusionKey(a, b)];
      stream(1.8, 26, ta.c0, tb.c0, 0.34, true, (p, _dir, tick) => {
        VERB[tick % 2 ? b : a](p, 0.45);
        if (tick % 9 === 5) twist?.(p, 0.55);
      });
      sfx.whoosh();
    },
    // peace: a field that keeps working on whatever stands in it
    (a, b, aim) => {
      const p = aim.point.clone();
      const ground = v3(p.x, groundAt(p.x, p.z), p.z);
      const R = 3.4 * power();
      zone(ground, R, 5.5, a, b);
      TWIST[fusionKey(a, b)]?.(p, 1);
      let n = 0;
      channel(5.5, 0.28, () => {
        const ang = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * R;
        const q = v3(ground.x + Math.cos(ang) * d, ground.y + 0.5 + Math.random() * 5, ground.z + Math.sin(ang) * d);
        VERB[n++ % 2 ? b : a](q, 0.6);
      });
      sfx.rumble(1.5);
    },
    // rock: the whole reaction, then a rain of it all around
    (a, b, aim) => {
      const p = aim.point.clone();
      react(a, b, p, 2.4);
      ring(p, CHAR[a].hex, 18, 0.9);
      ring(p, CHAR[b].hex, 12, 1.1);
      flash(p, CHAR[a].hex, 2600, 0.7);
      cb.onFlash(CHAR[b].color, 0.35);
      addShake(1, p);
      sfx.boom(1.6);
      sfx.rumble(2.5);
      for (let i = 0; i < 9; i++)
        later(0.4 + i * 0.22, () => {
          const q = p.clone().add(v3(rnd(7), 0, rnd(7)));
          const top = topAt(q.x, q.z, 3);
          q.copy(top ?? v3(q.x, groundAt(q.x, q.z), q.z));
          drop(q, 0.7, bodyMat[i % 2 ? b : a], 32, (h) => react(a, b, h, 1));
        });
    },
  ];

  /** fire the evolved skill for a fusion and a sign, as whoever is casting now */
  const castEvolved = (a: CharId, b: CharId, slot: number, at: Aim) => FORMS[slot]?.(a, b, at);

  const setCharacter = (id: CharId) => {
    char = id;
    if (!fusion) arms.setCharacter(id);
  };

  const evolveFx = (a: CharId, b: CharId) => {
    const p = new THREE.Vector3(player.x, player.feet + 1, player.z);
    const ca = lin(CHAR[a].hex);
    const cbb = lin(CHAR[b].hex);
    for (let i = 0; i < 160; i++) {
      const ang = (i / 160) * Math.PI * 8;
      const r = 1.2 + (i / 160) * 1.5;
      const c = i % 2 ? ca : cbb;
      glowFx.emit(p.x + Math.cos(ang) * r, p.y - 1 + (i / 160) * 3, p.z + Math.sin(ang) * r, -Math.sin(ang) * 3, 2, Math.cos(ang) * 3, {
        life: 1.2,
        size: 0.18,
        c0: c,
        c1: [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3],
        drag: 0.5,
      });
    }
    ring(p, CHAR[a].hex, 10, 0.7);
    ring(p, CHAR[b].hex, 7, 0.9);
    flash(p.clone().setY(p.y + 1), CHAR[a].hex, 1200, 0.6);
    cb.onFlash(CHAR[b].color, 0.3);
    sfx.regrow();
    sfx.boom(0.8);
  };

  /* ── playing together on one Wi-Fi ── */

  /*
   * The host's grove is the real one. It runs every player's spells, owns the trees and, in
   * versus, the health and takedowns, and streams what changed. Guests' trees are puppets that
   * mirror those changes; guests replay everyone's spells only to see them. Ids are small
   * numbers: the host is 0.
   */
  type Role = "solo" | "host" | "guest";
  let role: Role = "solo";
  let mode: Mode = "coop";
  let session: Sender | null = null;
  let myName = "";
  const MAX_HP = 100;
  const RESPAWN = 4;
  const DELTA = 1;
  const RESET = 2;

  interface Fighter {
    id: number;
    name: string;
    char: CharId;
    hp: number;
    score: number;
    alive: boolean;
    respawnAt: number;
    hitAt: number;
    x: number;
    z: number;
    feet: number;
  }
  interface Remote extends Caster, Fighter {
    yaw: number;
    pitch: number;
    tx: number;
    tf: number;
    tz: number;
    tyaw: number;
    tpitch: number;
    seen: boolean;
    avatar: Avatar;
    /** when each of this player's skills is ready again, as the host counts it */
    ready: Record<string, number>;
    lastCast: number;
    /** the fusion this player is using, as the host has seen it */
    fusion: { key: string; until: number } | null;
  }
  const remotes = new Map<number, Remote>();
  const self = {
    get id() {
      return me.id;
    },
    name: "",
    char: "fire" as CharId,
    hp: MAX_HP,
    score: 0,
    alive: true,
    respawnAt: 0,
    hitAt: 0,
    get x() {
      return player.x;
    },
    get z() {
      return player.z;
    },
    get feet() {
      return player.feet;
    },
  };
  let downBy: string | null = null;
  let downUntil = 0;
  let rosterDirty = false;
  let rosterTimer = 0;
  let netTimer = 0;

  const fighters = (): Fighter[] => [self, ...remotes.values()];
  const nameOf = (id: number) => (id === me.id ? "You" : (remotes.get(id)?.name ?? "Someone"));
  const versus = () => role !== "solo" && mode === "versus";

  /* ── reading what arrives: nothing is trusted to be well formed ── */

  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const own = (o: object, k: unknown): k is string => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
  const asChar = (v: unknown): CharId => (own(CHAR, v) ? (v as CharId) : "fire");
  const asPair = (v: unknown): [CharId, CharId] | null =>
    Array.isArray(v) && v.length === 2 && v.every((c) => own(CHAR, c)) ? [v[0] as CharId, v[1] as CharId] : null;
  const asSkills = (v: unknown): SkillId[] =>
    Array.isArray(v) ? v.filter((x): x is SkillId => own(SKILL, x)).slice(0, 2) : [];
  const asName = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 16) : "") || "Player";
  const LIVES: TreeLife[] = ["alive", "dead", "regrowing"];
  const asLife = (v: unknown): TreeLife => (LIVES.includes(v as TreeLife) ? (v as TreeLife) : "alive");
  const r2 = (v: number) => Math.round(v * 100) / 100;

  /* ── other players ── */

  const addRemote = (id: number, name: string, ch: CharId) => {
    const had = remotes.get(id);
    if (had) {
      had.name = name;
      had.avatar.setName(name);
      return had;
    }
    const avatar = new Avatar(name, ch);
    scene.add(avatar.group);
    const r: Remote = {
      id,
      local: false,
      x: 0,
      z: 30,
      feet: 0,
      eye: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, -1),
      hand: new THREE.Vector3(),
      power: 1,
      name,
      char: ch,
      hp: MAX_HP,
      score: 0,
      alive: true,
      respawnAt: 0,
      hitAt: 0,
      yaw: 0,
      pitch: 0,
      tx: 0,
      tf: 0,
      tz: 30,
      tyaw: 0,
      tpitch: 0,
      seen: false,
      avatar,
      ready: {},
      lastCast: -1,
      fusion: null,
    };
    remotes.set(id, r);
    rosterDirty = true;
    return r;
  };

  const removeRemote = (id: number) => {
    const r = remotes.get(id);
    if (!r) return;
    r.avatar.dispose();
    remotes.delete(id);
    rosterDirty = true;
    if (role === "host") cb.onToast(`${r.name} left.`);
  };

  const setPose = (r: Remote, x: number, f: number, z: number, yaw: number, pitch: number, ch: CharId) => {
    r.tx = x;
    r.tf = f;
    r.tz = z;
    r.tyaw = yaw;
    r.tpitch = Math.max(-1.5, Math.min(1.5, pitch));
    if (!r.seen) {
      r.seen = true;
      r.x = x;
      r.feet = f;
      r.z = z;
      r.yaw = yaw;
      r.pitch = r.tpitch;
    }
    if (ch !== r.char) {
      r.char = ch;
      r.avatar.setChar(ch);
    }
  };

  /** where a remote player's spells start from and where they look */
  const aimFrom = (r: Remote) => {
    const cp = Math.cos(r.pitch);
    r.dir.set(-Math.sin(r.yaw) * cp, Math.sin(r.pitch), -Math.cos(r.yaw) * cp);
    r.eye.set(r.x, r.feet + EYE, r.z);
    r.hand
      .copy(r.eye)
      .addScaledVector(r.dir, 0.5)
      .add(new THREE.Vector3(Math.cos(r.yaw) * 0.3, -0.3, -Math.sin(r.yaw) * 0.3));
  };

  /** a body in the way of a projectile, in versus */
  const bodyAt = (p: THREE.Vector3, skip: number) => {
    if (!versus()) return false;
    for (const b of fighters()) {
      if (!b.alive || b.id === skip) continue;
      if (Math.hypot(p.x - b.x, p.z - b.z) < 0.45 && p.y > b.feet && p.y < b.feet + 1.95) return true;
    }
    return false;
  };

  /** the host decides who a spell hurts, in versus; the caster never hurts themself */
  const hurt = (p: THREE.Vector3, r: number, dmg: number) => {
    if (role !== "host" || mode !== "versus") return;
    for (const b of fighters()) {
      if (!b.alive || b.id === cur.id) continue;
      const dy = Math.max(0, b.feet + 0.3 - p.y, p.y - (b.feet + 1.6));
      const d = Math.hypot(p.x - b.x, dy, p.z - b.z);
      const reach = r + 0.45;
      if (d <= reach) damage(b, dmg * (1 - (0.5 * d) / reach), cur.id);
    }
  };

  const gotHit = () => {
    shake = Math.min(1.8, shake + 0.35);
    cb.onFlash("#ff6a1f", 0.22);
  };

  const damage = (b: Fighter, amount: number, by: number) => {
    b.hp = Math.max(0, b.hp - amount);
    rosterDirty = true;
    if (t - b.hitAt > 0.15) {
      b.hitAt = t;
      session?.toAll({ t: "hit", id: b.id, hp: Math.round(b.hp), by });
      if (b.id === me.id) gotHit();
      remotes.get(b.id)?.avatar.setHp(b.hp / MAX_HP);
    }
    if (b.hp <= 0) {
      b.respawnAt = t + RESPAWN;
      const killer = fighters().find((f) => f.id === by);
      if (killer && killer.id !== b.id) killer.score++;
      session?.toAll({ t: "down", id: b.id, by });
      onDown(b.id, by);
    }
  };

  const onDown = (id: number, by: number) => {
    const f = fighters().find((x) => x.id === id);
    if (f) {
      f.alive = false;
      f.hp = 0;
    }
    remotes.get(id)?.avatar.setDown(true);
    rosterDirty = true;
    if (id === me.id) {
      downBy = by === id ? "your own spell" : nameOf(by);
      downUntil = t + RESPAWN;
      cb.onFlash("#ff6a1f", 0.45);
    }
    if (by === id) cb.onToast(id === me.id ? "You caught your own spell." : `${nameOf(id)} caught their own spell.`);
    else if (id === me.id) cb.onToast(`${nameOf(by)} took you down.`);
    else cb.onToast(`${nameOf(by)} took ${nameOf(id)} down.`);
  };

  const onSpawn = (id: number, x: number, z: number) => {
    const f = fighters().find((b) => b.id === id);
    if (!f) return;
    f.alive = true;
    f.hp = MAX_HP;
    rosterDirty = true;
    if (id === me.id) {
      player.x = x;
      player.z = z;
      player.feet = groundAt(x, z);
      player.vy = 0;
      player.yaw = Math.atan2(x, z);
      downBy = null;
      return;
    }
    const r = remotes.get(id);
    if (r) {
      r.seen = false;
      setPose(r, x, groundAt(x, z), z, Math.atan2(x, z), 0, r.char);
      r.avatar.setDown(false);
      r.avatar.setHp(versus() ? 1 : null);
    }
  };

  const respawn = (b: Fighter) => {
    const a = Math.random() * Math.PI * 2;
    const x = r2(Math.cos(a) * 36);
    const z = r2(Math.sin(a) * 36);
    session?.toAll({ t: "spawn", id: b.id, x, z });
    onSpawn(b.id, x, z);
  };

  /* ── spells crossing the network ── */

  const shareCast = (ids: SkillId[], fz: [CharId, CharId] | null, fs?: number) => {
    if (role === "host") session?.toAll({ t: "cast", by: me.id, ids, fz, fs });
    else if (role === "guest") session?.toHost({ t: "cast", ids, fz, fs });
  };
  const asSlot = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 5 ? v : undefined);

  /** another player's spell: for real on the host, to look at on a guest */
  const castRemote = (r: Remote, ids: SkillId[], fz: [CharId, CharId] | null, fs?: number) => {
    if (!r.alive || !ids.length || t - r.lastCast < 0.1) return;
    r.lastCast = t;
    r.power = fz ? 1.3 : 1;
    aimFrom(r);
    r.avatar.cast();
    withCaster(r, () => {
      const c = lin(CHAR[SKILL[ids[0]].char].hex);
      burst(r.hand.clone(), 14, 1.6, c, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], 0.06, 0.4, 0);
      if (fz && fs !== undefined) {
        later(0.12, () => {
          aimFrom(r);
          castEvolved(fz[0], fz[1], fs, aim());
        });
        return;
      }
      later(0.12, () => {
        aimFrom(r);
        SKILLS[ids[0]](aim());
      });
      if (ids[1])
        later(0.2, () => {
          aimFrom(r);
          SKILLS[ids[1]](aim());
        });
    });
  };

  /* ── trees crossing the network: one 32-bit word per changed cell ── */

  const packTree = (type: number, slot: number, tr: VoxelTree, ids: Iterable<number>) => {
    const list = [...ids];
    const out = new Uint32Array(list.length + 1);
    out[0] = (type << 24) | slot;
    list.forEach((id, i) => {
      out[i + 1] = (id | (tr.kind[id] << 20) | (tr.state[id] << 22) | (tr.scar[id] << 24)) >>> 0;
    });
    return out.buffer;
  };

  const applyTreeBin = (buf: ArrayBuffer) => {
    if (role !== "guest" || buf.byteLength < 4 || buf.byteLength % 4) return;
    const a = new Uint32Array(buf);
    const type = a[0] >>> 24;
    const s = slots[a[0] & 0xffff];
    if (!s) return;
    const tr = s.tree;
    if (type === RESET) tr.resetPristine();
    let shown = 0;
    for (let i = 1; i < a.length; i++) {
      const v = a[i];
      const id = v & 0xfffff;
      if (id >= tr.n) continue;
      const o = id * 3;
      const r = tr.color[o];
      const g = tr.color[o + 1];
      const bl = tr.color[o + 2];
      const gone = tr.applyCell(id, (v >>> 20) & 3, (v >>> 22) & 3, (v >>> 24) & 1);
      // wood the host broke breaks here too
      if (gone && type === DELTA && shown++ < 240)
        debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), rnd(1.6), 1 + Math.random() * 2.5, rnd(1.6), r, g, bl, {
          life: 6,
          size: tr.vs * 0.9,
          grav: tr.orig[id] === BARK ? 16 : 8,
        });
    }
    tr.topCache = Math.max(2, tr.topY());
  };

  const sendLife = (s: Slot) => {
    if (role === "host") session?.toAll({ t: "life", i: slots.indexOf(s), life: s.life });
  };

  /* ── starting, stopping and the messages ── */

  const resetFighters = () => {
    for (const id of [...remotes.keys()]) {
      remotes.get(id)!.avatar.dispose();
      remotes.delete(id);
    }
    self.hp = MAX_HP;
    self.alive = true;
    self.score = 0;
    downBy = null;
  };

  const hostStart = (m: Mode, name: string, send: Sender) => {
    stopNet();
    role = "host";
    mode = m;
    session = send;
    myName = self.name = name;
    me.id = 0;
    for (const s of slots) {
      s.tree.puppet = false;
      s.tree.dirty = new Set();
    }
    cb.onToast(m === "versus" ? "Hosting a versus game. Others on this Wi-Fi can join now." : "Hosting a co-op game. Others on this Wi-Fi can join now.");
  };

  const guestStart = (name: string, send: Sender) => {
    stopNet();
    session = send;
    myName = self.name = name;
    send.toHost({ t: "hi", name, char });
  };

  const stopNet = (reason?: string) => {
    const was = role;
    if (was === "solo" && !session) return;
    role = "solo";
    session = null;
    me.id = 0;
    for (const s of slots) {
      const tr = s.tree;
      tr.puppet = false;
      tr.dirty = null;
      // fire and ice that were waiting on the host carry on by themselves again
      if (was === "guest") {
        for (const id of tr.burning) tr.dur[id] = tr.t[id] + 1 + Math.random() * 3;
        for (const id of tr.frozen) tr.dur[id] = tr.t[id] + 8 + Math.random() * 8;
      }
    }
    resetFighters();
    if (reason) cb.onToast(reason);
  };

  /**
   * The host holds guests to the same rules as itself: each skill only once its cooldown has run
   * (with a little slack for the network), and evolved skills only from one pair at a time, for
   * no longer than an evolution lasts. A guest's evolution meter lives on the guest's own machine,
   * so the host cannot check that it was full.
   */
  const allowed = (r: Remote, id: SkillId, fz: [CharId, CharId] | null, fs: number | undefined) => {
    const evolved = fz && fs !== undefined;
    if (evolved) {
      const key = fusionKey(fz[0], fz[1]);
      if (!r.fusion || t > r.fusion.until) r.fusion = { key, until: t + FUSION_SECS };
      else if (r.fusion.key !== key) return false;
    }
    const slot = evolved ? `${fusionKey(fz[0], fz[1])}:${fs}` : id;
    const cd = evolved ? evolvedSkill(fz[0], fz[1], fs).cooldown : SKILL[id].cooldown;
    if ((r.ready[slot] ?? 0) > t) return false;
    r.ready[slot] = t + cd * 0.8;
    return true;
  };

  const fromGuest = (id: number, m: Record<string, unknown>) => {
    if (role !== "host") return;
    if (m.t === "hi") {
      const r = addRemote(id, asName(m.name), asChar(m.char));
      r.avatar.setHp(versus() ? 1 : null);
      session?.toOne(id, { t: "welcome", you: id, mode });
      slots.forEach((s, i) => session?.binOne(id, packTree(RESET, i, s.tree, s.tree.changedCells())));
      session?.toOne(id, { t: "lives", l: slots.map((s) => s.life) });
      cb.onToast(`${r.name} joined.`);
    } else if (m.t === "pose") {
      const r = remotes.get(id);
      if (r) setPose(r, num(m.x), num(m.f), num(m.z), num(m.yaw), num(m.pitch), asChar(m.char));
    } else if (m.t === "cast") {
      const r = remotes.get(id);
      const ids = asSkills(m.ids);
      const fz = asPair(m.fz);
      const fs = asSlot(m.fs);
      if (r && r.alive && ids.length && allowed(r, ids[0], fz, fs)) {
        castRemote(r, ids, fz, fs);
        session?.toAll({ t: "cast", by: id, ids, fz, fs }, false, id);
      }
    }
  };

  const fromHost = (m: Record<string, unknown>) => {
    if (m.t === "welcome") {
      role = "guest";
      me.id = num(m.you);
      mode = m.mode === "versus" ? "versus" : "coop";
      resetFighters();
      for (const s of slots) {
        s.tree.puppet = true;
        s.tree.dirty = null;
      }
      // start somewhere round the clearing, not on top of the host
      const ang = Math.random() * Math.PI * 2;
      player.x = Math.cos(ang) * 22;
      player.z = Math.sin(ang) * 22;
      player.feet = groundAt(player.x, player.z);
      player.vy = 0;
      player.yaw = Math.atan2(player.x, player.z);
      cb.onToast(mode === "versus" ? "Joined a versus game. Everyone is fair game." : "Joined a co-op game. Take the grove down together.");
      return;
    }
    if (role !== "guest") return;
    switch (m.t) {
      case "lives":
        if (Array.isArray(m.l)) m.l.forEach((l, i) => slots[i] && (slots[i].life = asLife(l)));
        break;
      case "life": {
        const s = slots[num(m.i)];
        if (s) s.life = asLife(m.life);
        break;
      }
      case "roster": {
        if (!Array.isArray(m.players)) break;
        const seen = new Set<number>();
        for (const raw of m.players as Record<string, unknown>[]) {
          const id = num(raw.id);
          const fields = { hp: num(raw.hp), score: num(raw.score), alive: raw.alive !== false };
          if (id === me.id) {
            Object.assign(self, fields);
            continue;
          }
          seen.add(id);
          const r = addRemote(id, asName(raw.name), asChar(raw.char));
          Object.assign(r, fields);
          r.avatar.setHp(versus() ? r.hp / MAX_HP : null);
          r.avatar.setDown(!r.alive);
        }
        for (const id of [...remotes.keys()]) if (!seen.has(id)) removeRemote(id);
        break;
      }
      case "poses":
        if (Array.isArray(m.p))
          for (const e of m.p as unknown[][]) {
            const r = remotes.get(num(e[0]));
            if (r) setPose(r, num(e[1]), num(e[2]), num(e[3]), num(e[4]), num(e[5]), asChar(e[6]));
          }
        break;
      case "cast": {
        const r = remotes.get(num(m.by));
        if (r) castRemote(r, asSkills(m.ids), asPair(m.fz), asSlot(m.fs));
        break;
      }
      case "hit": {
        const id = num(m.id);
        const hp = num(m.hp);
        if (id === me.id) {
          self.hp = hp;
          gotHit();
        } else {
          const r = remotes.get(id);
          if (r) {
            r.hp = hp;
            r.avatar.setHp(hp / MAX_HP);
          }
        }
        break;
      }
      case "down":
        onDown(num(m.id), num(m.by));
        break;
      case "spawn":
        onSpawn(num(m.id), num(m.x), num(m.z));
        break;
    }
  };

  /** every frame: other players glide to their latest pose; a few times a second, state is sent */
  const netTick = (dt: number) => {
    if (role === "solo") return;
    self.char = char;
    const k = 1 - Math.exp(-dt * 12);
    for (const r of remotes.values()) {
      r.x += (r.tx - r.x) * k;
      r.feet += (r.tf - r.feet) * k;
      r.z += (r.tz - r.z) * k;
      r.yaw += Math.atan2(Math.sin(r.tyaw - r.yaw), Math.cos(r.tyaw - r.yaw)) * k;
      r.pitch += (r.tpitch - r.pitch) * k;
      aimFrom(r);
      r.avatar.group.position.set(r.x, r.feet, r.z);
      r.avatar.group.rotation.y = r.yaw;
      r.avatar.update(dt);
    }
    if (role === "host" && versus()) for (const b of fighters()) if (!b.alive && t >= b.respawnAt) respawn(b);

    netTimer -= dt;
    if (netTimer > 0) return;
    netTimer = 1 / 15;
    if (role === "host") {
      slots.forEach((s, i) => {
        const d = s.tree.dirty;
        if (d && d.size) {
          session?.binAll(packTree(DELTA, i, s.tree, d));
          d.clear();
        }
      });
      const poses = [[me.id, r2(player.x), r2(player.feet), r2(player.z), r2(player.yaw), r2(player.pitch), char]];
      for (const r of remotes.values()) poses.push([r.id, r2(r.tx), r2(r.tf), r2(r.tz), r2(r.tyaw), r2(r.tpitch), r.char]);
      session?.toAll({ t: "poses", p: poses }, true);
      rosterTimer -= 1 / 15;
      if (rosterDirty || rosterTimer <= 0) {
        rosterTimer = 1;
        rosterDirty = false;
        session?.toAll({
          t: "roster",
          players: fighters().map((b) => ({ id: b.id, name: b.name, char: b.char, hp: Math.round(b.hp), score: b.score, alive: b.alive })),
        });
      }
    } else if (role === "guest") {
      session?.toHost({ t: "pose", x: r2(player.x), f: r2(player.feet), z: r2(player.z), yaw: r2(player.yaw), pitch: r2(player.pitch), char }, true);
    }
  };

  const netHud = (): NetHud | null => {
    if (role === "solo") return null;
    return {
      role,
      mode,
      players: fighters().map((b) => ({
        id: b.id,
        name: b.id === me.id ? myName : b.name,
        char: b.id === me.id ? char : b.char,
        hp: Math.round(b.hp),
        score: b.score,
        alive: b.alive,
        me: b.id === me.id,
      })),
      down: !self.alive ? { by: downBy ?? "", left: Math.max(0, downUntil - t) } : null,
    };
  };


  const api = {
    cast(id: SkillId) {
      if (role !== "solo" && !self.alive) return false;
      if (t < ready[id]) return false;
      const sk = SKILL[id];
      ready[id] = t + sk.cooldown;
      stats.casts++;
      if (sk.char !== char && !fusion) setCharacter(sk.char);
      cb.onCast(id);
      const hex = CHAR[sk.char].hex;
      sfx.unlock();
      sfx.cast(hex);
      arms.cast(sk.slot, hex, HOLD[id] ?? 0);
      const h = handWorld(new THREE.Vector3());
      const c = lin(hex);
      burst(h, 14, 1.6, c, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], 0.06, 0.4, 0);
      later(0.12, () => SKILLS[id](aim()));
      shareCast([id], null);
      return true;
    },
    setCharacter(id: CharId, up?: boolean) {
      if (id === char) return;
      setCharacter(id);
      if (up !== undefined && !fusion) arms.sign(up);
      sfx.cast(CHAR[id].hex);
    },
    /** fuse two characters, if the meter is full */
    evolve(a: CharId, b: CharId) {
      if (fusion || meter < 1 || a === b) return false;
      fusion = { a, b, until: t + FUSION_SECS };
      meter = 0;
      meterAnnounced = false;
      fusedReady.fill(0);
      arms.setFusion(a, b);
      evolveFx(a, b);
      return true;
    },
    /** while fused, a slot fires both characters' skills */
    castFused(slot: number) {
      if (!fusion || t < fusedReady[slot]) return false;
      if (role !== "solo" && !self.alive) return false;
      const pair: [CharId, CharId] = [fusion.a, fusion.b];
      const sa = CHAR[fusion.a].skills[slot];
      const sb = CHAR[fusion.b].skills[slot];
      fusedReady[slot] = t + evolvedSkill(fusion.a, fusion.b, slot).cooldown;
      stats.casts++;
      cb.onCast(sa.id, sb.id);
      sfx.unlock();
      sfx.cast(CHAR[fusion.a].hex);
      arms.cast(slot, CHAR[fusion.a].hex, Math.max(HOLD[sa.id] ?? 0, HOLD[sb.id] ?? 0), CHAR[fusion.b].hex);
      for (const [c, off] of [
        [fusion.a, 0.16],
        [fusion.b, -0.16],
      ] as const) {
        const h = camera.localToWorld(new THREE.Vector3(off, -0.1, -0.8));
        const col = lin(CHAR[c].hex);
        burst(h, 14, 1.6, col, [col[0] * 0.3, col[1] * 0.3, col[2] * 0.3], 0.06, 0.4, 0);
      }
      later(0.12, () => castEvolved(pair[0], pair[1], slot, aim()));
      shareCast([sa.id, sb.id], pair, slot);
      return true;
    },
    get fused() {
      return fusion;
    },
    jump() {
      jumpQueued = true;
    },
    lock() {
      sfx.unlock();
      const req = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      req?.catch?.(() => {});
    },
    unlockAudio() {
      sfx.unlock();
    },
    setMuted(m: boolean) {
      sfx.setMuted(m);
    },
    setDusk(d: boolean) {
      world.setPalette(d);
      const fog = (scene.fog as THREE.Fog).color;
      glowFx.uniforms.uFogColor.value.copy(fog);
      smokeFx.uniforms.uFogColor.value.copy(fog);
      glowFx.uniforms.uNear.value = smokeFx.uniforms.uNear.value = 70;
      glowFx.uniforms.uFar.value = smokeFx.uniforms.uFar.value = 300;
      arms.setLight(d ? 0x6aa69d : 0xd4ece6, d ? 0x4a2c18 : 0x8a5a36, d ? 1.05 : 1.25);
    },
    /** the shared-game side, driven by the lobby (net.ts) */
    net: {
      hostStart,
      guestStart,
      stop: stopNet,
      guestLeft: removeRemote,
      fromGuest,
      fromHost,
      fromHostBin: applyTreeBin,
      setName(name: string) {
        myName = name;
        self.name = name;
      },
    },
    destroy() {},
  };

  /* ── input ── */

  const typing = (e: Event) => {
    const el = e.target as HTMLElement | null;
    return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (typing(e)) return;
    keys.add(e.code);
    const m = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
    if (m && !e.repeat) cb.onKeySlot(Number(m[1]) - 1);
    if (!e.repeat && e.code === "KeyQ") cb.onKeySwitch(-1);
    if (!e.repeat && e.code === "KeyE") cb.onKeySwitch(1);
    if (!e.repeat && e.code === "KeyF") cb.onKeyEvolve();
    if (e.code === "Space") {
      if (!e.repeat) jumpQueued = true;
      if (locked || document.activeElement === document.body) e.preventDefault();
    }
    if (locked && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  const onBlur = () => keys.clear();
  const onMouseMove = (e: MouseEvent) => {
    if (!locked) return;
    player.yaw -= e.movementX * 0.0022;
    player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - e.movementY * 0.0022));
  };
  const onLockChange = () => {
    locked = document.pointerLockElement === canvas;
    if (!locked) keys.clear();
    cb.onLock(locked);
  };
  const onPointerDown = (e: PointerEvent) => {
    sfx.unlock();
    if (e.pointerType === "mouse") {
      if (!locked) api.lock();
      return;
    }
    const r = canvas.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.45 && !joy) {
      joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    } else if (!look) {
      look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* the pointer may already be gone */
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (joy && e.pointerId === joy.id) {
      joy.x = e.clientX;
      joy.y = e.clientY;
    } else if (look && e.pointerId === look.id) {
      player.yaw -= (e.clientX - look.x) * 0.006;
      player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - (e.clientY - look.y) * 0.006));
      look.x = e.clientX;
      look.y = e.clientY;
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    if (joy && e.pointerId === joy.id) joy = null;
    if (look && e.pointerId === look.id) look = null;
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("pointerlockchange", onLockChange);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  /* ── sizing ── */

  const resize = () => {
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    arms.resize(w / h, camera.fov);
    const scale = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    glowFx.uniforms.uScale.value = scale;
    smokeFx.uniforms.uScale.value = scale;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  resize();
  api.setDusk(false);

  /* ── walking, jumping and bumping into wood ── */

  const R = 0.32;
  const solidAt = (x: number, y: number, z: number) => hitAt(x, y, z) !== null;
  /** blocked if any wood sits between knee and head height at this spot */
  const blocked = (x: number, z: number, feet: number) => {
    for (const h of [0.65, 1.1, 1.6])
      for (const [dx, dz] of [
        [R, 0],
        [-R, 0],
        [0, R],
        [0, -R],
        [0, 0],
      ])
        if (solidAt(x + dx, feet + h, z + dz)) return true;
    return false;
  };
  /** the highest thing to stand on under a point: ground, or a root or stump within stepping reach */
  const standAt = (x: number, z: number, feet: number) => {
    let h = groundAt(x, z);
    for (const s of slots) {
      const tr = s.tree;
      if (x < tr.minX || x > tr.maxX || z < tr.minZ || z > tr.maxZ) continue;
      const i = Math.floor((x - tr.gx0) / tr.vs);
      const k = Math.floor((z - tr.gz0) / tr.vs);
      for (let j = Math.min(tr.gh - 1, Math.floor((feet + 0.6) / tr.vs)); j >= 0; j--)
        if (tr.atCell(i, j, k) >= 0) {
          h = Math.max(h, (j + 1) * tr.vs);
          break;
        }
    }
    return h;
  };

  const movePlayer = (dt: number) => {
    let f = 0;
    let s = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) s += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) s -= 1;
    if (joy) {
      s += Math.max(-1, Math.min(1, (joy.x - joy.x0) / 55));
      f -= Math.max(-1, Math.min(1, (joy.y - joy.y0) / 55));
    }
    // down in versus: no walking until you are back
    if (role !== "solo" && !self.alive) {
      f = 0;
      s = 0;
    }
    const len = Math.hypot(f, s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 9 : 5;
    const sy = Math.sin(player.yaw);
    const cy = Math.cos(player.yaw);
    const tx = (-sy * f + cy * s) * speed;
    const tz = (-cy * f - sy * s) * speed;
    const k = 1 - Math.exp(-dt * (player.grounded ? 10 : 3));
    player.vx += (tx - player.vx) * k;
    player.vz += (tz - player.vz) * k;

    // move one axis at a time so you slide along trunks
    const nx = player.x + player.vx * dt;
    if (!blocked(nx, player.z, player.feet)) player.x = nx;
    else player.vx = 0;
    const nz = player.z + player.vz * dt;
    if (!blocked(player.x, nz, player.feet)) player.z = nz;
    else player.vz = 0;

    const r = Math.hypot(player.x, player.z);
    if (r > CLEARING) {
      player.x *= CLEARING / r;
      player.z *= CLEARING / r;
    }
    for (const c of world.colliders) {
      const dx = player.x - c.x;
      const dz = player.z - c.z;
      const d = Math.hypot(dx, dz);
      const rad = c.r + 0.35;
      if (d < rad && d > 1e-4 && player.feet < 1.4) {
        player.x = c.x + (dx / d) * rad;
        player.z = c.z + (dz / d) * rad;
      }
    }

    // jumping and falling
    const floor = standAt(player.x, player.z, player.feet);
    if (jumpQueued && player.grounded) {
      player.vy = 7.2;
      player.grounded = false;
    }
    jumpQueued = false;
    if (!player.grounded || player.feet > floor + 0.05) {
      player.grounded = false;
      player.vy -= 22 * dt;
      player.feet += player.vy * dt;
      if (player.vy > 0 && solidAt(player.x, player.feet + 1.8, player.z)) player.vy = 0;
      if (player.feet <= floor) {
        player.feet = floor;
        player.vy = 0;
        player.grounded = true;
      }
    } else {
      // step up onto roots smoothly
      player.feet += (floor - player.feet) * Math.min(1, dt * 18);
    }

    const sp = Math.hypot(player.vx, player.vz);
    if (player.grounded) player.bob += sp * dt * 1.9;
    const bobK = player.grounded ? Math.min(1, sp / 4) : 0;
    camera.position.set(player.x, player.feet + EYE + Math.sin(player.bob * 2) * 0.04 * bobK, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    if (t < quakeUntil) shake = Math.max(shake, 0.55);
    if (shake > 0.001) {
      camera.position.x += rnd(shake * 0.18);
      camera.position.y += rnd(shake * 0.14);
      camera.position.z += rnd(shake * 0.18);
      camera.rotation.z = rnd(shake * 0.02);
      shake *= Math.exp(-dt * 5);
    }
    camera.updateMatrixWorld();
  };

  let hudTimer = 0;
  let lifeTimer = 0;
  let leafTimer = 0;
  let target: TargetInfo | null = null;
  const lastAlive = slots.map((s) => s.tree.alive);
  let last = performance.now();
  let raf = 0;

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    movePlayer(dt);

    for (let i = timers.length - 1; i >= 0; i--)
      if (timers[i].at <= t) {
        const fn = timers[i].fn;
        timers.splice(i, 1);
        fn();
      }
    for (let i = channels.length - 1; i >= 0; i--) {
      const c = channels[i];
      while (c.next <= t && c.next <= c.until) {
        c.tick();
        c.next += c.every;
      }
      if (t > c.until) channels.splice(i, 1);
    }

    // projectiles
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      cur = b.by ?? me;
      b.age += dt;
      b.vel.y -= b.grav * dt;
      const steps = Math.max(1, Math.ceil((b.vel.length() * dt) / 0.12));
      let done = false;
      let hit: Hit | null = null;
      for (let s = 0; s < steps; s++) {
        b.pos.addScaledVector(b.vel, dt / steps);
        if (b.pierce) {
          b.bore?.(b.pos, dt / steps);
          if (b.pos.y <= groundAt(b.pos.x, b.pos.z) + 0.3) {
            done = true;
            break;
          }
          continue;
        }
        hit = hitAt(b.pos.x, b.pos.y, b.pos.z);
        if (hit) {
          done = true;
          break;
        }
        if (bodyAt(b.pos, (b.by ?? me).id)) {
          done = true;
          break;
        }
        if (b.pos.y <= groundAt(b.pos.x, b.pos.z) + 0.05 || (!b.grav && b.pos.distanceToSquared(b.target) < 0.06)) {
          done = true;
          break;
        }
      }
      b.obj.position.copy(b.pos);
      if (b.spinAxis === "y") b.obj.rotation.y += b.spin * dt;
      else {
        b.obj.rotation.x += b.spin * dt;
        b.obj.rotation.y += b.spin * 0.7 * dt;
      }
      if (b.light) b.light.l.position.copy(b.pos);
      b.trail(b.pos);
      if (done || b.age > (b.maxAge ?? 5)) {
        if (done || b.pierce) b.hit(b.pos.clone(), hit);
        b.obj.removeFromParent();
        if (b.light) {
          b.light.busy = false;
          b.light.l.intensity = 0;
        }
        bolts.splice(i, 1);
      }
    }

    cur = me;

    // black hole and singularity
    if (hole.on && hole.obj) {
      cur = holeBy;
      hole.t += dt;
      const grow = Math.min(1, hole.t / 1.1);
      const r = hole.R * (1 - Math.pow(1 - grow, 3));
      const p = tmp.set(hole.x, hole.y, hole.z);
      if (hole.t < hole.life) {
        hurt(p, r, 30 * dt);
        for (const s of near(p, r)) {
          if (s.tree.puppet) continue;
          const eaten: number[] = [];
          s.tree.sphere(p, r, (id) => eaten.push(id));
          const size = s.tree.vs * 0.92;
          for (const id of eaten) {
            const o = id * 3;
            debris.spawn(s.tree.wx(id), s.tree.wy(id), s.tree.wz(id), rnd(2), rnd(2), rnd(2), s.tree.color[o], s.tree.color[o + 1], s.tree.color[o + 2], {
              pulled: hole.orbit ? 2 : 1,
              life: 3,
              size,
              glow: 0.2,
            });
            s.tree.removeCell(id);
          }
        }
        for (let i = 0; i < 6; i++) {
          tmp2.set(rnd(), rnd(), rnd()).normalize();
          const rr = r * 1.4 + 0.5;
          glowFx.emit(p.x + tmp2.x * rr, p.y + tmp2.y * rr, p.z + tmp2.z * rr, -tmp2.x * rr * 1.6, -tmp2.y * rr * 1.6, -tmp2.z * rr * 1.6, {
            life: 0.55,
            size: 0.14,
            c0: LILAC,
            c1: [0.05, 0.02, 0.12],
            drag: 0,
          });
        }
        hole.obj.scale.setScalar(Math.max(0.05, r * (hole.orbit ? 0.25 : 0.42)));
      } else {
        const k = Math.min(1, (hole.t - hole.life) / 0.25);
        hole.obj.scale.setScalar(Math.max(0.01, hole.R * 0.42 * (1 - k)));
        if (k >= 1) closeHole();
      }
      if (hole.obj) {
        hole.obj.rotation.x += dt * 1.3;
        hole.obj.rotation.y += dt * 2.1;
        hole.obj.children[2]?.rotation.set(t * -1.7, t * 0.9, 0);
      }
    }

    cur = me;

    // tornadoes wander toward their target, ripping up whatever they cross
    for (let i = tornadoes.length - 1; i >= 0; i--) {
      const tw = tornadoes[i];
      cur = tw.by ?? me;
      tw.t += dt;
      const dx = tw.tx - tw.x;
      const dz = tw.tz - tw.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.5) {
        tw.tx = tw.x + rnd(9);
        tw.tz = tw.z + rnd(9);
      } else {
        tw.x += (dx / d) * 3.2 * dt;
        tw.z += (dz / d) * 3.2 * dt;
      }
      const grow = Math.min(1, tw.t / 0.6, (tw.life - tw.t) / 0.6);
      tw.obj.position.set(tw.x, groundAt(tw.x, tw.z), tw.z);
      tw.obj.scale.setScalar(Math.max(0.01, grow));
      tw.obj.children.forEach((c, j) => {
        c.rotation.y = tw.t * (5 - j * 0.15);
        c.position.x = Math.sin(tw.t * 2 + j * 0.5) * 0.25 * j * 0.1;
      });
      debris.swirl(tw.x, tw.z, 5, 34, 26, dt);
      for (let k = 0; k < 4; k++) {
        const ang = Math.random() * Math.PI * 2;
        const y = Math.random() * 9;
        const r = 0.8 + y * 0.3;
        smokeFx.emit(tw.x + Math.cos(ang) * r, y, tw.z + Math.sin(ang) * r, -Math.sin(ang) * 6, 3, Math.cos(ang) * 6, {
          life: 0.8,
          size: 0.4,
          grow: 1.5,
          c0: [0.75, 0.75, 0.7],
          alpha: 0.35,
          drag: 0.5,
        });
      }
      tw.tick += dt;
      if (tw.tick > 0.1) {
        tw.tick = 0;
        hurt(new THREE.Vector3(tw.x, groundAt(tw.x, tw.z) + 1, tw.z), 2.6, 2.4);
        tw.fx?.(new THREE.Vector3(tw.x, groundAt(tw.x, tw.z) + 1.5 + Math.random() * 4, tw.z));
        const pw = power();
        for (let y = 0.8; y < 10; y += 1.8) {
          const c = new THREE.Vector3(tw.x, y, tw.z);
          const r = (1.4 + y * 0.18) * pw;
          for (const sl of near(c, r)) {
            if (sl.tree.puppet) continue;
            const tr = sl.tree;
            const ids: number[] = [];
            tr.sphere(c, r, (id) => {
              const bark = tr.orig[id] === BARK;
              if (bark && tr.wy(id) < 2) return;
              if (Math.random() < (bark ? 0.012 : 0.3)) ids.push(id);
            });
            for (const id of ids) {
              const o = id * 3;
              const ang = Math.atan2(tr.wz(id) - tw.z, tr.wx(id) - tw.x);
              debris.spawn(tr.wx(id), tr.wy(id), tr.wz(id), -Math.sin(ang) * 9, 6 + Math.random() * 4, Math.cos(ang) * 9, tr.color[o], tr.color[o + 1], tr.color[o + 2], {
                life: 9,
                size: tr.vs * 0.85,
                grav: tr.orig[id] === BARK ? 14 : 6,
                drag: 0.8,
                float: 1,
                glow: tr.glow[id],
                spin: 10,
              });
              tr.removeCell(id);
            }
            tr.shake(tw.x - player.x, tw.z - player.z, 0.02);
          }
        }
      }
      if (tw.t >= tw.life) {
        tw.obj.removeFromParent();
        tornadoes.splice(i, 1);
      }
    }

    cur = me;

    // tidal waves rolling through the grove
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      cur = w.by ?? me;
      w.s += 15 * dt;
      w.obj.position.copy(w.o).addScaledVector(w.dir, w.s);
      // rises as it leaves your feet, sinks at the end, so it never hides the view for long
      w.obj.scale.y = Math.max(0.05, Math.min(1, (w.s - 1) / 6, (50 - w.s) / 8));
      w.obj.children.forEach((c, j) => {
        c.position.y = (c.userData.y as number) + Math.sin(t * 6 + Math.floor(j / 2) * 0.7) * 0.15;
      });
      const front = w.obj.position;
      hurt(front.clone().setY(groundAt(front.x, front.z) + 1), 5, 30 * dt);
      for (let j = 0; j < 4; j++)
        smokeFx.emit(front.x + rnd(13) * -w.dir.z, 4 + Math.random(), front.z + rnd(13) * w.dir.x, w.dir.x * 15 + rnd(2), 3, w.dir.z * 15 + rnd(2), {
          life: 0.8,
          size: 0.3,
          c0: [0.9, 0.95, 1],
          alpha: 0.7,
          grav: 9,
        });
      debris.impulse(front.x, 0, front.z, 4, 14 * dt * 8, w.dir);
      for (const s of slots) {
        if (w.hit.has(s)) continue;
        const tr = s.tree;
        const rx = tr.ox - w.o.x;
        const rz = tr.oz - w.o.z;
        const along = rx * w.dir.x + rz * w.dir.z;
        const lateral = Math.abs(rx * -w.dir.z + rz * w.dir.x);
        if (along > w.s || lateral > 13 + tr.trunkRadius) continue;
        w.hit.add(s);
        const push = w.dir.clone().multiplyScalar(9).setY(2);
        const centre = new THREE.Vector3(tr.ox, tr.maxY / 2, tr.oz);
        fling(tr, tr.strip(w.dir.x, w.dir.z, s.elder ? 2500 : 900, 0.55), centre, 2, tr.maxY, push);
        tr.extinguish(centre, tr.maxY);
        for (let c = 0; c < (s.elder ? 6 : 3); c++) {
          const hitP = new THREE.Vector3(tr.ox - w.dir.x * tr.trunkRadius * 0.8 + rnd(1), 0.6 + Math.random() * 2, tr.oz - w.dir.z * tr.trunkRadius * 0.8 + rnd(1));
          fling(tr, tr.blast(hitP, s.elder ? 0.9 : 0.6), hitP, 6, 1, push);
        }
        tr.shake(w.dir.x, w.dir.z, 0.25);
        sfx.splash();
      }
      if (w.s > 50) {
        w.obj.removeFromParent();
        waves.splice(i, 1);
      }
    }

    cur = me;

    // trees: simulate, let loose pieces fall, die and grow back
    let burningTotal = 0;
    let frozenTotal = 0;
    let hottest: VoxelTree | null = null;
    for (const s of slots) {
      const tr = s.tree;
      tr.windBoost = 1 + wind.length() / 3;
      tr.update(dt, s.elder ? 90 : 40);
      burningTotal += tr.burning.size;
      frozenTotal += tr.frozen.size;
      if (tr.burning.size && (!hottest || tr.burning.size > hottest.burning.size)) hottest = tr;
      s.structT += dt;
      if (!tr.puppet && tr.structureDirty && s.structT > (s.elder ? 0.18 : 0.12)) {
        s.structT = 0;
        for (const g of tr.findLoose()) {
          if (g.length >= 60) fell(tr, g);
          else crumble(tr, g);
        }
      }
      // regrowing sparkles, so you can see it coming back
      for (const id of tr.sprouted)
        if (Math.random() < 0.35)
          glowFx.emit(tr.wx(id), tr.wy(id), tr.wz(id), rnd(0.3), 0.8 + Math.random(), rnd(0.3), {
            life: 0.9,
            size: s.elder ? 0.3 : 0.18,
            c0: [0.65, 1, 0.6],
            c1: [0.1, 0.5, 0.2],
            drag: 0.8,
          });
    }

    lifeTimer -= dt;
    // a guest's trees live and die by the host's word
    if (lifeTimer <= 0 && role !== "guest") {
      lifeTimer = 0.25;
      for (const s of slots) {
        const tr = s.tree;
        if (s.life === "alive" && tr.integrity < tr.sp.deathAt) {
          s.life = "dead";
          sendLife(s);
          s.respawnAt = t + 1 + Math.random() * 4;
          stats.felled++;
          if (s.elder) cb.onToast("The Elder Tree is down. Watch it grow back.");
          else if (stats.felled === 1) cb.onToast("Felled! Trees grow back after a few seconds.");
        } else if (s.life === "dead" && t >= s.respawnAt) {
          tr.regrow(tr.sp.regrowSecs);
          s.life = "regrowing";
          sendLife(s);
          const base = new THREE.Vector3(tr.ox, 0.3, tr.oz);
          burst(base, s.elder ? 120 : 40, s.elder ? 6 : 3, [0.65, 1, 0.6], [0.1, 0.5, 0.2], s.elder ? 0.35 : 0.2, 1.4, -1);
          sfx.regrow();
        } else if (s.life === "regrowing" && !tr.regrowing) {
          s.life = "alive";
          sendLife(s);
        }
        tr.topCache = Math.max(2, tr.topY());
      }
    }

    for (let i = chunks.length - 1; i >= 0; i--) {
      if (chunks[i].update(dt, groundAt)) {
        landChunk(chunks[i]);
        chunks.splice(i, 1);
      }
    }

    if (windHold > 0) windHold -= dt;
    else wind.multiplyScalar(Math.exp(-dt * 0.8));

    debris.update(dt, groundAt, wind, hole, (x, y, z) => {
      if (Math.random() < 0.3)
        glowFx.emit(x, y, z, rnd(0.5), rnd(0.5), rnd(0.5), { life: 0.3, size: 0.1, c0: LILAC, c1: [0, 0, 0], drag: 1 });
    });

    // a leaf drifts down now and then
    leafTimer -= dt;
    if (leafTimer <= 0) {
      leafTimer = 0.15 + Math.random() * 0.4;
      const tr = slots[(Math.random() * slots.length) | 0].tree;
      const id = (Math.random() * tr.n) | 0;
      if (tr.kind[id] === LEAF && tr.state[id] === 0) {
        const o = id * 3;
        smokeFx.emit(tr.wx(id), tr.wy(id) - 0.2, tr.wz(id), rnd(0.4), -0.4, rnd(0.4), {
          life: 7,
          size: tr.vs * 0.45,
          c0: [tr.color[o] * 1.6, tr.color[o + 1] * 1.6, tr.color[o + 2] * 1.6].map((v) => Math.min(1, v)) as V3,
          c1: LEAFC,
          alpha: 1,
          grav: 0.25,
          drag: 1.4,
        });
      }
    }

    glowFx.update(dt, wind);
    smokeFx.update(dt, wind);

    for (let i = transient.length - 1; i >= 0; i--) {
      const x = transient[i];
      cur = x.by ?? me;
      x.t += dt;
      const k = Math.min(1, x.t / x.dur);
      x.tick(k, x.obj);
      if (k >= 1) {
        x.end?.();
        x.obj.removeFromParent();
        x.obj.traverse((o) => {
          if (o instanceof THREE.Mesh && !shared.has(o.material as THREE.Material)) (o.material as THREE.Material).dispose();
        });
        transient.splice(i, 1);
      }
    }

    cur = me;

    for (const s of lights) {
      if (!s.busy || !s.flash) continue;
      s.t += dt;
      const k = s.t / s.dur;
      s.l.intensity = s.peak * Math.max(0, 1 - k) * (0.8 + Math.random() * 0.2);
      if (k >= 1) {
        s.busy = false;
        s.l.intensity = 0;
      }
    }

    const hot = hottest as VoxelTree | null;
    if (hot) {
      fireLight.position.set(hot.fireX, hot.fireY + 0.6, hot.fireZ);
      fireLight.intensity = Math.min(600, 40 + hot.burning.size * 0.3) * (0.8 + Math.random() * 0.25);
    } else fireLight.intensity *= Math.exp(-dt * 6);
    sfx.setFire(burningTotal / 1200);

    world.update(t, dt, camera);
    arms.update(dt, t, player.bob);

    slots.forEach((s, i) => {
      if (s.tree.alive < lastAlive[i]) {
        const gone = lastAlive[i] - s.tree.alive;
        stats.cleared += gone;
        if (!fusion) meter = Math.min(1, meter + gone / EVOLVE_VOXELS);
      }
      lastAlive[i] = s.tree.alive;
    });
    if (meter >= 1 && !meterAnnounced && !fusion) {
      meterAnnounced = true;
      cb.onToast("Evolution ready. Press F, click Evolve, or say “evolve” and two names.");
    }
    if (fusion && t >= fusion.until) {
      fusion = null;
      arms.setCharacter(char);
      cb.onToast("The evolution fades.");
    }

    netTick(dt);

    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      const dir = viewDir();
      const p = new THREE.Vector3();
      const hit = raycastAll(camera.position, dir, 90, p);
      const slot = hit?.slot ?? null;
      target = slot
        ? { name: slot.tree.sp.name, integrity: slot.tree.integrity, life: slot.life, elder: slot.elder }
        : null;
      cb.onHud({
        standing: slots.filter((s) => s.life === "alive").length,
        total: slots.length,
        elder: { integrity: elder.tree.integrity, life: elder.life },
        casts: stats.casts,
        cleared: stats.cleared,
        felled: stats.felled,
        burning: burningTotal,
        frozen: frozenTotal,
        cooldown: Object.fromEntries(
          Object.values(SKILL).map((s) => [s.id, Math.max(0, (ready[s.id] - t) / s.cooldown)]),
        ) as Record<SkillId, number>,
        target,
        meter,
        net: netHud(),
        fusion: fusion
          ? {
              a: fusion.a,
              b: fusion.b,
              name: fusionName(fusion.a, fusion.b),
              left: Math.max(0, fusion.until - t),
              cooldown: fusedReady.map((r, slot) => {
                const f = fusion!;
                const cd = evolvedSkill(f.a, f.b, slot).cooldown;
                return Math.max(0, (r - t) / cd);
              }),
            }
          : null,
      });
    }

    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(arms.scene, arms.camera);
  };
  raf = requestAnimationFrame(frame);

  api.destroy = () => {
    stopNet();
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("pointerlockchange", onLockChange);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerUp);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    for (const c of chunks) c.dispose();
    for (const s of slots) s.tree.dispose();
    world.dispose();
    arms.dispose();
    sfx.destroy();
    unit.dispose();
    edges.dispose();
    ringGeo.dispose();
    for (const m of Object.values(mats)) m.dispose();
    scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    renderer.dispose();
  };

  return api;
}

export type GroveApi = ReturnType<typeof createGrove>;
