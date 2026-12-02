import type * as T from "three";
import type { Builder } from "@/components/three/stage";
import { guestStore } from "@/lib/guest-store";
import type { GuestFlower } from "@/lib/guestbook";
import { C, Vox, box, carlos, flower, grassTufts, hash3, island, pine, pot, stage, tree, type Bloom } from "./vox";

/*
 * The visitors' garden: four raised beds where every name in the guestbook grows as a flower.
 * Point at a flower for the name of whoever planted it. Plant one below and it comes up here,
 * and Carlos walks over to look.
 */

const BEDS = [-9, -3, 3, 9];
const SLOTS_X = Array.from({ length: 16 }, (_, i) => -15 + i * 2);
const SLOTS = BEDS.flatMap((z) => SLOTS_X.map((x) => [x, z] as const));
const SHOWN = SLOTS.length;
const PATHS = [-6, 0, 6];

const idHash = (id: string, salt: number) => {
  let h = salt * 2654435761;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967295;
};

/** every shown flower gets a slot, the same one each visit while the set is unchanged */
function assign(flowers: GuestFlower[]) {
  const taken = new Map<number, GuestFlower>();
  for (const f of flowers.slice(0, SHOWN).reverse()) {
    let s = Math.floor(idHash(f.id, 7) * SHOWN);
    while (taken.has(s)) s = (s + 5) % SHOWN;
    taken.set(s, f);
  }
  return taken;
}

const hex = (c: string) => {
  const n = parseInt(c.replace("#", ""), 16);
  return Number.isFinite(n) ? n : C.pink;
};

export const buildGarden: Builder = (ctx) => {
  const k = stage(ctx, { dist: 64, target: [0, 0, 2], yaw: 0.42, pitch: 0.78, hfov: 40, shadow: 32 });
  const { THREE, scene, camera, renderer } = k;
  const v = new Vox();

  const inBed = (x: number, z: number) => BEDS.some((b) => Math.abs(z - b) <= 2) && Math.abs(x + 0.5) <= 17;
  island(v, {
    w: 42,
    d: 30,
    seed: 2,
    top: (x, z) => (PATHS.includes(z) && Math.abs(x) <= 19 ? (hash3(x, 0, z) < 0.5 ? C.stoneLight : C.cream) : undefined),
  });
  // raised beds: a plank frame round dark soil
  for (const b of BEDS) {
    box(v, -17, 0, b - 2, 34, 1, 5, C.plank);
    box(v, -16, 0, b - 1, 32, 1, 3, C.soil);
  }
  // a fence along the back and a gate post with a seed-packet sign
  for (let x = -19; x <= 18; x++) {
    v.set(x, 2, -13, C.white);
    if (x % 3 === 0) box(v, x, 0, -13, 1, 4, 1, C.white);
  }
  box(v, -16, 0, 13, 1, 6, 1, C.wood);
  box(v, -18, 4, 13, 5, 4, 1, C.paper);
  box(v, -18, 7, 13, 5, 1, 1, C.tealMid);
  // the corners: trees, a stack of pots, a barrow of soil
  tree(v, 17, 0, -12, 7, 3.4, 2);
  pine(v, -18, 0, -12, 10);
  for (let i = 0; i < 3; i++) pot(v, 17, i * 2, 12, 1, 1, C.orange);
  box(v, 12, 1, 11, 4, 2, 3, C.tealSoft);
  box(v, 13, 3, 12, 2, 1, 1, C.soil);
  box(v, 11, 0, 12, 1, 1, 1, C.black);
  grassTufts(v, 120, 40, 28, 4, (x, z) => !inBed(x, z) && !PATHS.includes(z));
  k.add(v);

  /* ── flowers ── */

  type Planted = { f: GuestFlower; slot: number; group: T.Group; hit: T.Mesh; born: number; h: number };
  const planted = new Map<string, Planted>();
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitGeo = new THREE.BoxGeometry(3, 1, 3);
  let sprouts: T.Mesh | null = null;
  let clock = 0;

  const makeFlower = (f: GuestFlower, slot: number, born: number) => {
    const [x, z] = SLOTS[slot];
    const fv = new Vox();
    const h = 3 + Math.floor(idHash(f.id, 3) * 3);
    flower(fv, 0, 0, 0, f.kind as Bloom, f.kind === "sunflower" ? C.yellow : hex(f.color), h);
    const group = new THREE.Group();
    group.position.set(x + 0.5, 1, z + 0.5 + (idHash(f.id, 11) < 0.5 ? 0 : -1));
    const mesh = k.add(fv, "solid", group);
    mesh.position.set(-0.5, 0, -0.5);
    const tall = h + (f.kind === "sunflower" ? 6 : 4);
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.scale.y = tall;
    hit.position.y = tall / 2;
    hit.userData.id = f.id;
    group.add(hit);
    scene.add(group);
    const p: Planted = { f, slot, group, hit, born, h: tall };
    planted.set(f.id, p);
    return p;
  };

  const rebuildSprouts = (used: Set<number>) => {
    if (sprouts) {
      scene.remove(sprouts);
      sprouts.geometry.dispose();
    }
    const sv = new Vox();
    SLOTS.forEach(([x, z], i) => {
      if (used.has(i) || hash3(x, 1, z) < 0.35) return;
      sv.set(x, 1, z, C.grassDark);
      sv.set(x, 2, z, C.grassLight);
      if (hash3(x, 2, z) < 0.5) sv.set(x + 1, 2, z, C.grassLight);
    });
    sprouts = k.add(sv);
  };

  /* ── Carlos ── */

  const walkV = new Vox();
  carlos(walkV, "walking");
  const sitV = new Vox();
  carlos(sitV, "sitting");
  const cat = new THREE.Group();
  const walkM = k.add(walkV, "solid", cat);
  const sitM = k.add(sitV, "solid", cat);
  for (const m of [walkM, sitM]) m.scale.setScalar(0.24);
  sitM.visible = false;
  scene.add(cat);
  const route: [number, number][] = [
    [-18, 0],
    [18, 0],
    [18, -6],
    [-18, -6],
    [-18, 6],
    [18, 6],
    [18, 0],
  ];
  let leg = 0;
  let visit: { to: [number, number][]; sitFor: number } | null = null;
  let sitting = 0;
  cat.position.set(-18, 0, 0);

  const stepToward = (tx: number, tz: number, dt: number) => {
    const dx = tx - cat.position.x;
    const dz = tz - cat.position.z;
    const d = Math.hypot(dx, dz);
    const s = Math.min(d, dt * 3.2);
    if (d > 0.01) {
      cat.position.x += (dx / d) * s;
      cat.position.z += (dz / d) * s;
      const want = Math.atan2(dx, dz);
      let diff = want - cat.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      cat.rotation.y += diff * Math.min(1, dt * 8);
    }
    return d < 0.05;
  };

  /* ── name tags ── */

  const canvas = renderer.domElement;
  const host = canvas.parentElement;
  const tag = document.createElement("div");
  tag.className = "garden-tag";
  tag.hidden = true;
  host?.appendChild(tag);
  let tagged: Planted | null = null;
  let tagUntil = 0;
  const v3 = new THREE.Vector3();

  const showTag = (p: Planted | null, hold = 0) => {
    tagged = p;
    tagUntil = hold ? clock + hold : 0;
    if (!p) {
      tag.hidden = true;
      return;
    }
    tag.textContent = p.f.name ? p.f.name : `A ${p.f.kind}`;
    tag.hidden = false;
    placeTag();
  };
  const placeTag = () => {
    if (!tagged || tag.hidden) return;
    v3.copy(tagged.group.position);
    v3.y += tagged.h + 1;
    v3.project(camera);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    tag.style.transform = `translate(${((v3.x + 1) / 2) * w}px, ${((1 - v3.y) / 2) * h}px) translate(-50%, -100%)`;
  };

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(
      [...planted.values()].map((p) => p.hit),
      false,
    );
    return hits[0] ? planted.get(hits[0].object.userData.id as string) ?? null : null;
  };
  let downAt: [number, number] | null = null;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const p = pick(e);
    if (p !== tagged && !tagUntil) showTag(p);
    canvas.style.cursor = p ? "pointer" : "grab";
  };
  const onDown = (e: PointerEvent) => (downAt = [e.clientX, e.clientY]);
  const onUp = (e: PointerEvent) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    downAt = null;
    const p = pick(e);
    showTag(p, p ? 4 : 0);
  };
  const onLeave = () => {
    if (!tagUntil) showTag(null);
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  /* ── keep in step with the guestbook ── */

  let first = true;
  const sync = () => {
    const { flowers, planted: mine } = guestStore.get();
    const slots = assign(flowers);
    const keep = new Set<string>();
    let i = 0;
    for (const [slot, f] of slots) {
      keep.add(f.id);
      const had = planted.get(f.id);
      if (had && had.slot === slot) continue;
      if (had) {
        scene.remove(had.group);
        planted.delete(f.id)
      }
      // on arrival the whole field sprouts in a quick wave; later, only new ones grow
      const born = ctx.reduce ? -99 : first ? clock + 0.2 + (i++ % 40) * 0.035 : clock;
      makeFlower(f, slot, born);
    }
    for (const [id, p] of planted)
      if (!keep.has(id)) {
        scene.remove(p.group);
        planted.delete(id);
      }
    rebuildSprouts(new Set(slots.keys()));
    if (flowers.length) first = false;

    if (mine && planted.has(mine)) {
      const p = planted.get(mine)!;
      const [x, z] = SLOTS[p.slot];
      const lane = PATHS.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
      visit = { to: [[cat.position.x, lane], [x + 0.5, lane]], sitFor: 6 };
      showTag(p, 8);
    }
    if (ctx.reduce) {
      for (const p of planted.values()) p.group.scale.setScalar(1);
      renderer.render(scene, camera);
      placeTag();
    }
  };
  const unsub = guestStore.subscribe(sync);
  sync();

  k.ticks.push((t, dt) => {
    clock = t;
    for (const p of planted.values()) {
      const g = Math.min(1, Math.max(0, (t - p.born) / 0.9));
      const e = 1 - Math.pow(1 - g, 3);
      p.group.scale.set(0.4 + 0.6 * e, Math.max(0.001, e), 0.4 + 0.6 * e);
    }
    if (tagUntil && t > tagUntil) showTag(null);
    placeTag();

    if (ctx.reduce) {
      cat.position.set(-12, 0, 0);
      cat.rotation.y = Math.PI / 2;
      return;
    }
    if (sitting > 0) {
      sitting -= dt;
      walkM.visible = false;
      sitM.visible = true;
      cat.position.y = 0;
      if (sitting <= 0) visit = null;
      return;
    }
    walkM.visible = true;
    sitM.visible = false;
    cat.position.y = Math.abs(Math.sin(t * 9)) * 0.25;
    if (visit) {
      const [tx, tz] = visit.to[0];
      if (stepToward(tx, tz, dt)) {
        visit.to.shift();
        if (!visit.to.length) sitting = visit.sitFor;
      }
      return;
    }
    const [tx, tz] = route[leg];
    if (stepToward(tx, tz, dt)) leg = (leg + 1) % route.length;
  });

  return k.api({
    dispose: () => {
      unsub();
      tag.remove();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
    },
  });
};
