import * as THREE from "three";
import { buildArms } from "./arms";
import { GroveSfx } from "./audio";
import { Chunk, Debris, Particles } from "./fx";
import { SPELL, SPELLS, type SpellId } from "./spells";
import { BARK, FROZEN, LEAF, VS, VoxelTree } from "./tree";
import { buildWorld, CLEARING, groundAt } from "./world";

/**
 * Spell Grove: walk the clearing in first person and take a voxel tree apart with spells.
 * Casting comes from outside (voice, hand signs, keys); this file owns the world and the rules.
 */

export interface Hud {
  integrity: number;
  casts: number;
  cleared: number;
  felled: number;
  burning: number;
  frozen: number;
  cooldown: Record<SpellId, number>;
}

export interface GroveCallbacks {
  onHud: (h: Hud) => void;
  onToast: (text: string) => void;
  onFlash: (color: string, strength: number) => void;
  onLock: (locked: boolean) => void;
  /** a number key was pressed; return false to ignore it */
  onKeyCast: (id: SpellId) => boolean;
  /** a spell actually went off (it was not cooling down) */
  onCast: (id: SpellId) => void;
}

type V3 = [number, number, number];
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const FIRE0: V3 = [1, 0.6, 0.12];
const FIRE1: V3 = [0.85, 0.06, 0.0];
const SMOKE0: V3 = [0.16, 0.14, 0.13];
const SMOKE1: V3 = [0.42, 0.4, 0.38];
const LILAC: V3 = [0.48, 0.38, 0.85];
const LEAFC: V3 = [0.15, 0.4, 0.2];

export function createGrove(canvas: HTMLCanvasElement, wrap: HTMLElement, cb: GroveCallbacks) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 1200);
  camera.rotation.order = "YXZ";

  const world = buildWorld(scene);
  const glowFx = new Particles(scene, 8000, true);
  const smokeFx = new Particles(scene, 4000, false);
  const debris = new Debris(scene, 9000);
  const sfx = new GroveSfx();
  const arms = buildArms();

  const tree = new VoxelTree(scene, {
    flame(x, y, z, strong) {
      glowFx.emit(x + rnd(0.12), y + 0.1, z + rnd(0.12), rnd(0.35), 1.4 + Math.random() * 1.6, rnd(0.35), {
        life: 0.65,
        size: strong ? 0.55 : 0.42,
        grow: 0.25,
        c0: FIRE0,
        c1: FIRE1,
        grav: -2.4,
        drag: 1.2,
      });
      if (Math.random() < 0.22)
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
    ash(x, y, z) {
      debris.spawn(x, y, z, rnd(0.6), 0.6, rnd(0.6), 0.03, 0.025, 0.02, {
        life: 2.4,
        size: 0.5,
        grav: 2.5,
        drag: 1.6,
        glow: 0.9,
        float: 1,
        spin: 4,
      });
      if (Math.random() < 0.5)
        glowFx.emit(x, y, z, rnd(0.5), 1.5 + Math.random() * 2, rnd(0.5), {
          life: 1.4,
          size: 0.12,
          c0: [1, 0.5, 0.1],
          c1: [0.6, 0.05, 0],
          grav: -0.8,
          drag: 0.6,
        });
    },
    steam(x, y, z) {
      if (Math.random() < 0.5)
        smokeFx.emit(x, y, z, rnd(0.3), 1.6, rnd(0.3), {
          life: 1.4,
          size: 0.4,
          grow: 2.4,
          c0: [0.9, 0.93, 0.95],
          alpha: 0.5,
          grav: -0.8,
          drag: 1,
        });
    },
  });

  /* ── shared projectile parts ── */

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const edges = new THREE.EdgesGeometry(unit);
  const ringGeo = new THREE.RingGeometry(0.85, 1, 48, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const mats = {
    fireCore: new THREE.MeshBasicMaterial({ color: 0xffe2a0 }),
    fire: new THREE.MeshBasicMaterial({ color: 0xff6a1f }),
    ice: new THREE.MeshBasicMaterial({ color: 0xbff0ff }),
    iceCore: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    rock: new THREE.MeshLambertMaterial({ color: 0x3b2f2a }),
    lava: new THREE.MeshBasicMaterial({ color: 0xff8a3d }),
    voidCore: new THREE.MeshBasicMaterial({ color: 0x07070c }),
    voidEdge: new THREE.LineBasicMaterial({ color: 0xb9a4ee }),
    bolt: new THREE.MeshBasicMaterial({ color: 0xfff6c8 }),
    boltGlow: new THREE.MeshBasicMaterial({
      color: 0xffe680,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    ring: new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
  const cube = (m: THREE.Material, s: number | V3, p: V3 = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(unit, m);
    if (typeof s === "number") mesh.scale.setScalar(s);
    else mesh.scale.set(...s);
    mesh.position.set(...p);
    return mesh;
  };

  // a fixed pool of lights, so adding one never recompiles every material
  const lights = Array.from({ length: 5 }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 40, 1.6);
    scene.add(l);
    return { l, busy: false, t: 0, dur: 0, peak: 0, flash: false };
  });
  const fireLight = new THREE.PointLight(0xff7a2a, 0, 36, 1.4);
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

  const player = { x: 0, z: 13.5, yaw: 0, pitch: 0.14, vx: 0, vz: 0, bob: 0 };
  const keys = new Set<string>();
  let locked = false;
  let shake = 0;
  let joy: { id: number; x0: number; y0: number; x: number; y: number } | null = null;
  let look: { id: number; x: number; y: number } | null = null;

  /* ── state ── */

  const ready = Object.fromEntries(SPELLS.map((s) => [s.id, 0])) as Record<SpellId, number>;
  const stats = { casts: 0, cleared: 0, felled: 0 };
  let lastAlive = tree.alive;
  let treeTop = tree.topY();
  let topTimer = 0;
  let announcedGone = false;
  let wasRegrowing = false;
  const wind = new THREE.Vector3();
  let windHold = 0;
  const timers: { at: number; fn: () => void }[] = [];
  let t = 0;
  const later = (delay: number, fn: () => void) => timers.push({ at: t + delay, fn });

  interface Bolt {
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    target: THREE.Vector3;
    obj: THREE.Object3D;
    light: (typeof lights)[number] | null;
    age: number;
    spin: number;
    trail: (p: THREE.Vector3, dt: number) => void;
    hit: (p: THREE.Vector3, id: number) => void;
  }
  const bolts: Bolt[] = [];
  const chunks: Chunk[] = [];
  const transient: { obj: THREE.Object3D; t: number; dur: number; tick: (k: number, obj: THREE.Object3D) => void }[] = [];
  const hole = { x: 0, y: 0, z: 0, on: false, t: 0, R: 3.4, obj: null as THREE.Group | null };

  /* ── helpers ── */

  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const fwd = new THREE.Vector3();

  const handWorld = (out: THREE.Vector3) => camera.localToWorld(out.copy(arms.handOffset));

  /** where a spell should land: the voxel under the crosshair, the tree if you're close, else straight ahead */
  const aim = () => {
    const o = camera.position;
    camera.getWorldDirection(fwd);
    const out = new THREE.Vector3();
    if (tree.raycast(o, fwd, 70, out) >= 0) return { point: out, tree: true };
    const h2 = fwd.x * fwd.x + fwd.z * fwd.z;
    if (h2 > 1e-4) {
      const s = -(o.x * fwd.x + o.z * fwd.z) / h2;
      if (s > 0) {
        const miss = Math.hypot(o.x + fwd.x * s, o.z + fwd.z * s);
        const y = o.y + fwd.y * s;
        if (miss < 6.5 && y > -2 && y < treeTop + 4) {
          out.set(0, Math.max(1, Math.min(treeTop - 1, y)), 0);
          // aim at the nearest solid voxel around that height
          const along = tmp.copy(out).sub(o).normalize();
          if (tree.raycast(o, along, 70, tmp2) >= 0) out.copy(tmp2);
          return { point: out, tree: true };
        }
      }
    }
    if (fwd.y < -0.01) {
      const s = -(o.y - 0.01) / fwd.y;
      if (s < 50) return { point: out.copy(o).addScaledVector(fwd, s), tree: false };
    }
    return { point: out.copy(o).addScaledVector(fwd, 45), tree: false };
  };

  const distToPlayer = (p: THREE.Vector3) => Math.hypot(p.x - player.x, p.z - player.z);
  const addShake = (amount: number, p: THREE.Vector3) => {
    shake = Math.min(1.6, shake + amount / (1 + distToPlayer(p) * 0.08));
  };

  const burst = (
    p: THREE.Vector3,
    n: number,
    speed: number,
    c0: V3,
    c1: V3,
    size: number,
    life: number,
    grav = 6,
    additive = true,
  ) => {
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
        alpha: additive ? 1 : 0.55,
      });
    }
  };

  const smokePuff = (p: THREE.Vector3, n: number, spread: number, size = 0.9) => {
    for (let i = 0; i < n; i++)
      smokeFx.emit(p.x + rnd(spread), p.y + rnd(spread * 0.5), p.z + rnd(spread), rnd(1.2), 0.6 + Math.random() * 1.6, rnd(1.2), {
        life: 3,
        size,
        grow: 2.6,
        c0: SMOKE0,
        c1: SMOKE1,
        alpha: 0.5,
        grav: -0.7,
        drag: 0.9,
      });
  };

  const ring = (p: THREE.Vector3, color: number, max: number, dur: number) => {
    const m = mats.ring.clone();
    m.color.setHex(color);
    const mesh = new THREE.Mesh(ringGeo, m);
    mesh.position.set(p.x, Math.max(0.08, groundAt(p.x, p.z) + 0.08), p.z);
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
  const fling = (ids: number[], from: THREE.Vector3, force: number, reach: number) => {
    if (!ids.length) return;
    const budget = Math.min(debris.free, 2600);
    const keep = Math.min(1, budget / ids.length);
    let acc = 0;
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
        tmp.x * sp + rnd(1),
        tmp.y * sp + force * 0.25 * Math.random(),
        tmp.z * sp + rnd(1),
        tree.color[o],
        tree.color[o + 1],
        tree.color[o + 2],
        leafy
          ? { life: 7, grav: 9, drag: 0.9, float: 0.9, glow: tree.glow[id] }
          : { life: 9, grav: 18, drag: 0.12, float: 0.05, glow: tree.glow[id] },
      );
    }
  };

  const crumble = (ids: number[]) => {
    for (const id of ids) {
      const o = id * 3;
      debris.spawn(tree.wx(id), tree.wy(id), tree.wz(id), rnd(1.2), Math.random(), rnd(1.2), tree.color[o], tree.color[o + 1], tree.color[o + 2], {
        life: 7,
        grav: tree.orig[id] === BARK ? 18 : 9,
        drag: tree.orig[id] === BARK ? 0.12 : 0.9,
        float: tree.orig[id] === BARK ? 0.05 : 0.9,
        glow: tree.glow[id],
      });
      tree.removeCell(id);
    }
  };

  /** a piece of tree no longer attached to the ground falls as one body */
  const fell = (ids: number[]) => {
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
      pos.set([x, y, z], i * 3);
      col.set([tree.color[id * 3], tree.color[id * 3 + 1], tree.color[id * 3 + 2]], i * 3);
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
    pivot.set(pivot.x / base, minY * VS, pivot.z / base);
    const away = centre.clone().sub(pivot);
    // when the weight sits right over the cut, fall away from the caster
    if (Math.hypot(away.x, away.z) < 0.4) away.set(pivot.x - player.x, 0, pivot.z - player.z);
    for (const id of ids) tree.removeCell(id);
    let chunk: Chunk | null = null;
    const supported = () => {
      const p = chunk!.group.position;
      if (p.y <= groundAt(p.x, p.z) + 0.15) return true;
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) if (tree.at(p.x + dx * VS, p.y - VS * 0.6, p.z + dz * VS) >= 0) return true;
      return false;
    };
    chunk = new Chunk(scene, pivot, away, pos, col, glo, supported);
    chunks.push(chunk);
    if (ids.length > tree.total * 0.18) {
      stats.felled++;
      sfx.timber();
      cb.onToast(stats.felled === 1 ? "Timber!" : `Timber! That's ${stats.felled} felled.`);
    }
  };

  const landChunk = (c: Chunk) => {
    const n = c.size;
    const budget = debris.free;
    const keep = Math.min(1, budget / n);
    let acc = 0;
    const where = new THREE.Vector3();
    let cnt = 0;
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
        { life: 9, grav: 18, drag: 0.25, float: 0.3, glow: c.glows[i] },
      );
    });
    where.divideScalar(Math.max(1, cnt));
    where.y = 0.3;
    const big = Math.min(1.6, 0.5 + n / 2500);
    sfx.boom(big);
    addShake(0.5 * big, where);
    smokePuff(where, 18 + Math.floor(n / 150), 2.5, 1.1);
    world.startle(where.x, where.z, big * 0.6);
    c.dispose();
  };

  /* ── spells ── */

  const launch = (o: Omit<Bolt, "age" | "light"> & { lightColor?: number; lightI?: number }) => {
    const s = o.lightColor !== undefined ? takeLight() : null;
    if (s) {
      s.busy = true;
      s.flash = false;
      s.l.color.setHex(o.lightColor!);
      s.l.intensity = o.lightI ?? 40;
    }
    scene.add(o.obj);
    bolts.push({ ...o, age: 0, light: s });
  };

  const explode = (
    p: THREE.Vector3,
    o: { r: number; force: number; ignite: number; chance: number; shake: number; boom: number; light: number; color: number; scorch: number },
  ) => {
    const ids = tree.blast(p, o.r);
    fling(ids, p, o.force, o.r);
    if (o.ignite) tree.igniteSphere(p, o.ignite, o.chance);
    flash(p, o.color, o.light, 0.35 + o.boom * 0.2);
    addShake(o.shake, p);
    sfx.boom(o.boom);
    if (o.scorch && p.y < o.r + 1.5) world.scorch(p.x, p.z, o.scorch);
    world.startle(p.x, p.z, o.boom > 1 ? 1 : 0);
    tree.shake(p.x - player.x, p.z - player.z, 0.004 * o.force);
    return ids.length;
  };

  const fireball = (target: THREE.Vector3) => {
    const start = handWorld(new THREE.Vector3());
    const g = new THREE.Group();
    g.add(cube(mats.fireCore, 0.26));
    for (let i = 0; i < 6; i++) g.add(cube(mats.fire, 0.15, [rnd(0.18), rnd(0.18), rnd(0.18)]));
    g.position.copy(start);
    launch({
      pos: start,
      vel: target.clone().sub(start).normalize().multiplyScalar(26),
      target,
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
        explode(p, { r: 0.95, force: 7, ignite: 2.1, chance: 0.9, shake: 0.12, boom: 0.45, light: 220, color: 0xff7a2a, scorch: 1.4 });
        burst(p, 45, 6, FIRE0, FIRE1, 0.22, 0.6);
        smokePuff(p, 6, 0.4, 0.6);
      },
    });
    sfx.whoosh();
  };

  const meteor = (target: THREE.Vector3) => {
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const right = tmp.set(-fwd.z, 0, fwd.x);
    const start = target.clone().addScaledVector(fwd, 10).addScaledVector(right, 14);
    start.y += 44;
    const g = new THREE.Group();
    g.add(cube(mats.rock, [1.3, 1.1, 1.2]));
    g.add(cube(mats.rock, [0.8, 0.8, 0.9], [0.55, 0.35, 0.1]));
    g.add(cube(mats.rock, [0.7, 0.6, 0.7], [-0.5, -0.3, 0.3]));
    g.add(cube(mats.lava, [0.35, 0.35, 1.25], [0.2, -0.3, 0]));
    g.add(cube(mats.lava, [1.32, 0.25, 0.3], [0, 0.2, 0.5]));
    g.add(cube(mats.fireCore, [0.5, 0.5, 0.5], [-0.2, -0.45, -0.45]));
    g.scale.setScalar(1.4);
    g.position.copy(start);
    launch({
      pos: start,
      vel: target.clone().sub(start).normalize().multiplyScalar(36),
      target,
      obj: g,
      spin: 3,
      lightColor: 0xff8a3d,
      lightI: 400,
      trail: (p) => {
        for (let i = 0; i < 7; i++)
          glowFx.emit(p.x + rnd(0.7), p.y + rnd(0.7), p.z + rnd(0.7), rnd(1), rnd(1) + 2, rnd(1), {
            life: 0.7,
            size: 1.0,
            grow: 1.8,
            c0: FIRE0,
            c1: FIRE1,
            drag: 1.4,
          });
        for (let i = 0; i < 2; i++)
          smokeFx.emit(p.x + rnd(0.6), p.y + rnd(0.6), p.z + rnd(0.6), rnd(0.5), 1, rnd(0.5), {
            life: 3.5,
            size: 1.3,
            grow: 2.5,
            c0: [0.1, 0.09, 0.09],
            c1: SMOKE1,
            alpha: 0.6,
            grav: -0.4,
            drag: 1,
          });
      },
      hit: (p) => {
        const n = explode(p, {
          r: 3.3,
          force: 17,
          ignite: 5,
          chance: 0.55,
          shake: 1.1,
          boom: 1.6,
          light: 2500,
          color: 0xff8a3d,
          scorch: 6,
        });
        burst(p, 160, 14, FIRE0, FIRE1, 0.45, 1.1, 8);
        smokePuff(p, 40, 2.4, 1.4);
        ring(p, 0xffb347, 14, 0.7);
        world.scorch(p.x, p.z, 4);
        cb.onFlash("#ffb347", 0.25);
        if (n > 300) world.startle(p.x, p.z, 1.2);
      },
    });
    sfx.whoosh();
    later(0.25, () => sfx.whoosh());
  };

  const lightning = (target: THREE.Vector3) => {
    const top = tree.topNear(target.x, target.z, 3);
    const strike = top >= 0 ? new THREE.Vector3(tree.wx(top), tree.wy(top) + VS / 2, tree.wz(top)) : target.clone();
    if (top < 0) strike.y = groundAt(strike.x, strike.z);
    // a jagged bolt of thin voxels from the sky to the strike point
    const g = new THREE.Group();
    const from = new THREE.Vector3(strike.x + rnd(6), strike.y + 55, strike.z + rnd(6));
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
      const p = from.clone().lerp(strike, k);
      if (i < segs) p.add(tmp.set(rnd(jit), 0, rnd(jit)));
      addSeg(prev, p, 0.12);
      if (i > 3 && i < segs - 2 && Math.random() < 0.35) {
        const fork = p.clone().add(tmp.set(rnd(3), -2 - Math.random() * 3, rnd(3)));
        addSeg(p, fork, 0.06);
      }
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
    // carve a channel straight down
    const removed: number[] = [];
    for (let d = 0; d < 14; d++) {
      const p = strike.clone();
      p.y -= d * VS;
      removed.push(...tree.blast(p, d === 0 ? 1.25 : 0.55));
      if (d % 3 === 0) tree.igniteSphere(p, 1.5, 0.6);
    }
    fling(removed, strike.clone().setY(strike.y - 1.5), 6, 1.5);
    flash(strike, 0xfff2c0, 1800, 0.35);
    burst(strike, 90, 9, [1, 1, 0.85], [1, 0.7, 0.2], 0.18, 0.5, 10);
    smokePuff(strike, 8, 0.6, 0.6);
    addShake(0.4, strike);
    cb.onFlash("#fff6d6", 0.6);
    sfx.thunder();
    world.startle(strike.x, strike.z, 0.6);
    tree.shake(strike.x - player.x, strike.z - player.z, 0.02);
    if (top < 0) world.scorch(strike.x, strike.z, 1.5);
  };

  const frost = (target: THREE.Vector3) => {
    const start = handWorld(new THREE.Vector3());
    const g = new THREE.Group();
    g.add(cube(mats.ice, [0.16, 0.16, 0.7]));
    g.add(cube(mats.iceCore, [0.08, 0.08, 0.9]));
    g.add(cube(mats.ice, [0.28, 0.28, 0.2], [0, 0, 0.15]));
    g.position.copy(start);
    g.lookAt(target);
    launch({
      pos: start,
      vel: target.clone().sub(start).normalize().multiplyScalar(32),
      target,
      obj: g,
      spin: 0,
      lightColor: 0x9fe3ff,
      lightI: 40,
      trail: (p) => {
        for (let i = 0; i < 2; i++)
          smokeFx.emit(p.x + rnd(0.1), p.y + rnd(0.1), p.z + rnd(0.1), rnd(0.3), rnd(0.3), rnd(0.3), {
            life: 0.8,
            size: 0.12,
            c0: [0.85, 0.97, 1],
            alpha: 0.9,
            grav: 1,
            drag: 2,
          });
      },
      hit: (p, id) => {
        if (id >= 0 && tree.state[id] === FROZEN) {
          // ice on ice: the frozen wood shatters
          const ids = tree.blast(p, 1.0);
          fling(ids, p, 8, 1.4);
          sfx.shatter();
          burst(p, 50, 7, [0.9, 0.98, 1], [0.5, 0.8, 1], 0.16, 0.8, 9);
        } else {
          tree.freezeSphere(p, 2.9);
          sfx.frost();
        }
        burst(p, 70, 5, [1, 1, 1], [0.6, 0.85, 1], 0.14, 1.2, 3);
        flash(p, 0x9fe3ff, 160, 0.4);
        tree.shake(p.x - player.x, p.z - player.z, 0.01);
      },
    });
    sfx.whoosh();
  };

  const gust = () => {
    camera.getWorldDirection(fwd);
    const dir = new THREE.Vector3(fwd.x, 0, fwd.z).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let i = 0; i < 110; i++) {
      const s = rnd(5);
      const y = 0.3 + Math.random() * 7;
      smokeFx.emit(
        player.x + side.x * s + dir.x * Math.random() * 2,
        y,
        player.z + side.z * s + dir.z * Math.random() * 2,
        dir.x * (20 + Math.random() * 8),
        0.6,
        dir.z * (20 + Math.random() * 8),
        { life: 1.3, size: 0.22, c0: [0.95, 0.92, 0.85], alpha: 0.55, drag: 0 },
      );
    }
    const delay = Math.max(0.1, Math.hypot(player.x, player.z) / 24 - 0.2);
    later(delay, () => {
      const ids = tree.strip(dir.x, dir.z, 2400);
      for (const id of ids) {
        const o = id * 3;
        debris.spawn(
          tree.wx(id),
          tree.wy(id),
          tree.wz(id),
          dir.x * (6 + Math.random() * 6) + rnd(2),
          1.5 + Math.random() * 3,
          dir.z * (6 + Math.random() * 6) + rnd(2),
          tree.color[o],
          tree.color[o + 1],
          tree.color[o + 2],
          { life: 10, size: 0.8, grav: 4, drag: 1.2, float: 1, glow: tree.glow[id], spin: 9 },
        );
      }
      tree.shake(dir.x, dir.z, 0.06);
      world.startle(0, 0, 0);
    });
    wind.copy(dir).multiplyScalar(9);
    windHold = 3.5;
    sfx.gust();
  };

  const openVoid = (p: THREE.Vector3) => {
    hole.on = true;
    hole.t = 0;
    hole.x = p.x;
    hole.y = p.y;
    hole.z = p.z;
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

  const voidSpell = (target: THREE.Vector3) => {
    const start = handWorld(new THREE.Vector3());
    const g = new THREE.Group();
    g.add(cube(mats.voidCore, 0.3));
    const e = new THREE.LineSegments(edges, mats.voidEdge);
    e.scale.setScalar(0.5);
    g.add(e);
    g.position.copy(start);
    if (hole.on) closeVoid();
    launch({
      pos: start,
      vel: target.clone().sub(start).normalize().multiplyScalar(15),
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
      hit: (p) => openVoid(p),
    });
  };

  const closeVoid = () => {
    if (!hole.on) return;
    hole.on = false;
    const p = new THREE.Vector3(hole.x, hole.y, hole.z);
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

  const regrow = () => {
    const n = tree.regrow();
    world.heal();
    debris.fadeAll(1.4);
    for (const c of chunks) c.dispose();
    chunks.length = 0;
    if (hole.on) closeVoid();
    announcedGone = false;
    sfx.regrow();
    let k = 0;
    const spiral = () => {
      for (let i = 0; i < 10; i++) {
        const a = k * 0.35 + i * 0.63;
        const y = (k * 0.12 + i * 0.4) % (treeTop + 2);
        const r = 5.5 - y * 0.18;
        glowFx.emit(Math.cos(a) * r, y, Math.sin(a) * r, -Math.sin(a) * 2, 2.2, Math.cos(a) * 2, {
          life: 1.2,
          size: 0.2,
          c0: [0.6, 1, 0.65],
          c1: [0.1, 0.5, 0.2],
          drag: 0.5,
        });
      }
      k++;
      if (k < 40) later(0.06, spiral);
    };
    spiral();
    if (!n) cb.onToast("The tree is already whole. Go on, knock it down.");
  };

  const api = {
    cast(id: SpellId) {
      if (t < ready[id]) return false;
      ready[id] = t + SPELL[id].cooldown;
      stats.casts++;
      cb.onCast(id);
      sfx.unlock();
      sfx.cast(SPELL[id].hex);
      arms.cast(id, SPELL[id].hex);
      // the hand burst
      const h = handWorld(new THREE.Vector3());
      const c = new THREE.Color(SPELL[id].hex);
      burst(h, 14, 1.6, [c.r, c.g, c.b], [c.r * 0.3, c.g * 0.3, c.b * 0.3], 0.06, 0.4, 0);
      later(0.12, () => {
        const { point } = aim();
        if (id === "fireball") fireball(point);
        else if (id === "meteor") meteor(point);
        else if (id === "lightning") lightning(point);
        else if (id === "frost") frost(point);
        else if (id === "gust") gust();
        else if (id === "void") voidSpell(point);
        else regrow();
      });
      return true;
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
      arms.setLight(d ? 0x6aa69d : 0xd4ece6, d ? 0x4a2c18 : 0x8a5a36, d ? 1.05 : 1.25);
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
    const s = SPELLS.find((x) => `Digit${x.key}` === e.code || `Numpad${x.key}` === e.code);
    if (s && !e.repeat && cb.onKeyCast(s.id)) api.cast(s.id);
    if (locked && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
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
    canvas.setPointerCapture?.(e.pointerId);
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

  /* ── frame ── */

  const movePlayer = (dt: number) => {
    let f = 0;
    let s = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) s += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) s -= 1;
    if (joy) {
      const jx = (joy.x - joy.x0) / 55;
      const jy = (joy.y - joy.y0) / 55;
      s += Math.max(-1, Math.min(1, jx));
      f -= Math.max(-1, Math.min(1, jy));
    }
    const len = Math.hypot(f, s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 8.5 : 4.6;
    const sy = Math.sin(player.yaw);
    const cy = Math.cos(player.yaw);
    const tx = (-sy * f + cy * s) * speed;
    const tz = (-cy * f - sy * s) * speed;
    const k = 1 - Math.exp(-dt * 10);
    player.vx += (tx - player.vx) * k;
    player.vz += (tz - player.vz) * k;
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    // stay in the clearing, out of the trunk and off the rocks
    const r = Math.hypot(player.x, player.z);
    if (r > CLEARING) {
      player.x *= CLEARING / r;
      player.z *= CLEARING / r;
    }
    const push = (cx: number, cz: number, rad: number) => {
      const dx = player.x - cx;
      const dz = player.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < rad && d > 1e-4) {
        player.x = cx + (dx / d) * rad;
        player.z = cz + (dz / d) * rad;
      }
    };
    push(0, 0, 2.1);
    for (const c of world.colliders) push(c.x, c.z, c.r + 0.35);
    const sp = Math.hypot(player.vx, player.vz);
    player.bob += sp * dt * 1.9;
    const bobK = Math.min(1, sp / 4);
    camera.position.set(player.x, groundAt(player.x, player.z) + 1.7 + Math.sin(player.bob * 2) * 0.04 * bobK, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    if (shake > 0.001) {
      camera.position.x += rnd(shake * 0.18);
      camera.position.y += rnd(shake * 0.14);
      camera.position.z += rnd(shake * 0.18);
      camera.rotation.z = rnd(shake * 0.02);
      shake *= Math.exp(-dt * 5);
    }
    camera.updateMatrixWorld();
  };

  let structTimer = 0;
  let hudTimer = 0;
  let leafTimer = 0;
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

    // projectiles
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.age += dt;
      const steps = Math.max(1, Math.ceil((b.vel.length() * dt) / 0.12));
      let hitAt = -2;
      for (let s = 0; s < steps; s++) {
        b.pos.addScaledVector(b.vel, dt / steps);
        const id = tree.at(b.pos.x, b.pos.y, b.pos.z);
        if (id >= 0) {
          hitAt = id;
          break;
        }
        if (b.pos.y <= groundAt(b.pos.x, b.pos.z) + 0.05 || b.pos.distanceToSquared(b.target) < 0.06) {
          hitAt = -1;
          break;
        }
      }
      b.obj.position.copy(b.pos);
      b.obj.rotation.x += b.spin * dt;
      b.obj.rotation.y += b.spin * 0.7 * dt;
      if (b.light) b.light.l.position.copy(b.pos);
      b.trail(b.pos, dt);
      if (hitAt > -2 || b.age > 4) {
        if (hitAt > -2) b.hit(b.pos.clone(), hitAt);
        b.obj.removeFromParent();
        if (b.light) {
          b.light.busy = false;
          b.light.l.intensity = 0;
        }
        bolts.splice(i, 1);
      }
    }

    // the void eats what it touches, then collapses
    if (hole.on && hole.obj) {
      hole.t += dt;
      const grow = Math.min(1, hole.t / 1.1);
      const r = hole.R * (1 - Math.pow(1 - grow, 3));
      const life = 2.5;
      const p = tmp.set(hole.x, hole.y, hole.z);
      if (hole.t < life) {
        const eaten: number[] = [];
        tree.sphere(p, r, (id) => eaten.push(id));
        for (const id of eaten) {
          const o = id * 3;
          const x = tree.wx(id);
          const y = tree.wy(id);
          const z = tree.wz(id);
          debris.spawn(x, y, z, rnd(2), rnd(2), rnd(2), tree.color[o], tree.color[o + 1], tree.color[o + 2], {
            pulled: true,
            life: 3,
            glow: 0.2,
          });
          tree.removeCell(id);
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
        const s = Math.max(0.05, r * 0.42);
        hole.obj.scale.setScalar(s);
      } else {
        const k = Math.min(1, (hole.t - life) / 0.25);
        hole.obj.scale.setScalar(Math.max(0.01, hole.R * 0.42 * (1 - k)));
        if (k >= 1) closeVoid();
      }
      if (hole.obj) {
        hole.obj.rotation.x += dt * 1.3;
        hole.obj.rotation.y += dt * 2.1;
        hole.obj.children[2]?.rotation.set(t * -1.7, t * 0.9, 0);
      }
    }

    tree.windBoost = 1 + wind.length() / 3;
    tree.update(dt);

    structTimer += dt;
    if (tree.structureDirty && structTimer > 0.12) {
      structTimer = 0;
      for (const g of tree.findLoose()) {
        if (g.length >= 60) fell(g);
        else crumble(g);
      }
    }

    for (let i = chunks.length - 1; i >= 0; i--) {
      if (chunks[i].update(dt, groundAt)) {
        landChunk(chunks[i]);
        chunks.splice(i, 1);
      }
    }

    // wind dies down after a gust
    if (windHold > 0) windHold -= dt;
    else wind.multiplyScalar(Math.exp(-dt * 0.8));

    debris.update(dt, groundAt, wind, hole, (x, y, z) => {
      if (Math.random() < 0.3)
        glowFx.emit(x, y, z, rnd(0.5), rnd(0.5), rnd(0.5), { life: 0.3, size: 0.1, c0: LILAC, c1: [0, 0, 0], drag: 1 });
    });

    // a leaf drifts down now and then while the crown is green
    leafTimer -= dt;
    if (leafTimer <= 0) {
      leafTimer = 0.35 + Math.random() * 0.9;
      const id = (Math.random() * tree.n) | 0;
      if (tree.kind[id] === LEAF && tree.state[id] === 0)
        smokeFx.emit(tree.wx(id), tree.wy(id) - 0.2, tree.wz(id), rnd(0.4), -0.4, rnd(0.4), {
          life: 6,
          size: 0.13,
          c0: LEAFC,
          c1: [0.35, 0.55, 0.25],
          alpha: 1,
          grav: 0.25,
          drag: 1.4,
        });
    }

    glowFx.update(dt, wind);
    smokeFx.update(dt, wind);

    for (let i = transient.length - 1; i >= 0; i--) {
      const x = transient[i];
      x.t += dt;
      const k = Math.min(1, x.t / x.dur);
      x.tick(k, x.obj);
      if (k >= 1) {
        x.obj.removeFromParent();
        x.obj.traverse((o) => {
          if (o instanceof THREE.Mesh && o.material !== mats.bolt && o.material !== mats.boltGlow) (o.material as THREE.Material).dispose();
        });
        transient.splice(i, 1);
      }
    }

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

    const burning = tree.burning.size;
    if (burning) {
      fireLight.position.set(tree.fireX, tree.fireY + 0.6, tree.fireZ);
      fireLight.intensity = Math.min(400, 40 + burning * 0.35) * (0.8 + Math.random() * 0.25);
    } else fireLight.intensity *= Math.exp(-dt * 6);
    sfx.setFire(burning / 900);

    world.update(t, dt, camera);
    arms.update(dt, t, player.bob);

    // bookkeeping
    if (tree.alive < lastAlive) stats.cleared += lastAlive - tree.alive;
    lastAlive = tree.alive;
    topTimer -= dt;
    if (topTimer <= 0) {
      topTimer = 0.5;
      treeTop = Math.max(2, tree.topY());
    }
    const integrity = tree.alive / tree.total;
    if (integrity < 0.04 && !announcedGone && !tree.regrowing) {
      announcedGone = true;
      cb.onToast("Nothing left but roots. Say “regrow” or give a thumbs up.");
    }
    if (wasRegrowing && !tree.regrowing) cb.onToast("Good as new.");
    wasRegrowing = tree.regrowing;

    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      cb.onHud({
        integrity,
        casts: stats.casts,
        cleared: stats.cleared,
        felled: stats.felled,
        burning,
        frozen: tree.frozen.size,
        cooldown: Object.fromEntries(
          SPELLS.map((s) => [s.id, Math.max(0, (ready[s.id] - t) / s.cooldown)]),
        ) as Record<SpellId, number>,
      });
    }

    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(arms.scene, arms.camera);
  };
  raf = requestAnimationFrame(frame);

  api.destroy = () => {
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
    tree.dispose();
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
