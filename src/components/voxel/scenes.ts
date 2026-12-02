import type * as T from "three";
import type { Builder } from "@/components/three/stage";
import {
  C,
  SKIES,
  Vox,
  at,
  ball,
  box,
  carlos,
  carlosDome,
  cyl,
  flower,
  grassTufts,
  hash3,
  island,
  line,
  person,
  pine,
  pot,
  rng,
  sapling,
  stage,
  tree,
  type Bloom,
  type CarlosPose,
  type Kit,
} from "./vox";

/*
 * One voxel diorama per front. Each is a small island seen from three-quarters above, with
 * Carlos somewhere in it, and one thing moving: the job the project does, shown as a mechanism.
 */

/** Carlos at diorama scale, as his own mesh */
function cat(k: Kit, pose: CarlosPose, x: number, y: number, z: number, turn = 0, s = 0.22, extra?: (v: Vox) => void) {
  const v = new Vox();
  carlos(v, pose);
  extra?.(v);
  const m = k.add(v);
  m.scale.setScalar(s);
  m.position.set(x, y, z);
  m.rotation.y = turn;
  return m;
}

const BLOOMS: Bloom[] = ["daisy", "tulip", "lavender", "daisy"];
const PETALS = [C.pink, C.orange, C.cream, C.lilac, C.peach];

/** a strip of mixed flowers */
function bed(v: Vox, x0: number, z0: number, w: number, d: number, seed: number, step = 2) {
  const r = rng(seed);
  for (let x = x0; x < x0 + w; x += step)
    for (let z = z0; z < z0 + d; z += step) {
      if (r() < 0.45) continue;
      flower(v, x, 0, z, BLOOMS[Math.floor(r() * BLOOMS.length)], PETALS[Math.floor(r() * PETALS.length)], 2 + Math.floor(r() * 2));
    }
}

function wateringCan(v: Vox, x: number, y: number, z: number, color = C.tealSoft) {
  box(v, x, y, z, 3, 3, 2, color);
  box(v, x + 3, y + 1, z, 1, 1, 1, color);
  box(v, x + 4, y + 2, z, 1, 1, 1, color);
  box(v, x, y + 3, z, 1, 1, 2, color);
  box(v, x - 1, y + 2, z, 1, 1, 1, color);
}

/* ── ONEix: a greenhouse where a robot hands the conversation to a human ── */

export const buildOneix: Builder = (ctx) => {
  const k = stage(ctx, { dist: 66, target: [0, 5, 0], yaw: 0.55, pitch: 0.46 });
  const v = new Vox();
  const glass = new Vox();
  const glow = new Vox();
  const inside = (x: number, z: number) => x >= -10 && x <= 9 && z >= -9 && z <= 2;
  island(v, { w: 34, d: 30, seed: 4, top: (x, z) => (inside(x, z) ? ((x + z) & 1 ? C.stoneLight : C.cream) : undefined) });

  // frame and glass: back and side walls glazed, the front left open
  const F = C.white;
  for (let x = -10; x <= 9; x++) {
    const post = x === -10 || x === 9 || (x + 10) % 5 === 0;
    for (let y = 0; y <= 10; y++) {
      (post || y === 0 || y === 10 ? v : glass).set(x, y, -9, post || y === 0 || y === 10 ? F : C.glass);
      if (post) v.set(x, y, 2, F);
    }
    v.set(x, 10, 2, F);
  }
  for (let z = -9; z <= 2; z++)
    for (let y = 0; y <= 10; y++)
      for (const x of [-10, 9]) {
        const post = z === -9 || z === 2 || z === -4 || y === 0 || y === 10;
        (post ? v : glass).set(x, y, z, post ? F : C.glass);
      }
  // gabled roof: glass on the back slope, ribs only on the front
  for (let i = 0; i <= 5; i++)
    for (let x = -10; x <= 9; x++) {
      const rib = x === -10 || x === 9 || (x + 10) % 5 === 0;
      (rib ? v : glass).set(x, 11 + i, -9 + i, rib ? F : C.glass);
      if (rib) v.set(x, 11 + i, 2 - i, F);
    }
  for (let x = -10; x <= 9; x++) {
    v.set(x, 17, -4, F);
    v.set(x, 17, -3, F)
  }
  // hanging lamps
  for (const x of [-5, 4]) {
    line(v, x, 16, -3, x, 13, -3, C.greyDark);
    box(v, x - 1, 12, -4, 3, 1, 3, C.tealSoft);
    box(glow, x, 11, -3, 1, 1, 1, 0xffe2a8);
  }
  const lamp = new k.THREE.PointLight(0xffd49a, 40, 30, 1.6);
  lamp.position.set(0, 10, -3);
  k.scene.add(lamp);

  // potting tables along the back
  box(v, -8, 4, -8, 16, 1, 3, C.plank);
  for (const x of [-8, 7]) {
    box(v, x, 0, -8, 1, 4, 1, C.wood);
    box(v, x, 0, -6, 1, 4, 1, C.wood)
  }
  for (let i = 0; i < 5; i++) {
    const x = -7 + i * 3;
    pot(v, x, 5, -7, 1, 1, i % 2 ? C.orange : C.cream);
    flower(v, x, 7, -7, BLOOMS[i % 4], PETALS[(i + 2) % 5], 2);
  }

  // the robot, turned toward the gardener
  const rx = -3;
  const rz = -2;
  box(v, rx - 2, 0, rz - 2, 5, 2, 4, C.steel);
  box(v, rx - 2, 2, rz - 2, 5, 5, 4, C.white);
  box(v, rx + 3, 3, rz - 1, 1, 2, 2, C.teal);
  box(v, rx - 1, 7, rz - 1, 3, 1, 2, C.steel);
  box(v, rx - 3, 4, rz - 1, 1, 3, 2, C.white);
  box(v, rx + 3, 5, rz - 1, 3, 1, 1, C.white);
  const head = new Vox();
  box(head, rx - 2, 8, rz - 2, 5, 4, 4, C.white);
  box(head, rx + 3, 8, rz - 2, 1, 4, 4, C.teal);
  line(head, rx, 12, rz, rx, 13, rz, C.steel);
  const headG = k.pivot(head, rx + 0.5, 8, rz, "solid");
  const eyes = new Vox();
  eyes.set(rx + 4, 10, rz - 1, C.mint);
  eyes.set(rx + 4, 10, rz + 1, C.mint);
  eyes.set(rx, 14, rz, C.orange);
  const eyesM = k.add(eyes, "glow", headG);
  eyesM.position.set(-(rx + 0.5), -8, -rz);
  // the handoff: a glowing flower between the robot's hand and the gardener's
  const bloom = new Vox();
  flower(bloom, rx + 6, 5, rz - 1, "poppy", C.orange, 1);
  const bloomG = k.pivot(bloom, rx + 6, 5, rz - 1, "solid");
  box(glow, rx + 6, 7, rz - 1, 1, 1, 1, 0xffd27a);

  // the gardener, facing the robot
  const g = at(v, 6, 0, -2, 3);
  person(g, { shirt: C.cream, pants: C.tealMid, apron: C.grassDark, cap: C.tealSoft, reach: "right" });
  box(v, 9, 6, 0, 1, 3, 2, C.plank);

  // outside: beds, a can, tufts, and Carlos watching from the path
  bed(v, -15, 5, 12, 6, 11);
  bed(v, 4, 6, 11, 5, 12);
  wateringCan(v, -3, 0, 8);
  grassTufts(v, 90, 32, 28, 5, (x, z) => !inside(x, z));
  pine(v, 13, 0, -11, 10);
  pine(v, -14, 0, -11, 8);
  cat(k, "sitting", -1.5, 0, 9.5, -0.5);

  k.add(v);
  k.add(glass, "glass");
  k.add(glow, "glow");

  k.ticks.push((t) => {
    headG.rotation.z = Math.sin(t * 1.3) * 0.08;
    headG.rotation.y = Math.sin(t * 0.7) * 0.12;
    eyesM.scale.y = (t % 4) < 0.12 ? 0.2 : 1;
    bloomG.position.y = 5 + Math.sin(t * 2) * 0.25;
  });
  return k.api();
};

/* ── KloudTrack: rain on a field, and a weather station reading it ── */

export const buildKloudtrack: Builder = (ctx) => {
  const k = stage(ctx, { sky: SKIES.rain, dist: 68, target: [0, 7, 0], yaw: 0.7, pitch: 0.42 });
  const v = new Vox();
  const glow = new Vox();
  const rows = (z: number) => z >= -9 && z <= 9 && x0(z);
  const x0 = (z: number) => z % 3 === 0;
  island(v, { w: 34, d: 30, seed: 9, top: (x, z) => (x < 3 && rows(z) ? C.soil : undefined) });
  // crop rows
  for (let z = -9; z <= 9; z += 3)
    for (let x = -15; x < 3; x += 2) {
      v.set(x, 0, z, C.grassDark);
      v.set(x, 1, z, hash3(x, 1, z) < 0.5 ? C.grassLight : C.mint);
    }
  // puddles
  for (const [x, z] of [[6, 7], [7, 7], [6, 8], [-4, 11], [-3, 11]]) v.set(x, -1, z, C.water);

  // the station: base, mast, crossarm, solar panel, logger with a light
  const sx = 9;
  const sz = -5;
  box(v, sx - 1, 0, sz - 1, 3, 1, 3, C.stoneLight);
  box(v, sx, 1, sz, 1, 17, 1, C.steel);
  box(v, sx - 3, 13, sz, 7, 1, 1, C.steel);
  for (let i = 0; i < 4; i++) box(v, sx - 2, 7 + i, sz + 1 + i, 5, 1, 1, i === 0 || i === 3 ? C.steel : 0x1f4b5c);
  box(v, sx - 1, 4, sz + 1, 3, 3, 2, C.white);
  glow.set(sx + 1, 5, sz + 3, C.orange);
  // rain gauge
  cyl(v, sx + 3, 13, sz, 1, 2, C.white);
  const cups = new Vox();
  box(cups, sx - 3, 18, sz, 7, 1, 1, C.steel);
  box(cups, sx, 18, sz - 3, 1, 1, 7, C.steel);
  for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) box(cups, sx + dx, 18, sz + dz, 1, 2, 1, C.cream);
  const spin = k.pivot(cups, sx + 0.5, 18, sz + 0.5);

  // signal: rings over the mast
  const rings: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new Vox();
    for (let a = 0; a < 40; a++) {
      const ang = (a / 40) * Math.PI;
      ring.set(Math.round(Math.cos(ang) * 9), Math.round(Math.sin(ang) * 9), 0, C.yellow);
    }
    const mat = new k.THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    const m = new k.THREE.Mesh(ring.geometry(k.THREE, 0), mat);
    m.position.set(sx, 21, sz);
    k.scene.add(m);
    rings.push(m);
  }

  // the cloud and its rain
  const cloud = new Vox();
  const r = rng(3);
  for (let i = 0; i < 6; i++) {
    const cx = -11 + i * 2 + Math.floor(r() * 2);
    ball(cloud, cx, 20 + Math.floor(r() * 2), -2 + Math.floor((r() - 0.5) * 4), 2 + r() * 1.2, (X, Y) => (Y < 20 ? 0xb9c4c0 : C.cloud));
  }
  const cloudG = k.pivot(cloud, 0, 20, 0);
  const N = 70;
  const drops = k.cubes(N, C.water, 0.45);
  const seeds = Array.from({ length: N }, () => [-13 + r() * 13, -5 + r() * 6, r()]);

  pine(v, -13, 0, -12, 11);
  pine(v, -9, 0, -13, 8);
  tree(v, 14, 0, -11, 6, 3, 4);
  grassTufts(v, 70, 32, 28, 8, (x, z) => x >= 3 || !rows(z));
  // Carlos keeping dry under a leaf
  cat(k, "sitting", -12, 0, 10, 0.4);
  box(v, -15, 7, 8, 6, 1, 5, C.grassDark);
  box(v, -13, 0, 10, 1, 7, 1, C.leafDeep);

  k.add(v);
  const led = k.add(glow, "glow");

  k.ticks.push((t) => {
    spin.rotation.y = t * 2.6;
    cloudG.position.x = Math.sin(t * 0.2) * 1.2;
    for (let i = 0; i < N; i++) {
      const [x, z, ph] = seeds[i];
      const y = 18 - (((t * 0.9 + ph) % 1) * 18);
      k.place(drops, i, x + cloudG.position.x, y, z);
    }
    drops.instanceMatrix.needsUpdate = true;
    rings.forEach((m, i) => {
      const p = (t * 0.5 + i / 3) % 1;
      m.scale.setScalar(0.12 + p * 0.4);
      (m.material as T.MeshBasicMaterial).opacity = 1 - p;
    });
    led.visible = t % 1.6 < 0.8;
  });
  return k.api();
};

/* ── Water footprint: terraces, a river, and a jar that measures what it carries ── */

export const buildWater: Builder = (ctx) => {
  const k = stage(ctx, { dist: 70, target: [0, 4, 0], yaw: 0.5, pitch: 0.48 });
  const v = new Vox();
  const river = (z: number) => z >= 6 && z <= 8;
  island(v, { w: 36, d: 30, seed: 6, top: (_x, z) => (river(z) ? null : undefined) });
  // river bed one step down
  for (let x = -18; x < 18; x++)
    for (let z = 6; z <= 8; z++)
      if (v.has(x, -2, z)) {
        v.set(x, -2, z, C.waterDeep);
        v.set(x, -3, z, C.dirt);
      }
  // terraces stepping up toward the back, paddies wet between the rice
  const terrace = (zFrom: number, zTo: number, h: number) => {
    for (let x = -18; x < 18; x++)
      for (let z = zFrom; z <= zTo; z++) {
        if (!v.has(x, -1, z)) continue;
        for (let y = 0; y < h; y++) v.set(x, y, z, y === h - 1 ? ((x + z) % 3 === 0 ? C.grass : C.waterDeep) : C.dirtLight);
      }
    for (let x = -16; x < 17; x += 2)
      for (let z = zFrom + 1; z <= zTo - 1; z += 2) {
        v.set(x, h, z, C.grassLight);
        if (hash3(x, h, z) < 0.5) v.set(x, h + 1, z, C.yellow);
      }
  };
  terrace(-15, -9, 4);
  terrace(-8, -3, 2);
  for (let x = -16; x < 17; x += 2)
    for (let z = -1; z <= 3; z += 2) v.set(x, 0, z, C.grassLight);

  // gauges on the bank: striped posts
  for (const gx of [-9, 5])
    for (let y = 0; y < 7; y++) v.set(gx, y, 5, y % 2 ? C.white : C.teal);

  // the measuring jar
  const jx = 12;
  const jz = 11;
  const jarGlass = new Vox();
  cyl(jarGlass, jx, 1, jz, 2, 8, C.glass, true);
  for (let y = 2; y < 9; y += 2) v.set(jx, y, jz + 3, C.teal);
  cyl(v, jx, 0, jz, 2, 1, C.steel);
  const fill = new Vox();
  cyl(fill, jx, 0, jz, 1, 1, C.water);
  const level = k.pivot(fill, jx, 1, jz);
  // droplets lifted from the river into the jar
  const D = 6;
  const drops = k.cubes(D, C.water, 0.6);

  sapling(v, -15, 0, 1, 3);
  tree(v, -13, 4, -13, 5, 2.6, 2);
  tree(v, 12, 4, -12, 6, 3, 3);
  grassTufts(v, 60, 34, 26, 3, (_x, z) => z > -3 && !river(z));
  // Carlos with a paw at the water's edge
  cat(k, "sitting", -3, 0, 10.5, 0.5);

  k.add(v);
  k.add(jarGlass, "glass");

  k.ticks.push((t) => {
    const p = (Math.sin(t * 0.5) + 1) / 2;
    level.scale.y = 1 + p * 6;
    for (let i = 0; i < D; i++) {
      const q = (t * 0.35 + i / D) % 1;
      const x = -6 + (jx + 6) * q;
      const y = 1 + Math.sin(q * Math.PI) * 12;
      const z = 7 + (jz - 7) * q;
      k.place(drops, i, x, y, z, q > 0.95 ? 0.1 : 1);
    }
    drops.instanceMatrix.needsUpdate = true;
  });
  return k.api();
};

/* ── Akosi Music: flowers that are speakers, and a small stage at dusk ── */

export const buildMusic: Builder = (ctx) => {
  const k = stage(ctx, { sky: SKIES.dusk, dist: 66, target: [0, 6, 0], yaw: 0.45, pitch: 0.4 });
  const v = new Vox();
  const glow = new Vox();
  island(v, { w: 34, d: 30, seed: 12 });
  // the stage
  box(v, -8, 0, -13, 16, 2, 6, C.plank);
  box(v, -8, 2, -13, 16, 10, 1, C.teal);
  box(v, -9, 0, -13, 1, 13, 1, C.cream);
  box(v, 8, 0, -13, 1, 13, 1, C.cream);
  box(v, -9, 12, -13, 18, 1, 1, C.cream);
  for (let x = -8; x < 8; x += 2) glow.set(x, 11, -12, x % 4 === 0 ? 0xffd27a : C.cream);
  box(v, 0, 2, -10, 1, 7, 1, C.steel);
  box(v, -1, 2, -11, 3, 1, 3, C.steel);
  box(v, 0, 9, -10, 1, 2, 1, C.black);
  const spot = new k.THREE.PointLight(0xffc68a, 55, 26, 1.5);
  spot.position.set(0, 10, -8);
  k.scene.add(spot);

  // the field, with speaker flowers standing in it
  bed(v, -15, -4, 30, 17, 21, 4);
  const cones: T.Object3D[] = [];
  const speakers: [number, number, number][] = [[-9, 2, 7], [-1, 4, 2], [8, 3, 6], [11, 1, -3], [-12, 1, -2]];
  for (const [x, z, h] of speakers.map(([x, z, h]) => [x, z, h + 3])) {
    for (let y = 0; y < h; y++) v.set(x, y, z, C.grassDark);
    v.set(x + 1, 1, z, C.grassLight);
    v.set(x - 1, 2, z, C.grassLight);
    box(v, x - 1, h, z - 1, 3, 4, 2, C.teal);
    const cone = new Vox();
    box(cone, x - 1, h + 1, z + 1, 3, 2, 1, C.cream);
    cone.set(x, h + 2, z + 1, C.greyDark);
    box(cone, x, h + 3, z + 1, 1, 1, 1, C.cream);
    cones.push(k.pivot(cone, x + 0.5, h + 2, z + 1));
  }
  // rings of sound leaving the centre speaker
  const waves: T.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new Vox();
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      ring.set(Math.round(Math.cos(ang) * 12), Math.round(Math.sin(ang) * 12), 0, C.peach);
    }
    const mat = new k.THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
    const m = new k.THREE.Mesh(ring.geometry(k.THREE, 0), mat);
    m.position.set(-0.5, 9.5, 4);
    k.scene.add(m);
    waves.push(m);
  }

  pine(v, -14, 0, -10, 9);
  pine(v, 14, 0, -11, 11);
  // Carlos in headphones, front and centre
  cat(k, "sitting", 3, 0, 11, -0.3, 0.22, (cv) => {
    box(cv, -7, 21, 1, 14, 1, 2, C.teal);
    box(cv, -8, 16, 1, 1, 5, 2, C.teal);
    box(cv, 6, 16, 1, 1, 5, 2, C.teal);
    box(cv, -9, 14, -1, 2, 5, 5, C.orange);
    box(cv, 7, 14, -1, 2, 5, 5, C.orange);
  });

  k.add(v);
  k.add(glow, "glow");
  k.ticks.push((t) => {
    const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.8)), 6);
    cones.forEach((c, i) => c.scale.setScalar(1 + beat * (i === 1 ? 0.35 : 0.2)));
    waves.forEach((m, i) => {
      const p = (t * 0.45 + i / 3) % 1;
      m.scale.setScalar(0.1 + p * 0.9);
      (m.material as T.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    });
  });
  return k.api();
};

/* ── Revearth: a workshop whose smoke comes out as leaves ── */

export const buildRevearth: Builder = (ctx) => {
  const k = stage(ctx, { dist: 70, target: [0, 7, 0], yaw: 0.6, pitch: 0.44 });
  const v = new Vox();
  const glow = new Vox();
  island(v, { w: 36, d: 30, seed: 15 });
  // a hill rising at the back
  for (let x = -18; x < 18; x++)
    for (let z = -15; z < 2; z++) {
      if (!v.has(x, -1, z)) continue;
      const h = Math.floor(Math.max(0, 5 - Math.hypot((x + 4) * 0.6, (z + 7) * 0.8) * 0.55 + hash3(x, 0, z) * 0.8));
      for (let y = 0; y < h; y++) v.set(x, y, z, y === h - 1 ? (hash3(x, y, z) < 0.15 ? C.grassDark : C.grass) : C.dirtLight);
    }
  const hill = (x: number, z: number) => {
    let y = 0;
    while (v.has(x, y, z)) y++;
    return y;
  };
  // the workshop on the hill
  const by = hill(-5, -6);
  box(v, -10, by - 1, -10, 11, 1, 8, C.stone);
  box(v, -10, by, -10, 11, 6, 8, C.cream);
  for (let i = 0; i <= 4; i++) box(v, -11, by + 6 + i, -11 + i, 13, 1, 10 - i * 2, C.tealMid);
  box(v, -6, by, -3, 3, 4, 1, C.teal);
  for (const wx of [-9, -1]) box(glow, wx, by + 2, -2, 2, 2, 1, 0xffd9a0);
  box(v, -3, by + 6, -7, 2, 9, 2, C.stone);
  // saplings across the slope
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const x = -14 + Math.floor(r() * 30);
    const z = -2 + Math.floor(r() * 14);
    if (x > -12 && x < 3 && z < -1) continue;
    sapling(v, x, hill(x, z), z, 2 + Math.floor(r() * 3), i % 3 ? C.grassLight : C.mint);
  }
  // a gauge on a post, needle in the green
  box(v, 9, 0, 4, 1, 6, 1, C.wood);
  box(v, 7, 6, 4, 5, 4, 1, C.cream);
  box(v, 7, 9, 5, 2, 1, 1, C.orange);
  box(v, 10, 9, 5, 2, 1, 1, C.grass);
  line(v, 9, 7, 5, 11, 9, 5, C.teal);
  bed(v, 3, 9, 12, 5, 4);
  grassTufts(v, 60, 34, 28, 11);
  tree(v, 13, 0, -9, 7, 3.4, 7);
  pine(v, -15, hill(-15, -12), -12, 8);
  // Carlos asleep on the ridge
  cat(k, "asleep", -4.5, by + 10.6, -5, 0.2);

  k.add(v);
  k.add(glow, "glow");

  // smoke that rises grey and turns into leaves
  const P = 14;
  const puffs = k.cubes(P, 0xffffff, 1.2);
  const grey = new k.THREE.Color(0x9aa39f);
  const green = new k.THREE.Color(C.grassLight);
  const c = new k.THREE.Color();
  k.ticks.push((t) => {
    for (let i = 0; i < P; i++) {
      const q = (t * 0.12 + i / P) % 1;
      const x = -2 + Math.sin(q * 5 + i) * 1.5 + q * 9;
      const y = by + 15 + q * 16;
      const z = -6 + Math.cos(q * 4 + i) * 1.2;
      k.place(puffs, i, x, y, z, q < 0.1 ? q * 10 : q > 0.85 ? (1 - q) / 0.15 : 1);
      c.copy(grey).lerp(green, Math.min(1, Math.max(0, (q - 0.25) * 2.2)));
      puffs.setColorAt(i, c);
    }
    puffs.instanceMatrix.needsUpdate = true;
    if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  });
  return k.api();
};

/* ── Translation for Zendesk: bubbles in many colours pass an arch and arrive in one ── */

export const buildZendesk: Builder = (ctx) => {
  const k = stage(ctx, { dist: 64, target: [0, 6, 0], yaw: 0.35, pitch: 0.42 });
  const v = new Vox();
  const glow = new Vox();
  const plaza = (x: number, z: number) => x >= -14 && x <= 12 && z >= -6 && z <= 6;
  island(v, { w: 34, d: 28, seed: 21, top: (x, z) => (plaza(x, z) ? ((x + z) & 1 ? C.stoneLight : C.cream) : undefined) });
  // the help desk and its agent
  box(v, 4, 0, -5, 3, 5, 11, C.teal);
  box(v, 3, 5, -6, 5, 1, 13, C.plank);
  box(v, 5, 6, -1, 1, 3, 4, C.greyDark);
  box(glow, 6, 7, -1, 1, 2, 3, C.mint);
  const agent = at(v, 10, 0, 1, 3);
  person(agent, { shirt: C.tealSoft, pants: C.teal, hair: C.black });
  box(v, 9, 14, 0, 1, 1, 3, C.tealMid);
  box(v, 9, 11, -1, 1, 3, 1, C.tealMid);
  box(v, 9, 11, 3, 1, 3, 1, C.tealMid);
  box(v, 8, 11, 3, 1, 1, 1, C.orange);
  // the arch
  const ax = -4;
  for (let y = 0; y < 12; y++) {
    box(v, ax, y, -5, 2, 1, 2, C.stoneLight);
    box(v, ax, y, 4, 2, 1, 2, C.stoneLight)
  }
  box(v, ax, 12, -5, 2, 2, 11, C.stoneLight);
  box(glow, ax, 13, 0, 2, 1, 1, C.mint);
  // signpost with arrows in different colours
  box(v, -10, 0, 9, 1, 10, 1, C.wood);
  [C.pink, C.lilac, C.yellow, C.peach].forEach((c, i) => box(v, i % 2 ? -10 : -13, 5 + i * 1.5, 10, 4, 1, 1, c));
  // planters and trees around the plaza
  for (const [x, z] of [[-14, -8], [11, -9], [-14, 8]]) {
    pot(v, x, 0, z, 1, 2, C.orange);
    flower(v, x, 3, z, "tulip", C.pink, 2)
  }
  tree(v, 12, 0, 10, 6, 3, 9);
  pine(v, -14, 0, -12, 9);
  grassTufts(v, 60, 32, 26, 14, (x, z) => !plaza(x, z));
  cat(k, "sitting", 5.5, 6, 4.5, -0.6);

  k.add(v);
  k.add(glow, "glow");

  // speech bubbles, each built twice: in its own colour and in the agent's
  const COLS = [C.pink, C.lilac, C.yellow, C.peach];
  const bubbles = COLS.map((col) => {
    const g = new k.THREE.Group();
    const make = (c: number) => {
      const b = new Vox();
      box(b, -2, 0, 0, 4, 2, 1, c);
      b.set(-2, -1, 0, c);
      for (const x of [-1, 0]) b.set(x, 1, 1, C.teal);
      const m = k.add(b, "solid", g);
      return m;
    };
    const before = make(col);
    const after = make(C.cream);
    k.scene.add(g);
    return { g, before, after };
  });
  k.ticks.push((t) => {
    bubbles.forEach((b, i) => {
      const q = (t * 0.11 + i / bubbles.length) % 1;
      const x = -16 + q * 19;
      b.g.position.set(x, 7 + Math.sin(q * Math.PI * 4 + i) * 0.6, -0.5);
      const passed = x > ax + 1;
      b.before.visible = !passed;
      b.after.visible = passed;
      b.g.scale.setScalar(q > 0.92 ? Math.max(0.01, (1 - q) / 0.08) : q < 0.05 ? q / 0.05 : 1);
    });
  });
  return k.api();
};

/* ── About me: the greenhouse office at night ── */

export const buildGreenhouse: Builder = (ctx) => {
  const k = stage(ctx, { sky: SKIES.night, night: true, dist: 62, target: [0, 7, -1], yaw: 0.4, pitch: 0.34 });
  const v = new Vox();
  const glass = new Vox();
  const glow = new Vox();
  const inside = (x: number, z: number) => x >= -11 && x <= 10 && z >= -11 && z <= 3;
  island(v, { w: 32, d: 28, seed: 30, top: (x, z) => (inside(x, z) ? ((x + z) & 1 ? 0xe9c3c0 : C.cream) : undefined) });
  // a lean-to of glass: ribs every four cubes, curving from the floor up and over
  for (let x = -11; x <= 10; x++) {
    const rib = (x + 11) % 4 === 0 || x === 10;
    for (let a = 0; a <= 40; a++) {
      const ang = (a / 40) * (Math.PI / 2);
      const y = Math.round(Math.sin(ang) * 16);
      const z = -11 + Math.round((1 - Math.cos(ang)) * 13);
      (rib ? v : glass).set(x, y, z, rib ? C.white : C.glass);
    }
  }
  // the desk, the old computer and its chart, a lamp and a mug
  box(v, -6, 5, -8, 11, 1, 5, C.plank);
  for (const [x, z] of [[-6, -8], [4, -8], [-6, -4], [4, -4]]) box(v, x, 0, z, 1, 5, 1, C.wood);
  box(v, -3, 6, -8, 6, 5, 4, C.cream);
  box(v, -2, 11, -7, 4, 1, 2, C.cream);
  box(v, -2, 7, -4, 4, 3, 1, 0x0c2a28);
  box(v, -3, 6, -3, 6, 1, 2, C.white);
  box(v, 3, 6, -6, 1, 2, 1, C.orange);
  line(v, -5, 6, -7, -5, 10, -7, C.steel);
  line(v, -5, 10, -7, -3, 12, -6, C.steel);
  box(v, -3, 11, -6, 2, 1, 2, C.tealSoft);
  box(glow, -3, 10, -6, 2, 1, 2, 0xffe2a8);
  const lamp = new k.THREE.PointLight(0xffd49a, 70, 28, 1.6);
  lamp.position.set(-2, 9, -3);
  k.scene.add(lamp);
  // sunflowers and tulips in pots
  for (const [x, z, kind] of [[-9, -7, "sunflower"], [8, -8, "sunflower"], [-9, 0, "tulip"], [8, 0, "tulip"]] as const) {
    pot(v, x, 0, z, 1.4, 2, C.orange);
    flower(v, x, 3, z, kind, kind === "tulip" ? C.pink : C.yellow, kind === "sunflower" ? 6 : 3);
  }
  // Carlos asleep on a stool
  cyl(v, 6, 0, 1, 1.6, 4, C.wood);
  cyl(v, 6, 4, 1, 2.2, 1, C.orange);
  cat(k, "asleep", 6.5, 5, 1, -0.4, 0.2);
  // the night outside: stars and a ringed planet
  k.stars(120);
  const planet = new Vox();
  ball(planet, 0, 0, 0, 5, (X, Y, Z) => (hash3(X >> 1, Y >> 1, Z >> 1) < 0.45 ? C.grass : C.waterDeep));
  const ring = new Vox();
  for (let a = 0; a < 64; a++) {
    const ang = (a / 64) * Math.PI * 2;
    for (const r of [7.5, 8.5]) ring.set(Math.round(Math.cos(ang) * r), 0, Math.round(Math.sin(ang) * r), C.pink);
  }
  const pg = new k.THREE.Group();
  k.add(planet, "solid", pg);
  k.add(ring, "glow", pg);
  pg.position.set(-16, 24, -38);
  pg.rotation.set(0.4, 0, 0.35);
  k.scene.add(pg);
  grassTufts(v, 50, 30, 26, 6, (x, z) => !inside(x, z));
  pine(v, 13, 0, 10, 8);

  k.add(v);
  k.add(glass, "glass");
  k.add(glow, "glow");
  // the chart on the screen: a bright point tracing a line
  const trace = k.cubes(4, C.mint, 0.7, false);
  k.ticks.push((t) => {
    for (let i = 0; i < 4; i++) {
      const q = (t * 0.4 - i * 0.06 + 1) % 1;
      k.place(trace, i, -1.6 + q * 3.4, 8.2 + Math.sin(q * 9) * 0.9, -2.9, 1 - i * 0.2);
    }
    trace.instanceMatrix.needsUpdate = true;
    pg.rotation.y = t * 0.05;
  });
  return k.api();
};

/* ── About this site: the potting shed where it's made ── */

export const buildShed: Builder = (ctx) => {
  const k = stage(ctx, { dist: 62, target: [0, 7, -2], yaw: 0.42, pitch: 0.46 });
  const v = new Vox();
  const glow = new Vox();
  island(v, { w: 32, d: 26, seed: 40 });
  // shed: back wall, posts, one-slope roof
  box(v, -11, 0, -10, 21, 16, 1, C.plank);
  for (let x = -11; x < 10; x += 3) box(v, x, 0, -9, 1, 16, 1, C.wood);
  for (const x of [-11, 9]) box(v, x, 0, -1, 1, 15, 1, C.wood);
  for (let z = -11; z <= 1; z++) box(v, -12, 16 - Math.round((z + 11) * 0.2), z, 23, 1, 1, z % 2 ? C.tealMid : C.teal);
  // the bench, with a laptop, packets and pots
  box(v, -9, 5, -8, 16, 1, 4, C.wood);
  for (const x of [-9, 6]) {
    box(v, x, 0, -8, 1, 5, 1, C.woodDark);
    box(v, x, 0, -5, 1, 5, 1, C.woodDark)
  }
  box(v, -4, 6, -7, 5, 1, 3, C.steel);
  box(v, -4, 7, -8, 5, 4, 1, C.steel);
  box(glow, -3, 8, -7, 3, 2, 1, C.cream);
  glow.set(-3, 9, -7, C.mint);
  [C.orange, C.pink, C.lilac, C.yellow].forEach((c, i) => {
    box(v, 2 + (i % 2) * 2, 6, -7 + (i > 1 ? 2 : 0), 2, 1 + (i % 2), 1, C.paper);
    box(v, 2 + (i % 2) * 2, 7 + (i % 2), -7 + (i > 1 ? 2 : 0), 2, 1, 1, c);
  });
  pot(v, -7, 6, -6, 1, 1, C.orange);
  flower(v, -7, 8, -6, "sprout", C.grass);
  // pegboard tools and a shelf of jars
  for (const x of [-8, -5, 4, 7]) {
    line(v, x, 9, -9, x, 11, -9, C.steel);
    v.set(x, 8, -9, C.wood)
  }
  box(v, -2, 11, -9, 6, 1, 1, C.wood);
  for (const x of [-2, 0, 2]) box(v, x, 12, -9, 1, 1, 1, C.glass);
  // soil sacks, a stack of pots, a can
  box(v, 7, 0, -3, 3, 3, 3, 0xc8a878);
  box(v, 7, 3, -2, 3, 2, 2, 0xc8a878);
  for (let i = 0; i < 3; i++) pot(v, -9, i * 2, 4, 1, 1, C.orange);
  wateringCan(v, -5, 0, 5);
  bed(v, 10, 2, 5, 8, 9);
  grassTufts(v, 60, 30, 24, 2);
  cat(k, "sitting", 8.6, 5, -1.5, -0.6, 0.2);

  // seed packets drying on a line along the front
  line(v, -11, 13, -1, 9, 13, -1, C.greyDark);
  const packets = [-8, -4, 0, 4].map((x, i) => {
    const p = new Vox();
    box(p, x, 10, -1, 2, 3, 1, C.paper);
    box(p, x, 11, -1, 2, 1, 1, [C.orange, C.tealSoft, C.pink, C.grassDark][i]);
    p.set(x, 13, -1, C.wood);
    return k.pivot(p, x + 1, 13, -0.5);
  });

  k.add(v);
  k.add(glow, "glow");
  k.ticks.push((t) => {
    packets.forEach((p, i) => (p.rotation.z = Math.sin(t * 1.1 + i * 0.9) * 0.08));
  });
  return k.api();
};

/* ── Carlos on his own, for the small portraits ── */

export const carlosBuilder =
  (pose: CarlosPose): Builder =>
  (ctx) => {
    const k = stage(ctx, { sky: null, dist: 62, target: [0, 12, 2], yaw: 0.55, pitch: 0.22, sway: 0.18, shadow: 24 });
    const v = new Vox();
    carlos(v, pose);
    if (pose === "gardener") {
      pot(v, 12, 0, 6, 2, 3, C.orange);
      flower(v, 12, 4, 6, "poppy", C.orange, 3);
      // the can, tipped toward the flower, and its stream
      box(v, 6, 9, 7, 4, 3, 3, C.tealSoft);
      box(v, 10, 11, 8, 1, 1, 1, C.tealSoft);
      box(v, 11, 12, 8, 1, 1, 1, C.tealSoft);
      box(v, 5, 10, 8, 1, 2, 1, C.tealSoft);
      for (let i = 0; i < 3; i++) v.set(12, 10 - i * 2, 8 - (i & 1), C.water);
    }
    if (pose === "oops") {
      // a pot on its side, soil spilled, the flower down
      box(v, 8, 0, 3, 6, 4, 4, C.orange);
      box(v, 14, 0, 2, 1, 6, 6, C.orange);
      box(v, 7, 0, 4, 1, 3, 2, C.soil);
      box(v, 4, 0, 4, 3, 1, 3, C.soil);
      box(v, 5, 1, 5, 1, 1, 1, C.soil);
      line(v, 6, 0, 8, 1, 0, 11, C.grassDark);
      box(v, -1, 0, 10, 3, 1, 3, C.pink);
      v.set(0, 1, 11, C.yellow);
    }
    if (pose === "astronaut") {
      flower(v, 9, 6, 6, "daisy", C.orange, 4);
      box(v, 7, 6, 5, 2, 3, 2, 0xe8ecea);
    }
    if (pose === "desk") {
      box(v, -9, 9, 7, 18, 1, 8, C.plank);
      for (const [x, z] of [[-9, 7], [8, 7], [-9, 14], [8, 14]]) box(v, x, 0, z, 1, 9, 1, C.wood);
      box(v, -4, 10, 8, 8, 1, 5, C.steel);
      box(v, -4, 11, 12, 8, 6, 1, C.steel);
      box(v, 6, 10, 9, 2, 3, 2, C.orange);
      v.set(-3, 11, 8, C.black);
      v.set(-3, 11, 9, C.black);
      v.set(2, 11, 8, C.black);
    }
    const m = k.add(v);
    m.position.y = 0;
    if (pose === "astronaut") {
      const dome = new Vox();
      carlosDome(dome);
      k.add(dome, "glass");
    }
    if (pose === "desk") {
      const s = new Vox();
      box(s, -3, 12, 11, 6, 4, 1, C.mint);
      k.add(s, "glow");
    }
    return k.api();
  };

export const SCENES = {
  oneix: buildOneix,
  kloudtrack: buildKloudtrack,
  water: buildWater,
  music: buildMusic,
  revearth: buildRevearth,
  zendesk: buildZendesk,
  greenhouse: buildGreenhouse,
  shed: buildShed,
} satisfies Record<string, Builder>;

export type SceneKey = keyof typeof SCENES;
