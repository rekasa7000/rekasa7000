import * as THREE from "three";
import type { CharId } from "./spells";

/**
 * First-person voxel arms. Each character has its own outerwear and gloves, and a small idle effect
 * around the hands: embers, pebbles, orbiting cubes, droplets, frost, sparks or swirling air. On a
 * cast the arms thrust forward making that skill's hand sign. When two characters are fused, the
 * right arm wears one and the left arm the other. Drawn in their own pass so they never clip.
 */

type Finger = "thumb" | "index" | "middle" | "ring" | "pinky";
type Pose = Record<Finger, boolean>;
const P = (t: boolean, i: boolean, m: boolean, r: boolean, p: boolean): Pose => ({
  thumb: t,
  index: i,
  middle: m,
  ring: r,
  pinky: p,
});

/** slot order matches the hand signs: palm, fist, point, peace, rock */
const SLOT_POSES: Pose[] = [
  P(true, true, true, true, true),
  P(false, false, false, false, false),
  P(false, true, false, false, false),
  P(false, true, true, false, false),
  P(true, true, false, false, true),
];
const FIST = SLOT_POSES[1];
const THUMB_UP = P(true, false, false, false, false);
/** fist and rock sign push with both hands */
const TWO_HANDED = [false, true, false, false, true];

interface Outfit {
  sleeve: number;
  sleeveDark: number;
  cuff: number;
  cuffSize?: number;
  /** null means bare skin */
  glove: number | null;
  gloveDark?: number;
  glass?: boolean;
  extras: (add: Adder) => void;
  aura: number;
}

type Adder = (
  part: "arm" | "hand",
  color: number,
  s: [number, number, number],
  p: [number, number, number],
  glow?: boolean,
) => THREE.Mesh;

const SKIN = 0xe7b08a;
const SKIN_DARK = 0xc98f6b;

const OUTFITS: Record<CharId, Outfit> = {
  fire: {
    sleeve: 0x8a2414,
    sleeveDark: 0x4a120a,
    cuff: 0xf0a431,
    glove: 0x2b2420,
    gloveDark: 0x1c1714,
    aura: 0xff7a2a,
    extras: (add) => {
      // glowing knuckle plates and an ember stripe down the sleeve
      add("hand", 0xff6a1f, [0.15, 0.03, 0.02], [0, 0.155, 0.035], true);
      add("arm", 0xff6a1f, [0.03, 0.172, 0.45], [0.075, 0, 0.3], true);
    },
  },
  earth: {
    sleeve: 0x6b4526,
    sleeveDark: 0x4f3220,
    cuff: 0x9f9886,
    cuffSize: 0.21,
    glove: 0xb5ad9b,
    gloveDark: 0x7d766a,
    aura: 0x8a6a48,
    extras: (add) => {
      // stone bracer plates and a band of moss
      add("arm", 0x9f9886, [0.2, 0.06, 0.16], [0, 0.085, 0.14]);
      add("arm", 0x7d766a, [0.06, 0.2, 0.14], [0.09, 0, 0.16]);
      add("arm", 0x3d7f56, [0.18, 0.02, 0.05], [0, 0.093, 0.24]);
      add("hand", 0x7d766a, [0.16, 0.04, 0.075], [0, 0.03, 0]);
    },
  },
  gravity: {
    sleeve: 0x2a2247,
    sleeveDark: 0x171330,
    cuff: 0x9a86d6,
    glove: 0x15131c,
    gloveDark: 0x0b0a10,
    aura: 0xb9a4ee,
    extras: (add) => {
      // rune bands that glow lilac
      add("arm", 0xb9a4ee, [0.176, 0.176, 0.025], [0, 0, 0.18], true);
      add("arm", 0xb9a4ee, [0.176, 0.176, 0.025], [0, 0, 0.36], true);
      add("hand", 0xb9a4ee, [0.02, 0.12, 0.01], [0, 0.08, 0.035], true);
      add("hand", 0xb9a4ee, [0.1, 0.02, 0.01], [0, 0.11, 0.035], true);
    },
  },
  water: {
    sleeve: 0x0d5c57,
    sleeveDark: 0x013230,
    cuff: 0x6fb3e0,
    glove: null,
    aura: 0x4fb0e8,
    extras: (add) => {
      // a foam band on the cuff and blue tide marks on the back of the hand
      add("arm", 0xf3ebdd, [0.19, 0.03, 0.03], [0, 0.07, 0.07]);
      add("hand", 0x3f9fdc, [0.11, 0.018, 0.01], [0, 0.05, 0.034]);
      add("hand", 0x3f9fdc, [0.08, 0.018, 0.01], [0.01, 0.09, 0.034]);
      add("hand", 0x3f9fdc, [0.05, 0.018, 0.01], [-0.01, 0.13, 0.034]);
    },
  },
  ice: {
    sleeve: 0xe9f3f7,
    sleeveDark: 0xbfd3dc,
    cuff: 0xfbf6ec,
    cuffSize: 0.25,
    glove: 0x9fe3ff,
    gloveDark: 0x6fc4e6,
    glass: true,
    aura: 0xdff6ff,
    extras: (add) => {
      // ice spikes on the knuckles
      add("hand", 0xdff6ff, [0.03, 0.03, 0.07], [-0.05, 0.15, 0.06], true);
      add("hand", 0xdff6ff, [0.03, 0.03, 0.09], [0, 0.155, 0.07], true);
      add("hand", 0xdff6ff, [0.03, 0.03, 0.07], [0.05, 0.15, 0.06], true);
    },
  },
  lightning: {
    sleeve: 0x1d2a4a,
    sleeveDark: 0x111a30,
    cuff: 0xffe14d,
    glove: 0x2e3440,
    gloveDark: 0x1f242c,
    aura: 0xfff3a0,
    extras: (add) => {
      // a zigzag of light down the sleeve and glowing fingertips
      add("arm", 0xffe14d, [0.176, 0.02, 0.1], [0, 0.04, 0.12], true);
      add("arm", 0xffe14d, [0.176, 0.02, 0.1], [0, -0.01, 0.22], true);
      add("arm", 0xffe14d, [0.176, 0.02, 0.1], [0, 0.04, 0.32], true);
      add("hand", 0xfff3a0, [0.15, 0.025, 0.05], [0, 0.17, 0.01], true);
    },
  },
  wind: {
    sleeve: 0xa9c9b6,
    sleeveDark: 0x7fa08d,
    cuff: 0xf3ebdd,
    glove: null,
    aura: 0xffffff,
    extras: (add) => {
      // cloth wraps round the palm and a ribbon trailing off the cuff
      add("hand", 0xf3ebdd, [0.155, 0.03, 0.07], [0, 0.04, 0]);
      add("hand", 0xf3ebdd, [0.155, 0.03, 0.07], [0, 0.1, 0]);
      add("arm", 0xf3ebdd, [0.03, 0.02, 0.22], [0.06, 0.09, 0.15]);
      add("arm", 0xd8eee2, [0.03, 0.02, 0.18], [-0.05, 0.09, 0.2]);
    },
  },
};

function buildArm(box: THREE.BoxGeometry, mat: (c: number, glow?: boolean, glass?: boolean) => THREE.Material, o: Outfit) {
  const arm = new THREE.Group();
  const hand = new THREE.Group();
  arm.add(hand);
  const cube = (parent: THREE.Object3D, m: THREE.Material, s: [number, number, number], p: [number, number, number]) => {
    const mesh = new THREE.Mesh(box, m);
    mesh.scale.set(...s);
    mesh.position.set(...p);
    parent.add(mesh);
    return mesh;
  };
  const skin = mat(o.glove ?? SKIN, false, o.glass);
  const skinDark = mat(o.glove === null ? SKIN_DARK : (o.gloveDark ?? o.glove), false, o.glass);

  cube(arm, mat(o.sleeve), [0.17, 0.17, 0.5], [0, 0, 0.27]);
  cube(arm, mat(o.sleeveDark), [0.172, 0.05, 0.5], [0, -0.065, 0.27]);
  const cs = o.cuffSize ?? 0.185;
  cube(arm, mat(o.cuff), [cs, cs, 0.07], [0, 0, 0.035]);

  cube(hand, skin, [0.15, 0.16, 0.065], [0, 0.08, 0]);
  const fingers = {} as Record<Finger, { up: THREE.Mesh; curl: THREE.Mesh }>;
  const xs = { index: -0.054, middle: -0.018, ring: 0.018, pinky: 0.054 };
  const len = { index: 0.11, middle: 0.125, ring: 0.115, pinky: 0.09 };
  for (const f of ["index", "middle", "ring", "pinky"] as const) {
    fingers[f] = {
      up: cube(hand, f === "middle" || f === "pinky" ? skinDark : skin, [0.034, len[f], 0.045], [xs[f], 0.16 + len[f] / 2, 0]),
      curl: cube(hand, skinDark, [0.034, 0.045, 0.07], [xs[f], 0.17, -0.025]),
    };
  }
  fingers.thumb = {
    up: cube(hand, skin, [0.038, 0.1, 0.045], [-0.1, 0.13, -0.005]),
    curl: cube(hand, skinDark, [0.05, 0.04, 0.06], [-0.06, 0.09, -0.045]),
  };
  fingers.thumb.up.rotation.z = 0.45;

  o.extras((part, color, s, p, glow) => cube(part === "arm" ? arm : hand, mat(color, glow), s, p));

  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const glow = cube(hand, glowMat, [0.13, 0.13, 0.02], [0, 0.09, -0.04]);
  glow.renderOrder = 2;

  const setPose = (p: Pose) => {
    for (const f of Object.keys(fingers) as Finger[]) {
      fingers[f].up.visible = p[f];
      fingers[f].curl.visible = !p[f];
    }
  };
  setPose(FIST);
  return { arm, hand, glowMat, setPose };
}

type Arm = ReturnType<typeof buildArm>;

export function buildArms() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x553322, 1.2);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(0.6, 1, 0.8);
  const spark = new THREE.PointLight(0xff6a1f, 0, 2.5, 1.5);
  scene.add(hemi, key, spark, camera);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const mats = new Map<string, THREE.Material>();
  const mat = (c: number, glow = false, glass = false) => {
    const k = `${c}-${glow}-${glass}`;
    let m = mats.get(k);
    if (!m) {
      m = glow
        ? new THREE.MeshBasicMaterial({ color: c })
        : new THREE.MeshLambertMaterial({
            color: c,
            transparent: glass,
            opacity: glass ? 0.82 : 1,
            emissive: glass ? new THREE.Color(c).multiplyScalar(0.25) : new THREE.Color(0),
          });
      mats.set(k, m);
    }
    return m;
  };

  const sets = {} as Record<CharId, { R: Arm; L: Arm }>;
  for (const id of Object.keys(OUTFITS) as CharId[]) {
    const R = buildArm(box, mat, OUTFITS[id]);
    const L = buildArm(box, mat, OUTFITS[id]);
    R.arm.scale.setScalar(0.52);
    L.arm.scale.set(-0.52, 0.52, 0.52);
    R.arm.visible = L.arm.visible = false;
    scene.add(R.arm, L.arm);
    sets[id] = { R, L };
  }

  // the idle effect: a few tiny cubes around each hand, coloured by the character on that arm
  const auraR = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  const auraL = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  const aura = Array.from({ length: 14 }, (_, i) => {
    const side = i % 2 ? -1 : 1;
    const m = new THREE.Mesh(box, side > 0 ? auraR : auraL);
    m.scale.setScalar(0.012);
    scene.add(m);
    return { m, seed: i * 1.37, side };
  });

  // which character each arm wears: the same one normally, two different ones when fused
  let want = { R: "fire" as CharId, L: "fire" as CharId };
  let shown = { R: "fire" as CharId, L: "fire" as CharId };
  let swapT = 1;
  sets.fire.R.arm.visible = sets.fire.L.arm.visible = true;
  auraR.color.setHex(OUTFITS.fire.aura);
  auraL.color.setHex(OUTFITS.fire.aura);
  const arm = (side: "R" | "L") => sets[shown[side]][side];

  const auraOffset = (c: CharId, a: { seed: number }, t: number, f: number) => {
    let x = 0;
    let y = 0;
    let z = 0;
    let s = 0.012;
    if (c === "fire") {
      x = Math.sin(a.seed * 5) * 0.05;
      y = f * 0.16;
      z = Math.cos(a.seed * 3) * 0.04;
      s = 0.014 * (1 - f);
    } else if (c === "earth") {
      const ang = t * 0.8 + a.seed * 2.1;
      x = Math.cos(ang) * 0.1;
      y = Math.sin(t * 1.2 + a.seed) * 0.02;
      z = Math.sin(ang) * 0.1;
      s = 0.016;
    } else if (c === "gravity") {
      const ang = t * 3.2 + a.seed * 2.6;
      x = Math.cos(ang) * 0.085;
      y = Math.sin(ang * 0.5) * 0.04;
      z = Math.sin(ang) * 0.085;
      s = 0.013;
    } else if (c === "water") {
      x = Math.sin(a.seed * 7) * 0.05;
      y = -f * 0.18 + 0.05;
      z = Math.cos(a.seed * 4) * 0.03;
      s = 0.011 * (1 - f * 0.5);
    } else if (c === "ice") {
      x = Math.sin(a.seed * 9 + t * 0.3) * 0.09;
      y = Math.cos(a.seed * 6) * 0.07;
      z = Math.sin(a.seed * 4) * 0.06;
      s = 0.01 * Math.max(0, Math.sin(t * 4 + a.seed * 3));
    } else if (c === "lightning") {
      // sparks that jump about at random, on and off
      const k = Math.floor(t * 14 + a.seed * 10);
      const h = (n: number) => Math.sin(n * 12.9898 + a.seed * 78.233) * 43758.5453 % 1;
      x = h(k) * 0.09;
      y = h(k + 1) * 0.09;
      z = h(k + 2) * 0.06;
      s = Math.abs(h(k + 3)) > 0.4 ? 0.013 : 0;
    } else {
      // a fast rising spiral of air round the wrist
      const ang = t * 6 + a.seed * 2.4;
      const r = 0.06 + f * 0.05;
      x = Math.cos(ang) * r;
      y = f * 0.14 - 0.04;
      z = Math.sin(ang) * r;
      s = 0.011 * (1 - f);
    }
    return { x, y, z, s };
  };

  const REST_R = new THREE.Vector3(0.28, -0.31, -0.62);
  const REST_L = new THREE.Vector3(-0.28, -0.32, -0.64);
  const CAST_R = new THREE.Vector3(0.15, -0.13, -0.64);
  const CAST_L = new THREE.Vector3(-0.15, -0.14, -0.66);

  let castT = 1;
  let hold = 0;
  let both = false;
  let flip = false;
  const tmp = new THREE.Vector3();
  const handPos = { R: new THREE.Vector3(), L: new THREE.Vector3() };

  const pose = (a: Arm, rest: THREE.Vector3, cast: THREE.Vector3, k: number, bob: number, side: number, t: number, drop: number) => {
    tmp.lerpVectors(rest, cast, k);
    a.arm.position.set(
      tmp.x + Math.sin(bob) * 0.012 * side,
      tmp.y + Math.abs(Math.cos(bob)) * 0.015 + Math.sin(t * 1.6) * 0.004 - drop * 0.45,
      tmp.z,
    );
    a.arm.rotation.x = 0.6 * (1 - k) + 0.35 * k;
    a.arm.rotation.y = -0.18 * side * (1 - k) - 0.05 * side * k;
    a.hand.rotation.x = -1.35 * (1 - k);
    a.hand.rotation.z = k > 0.5 && flip ? Math.PI : 0;
    a.glowMat.opacity = k * 0.85;
  };

  return {
    scene,
    camera,
    /** where the casting hand sits relative to the camera, for spawning effects */
    handOffset: new THREE.Vector3(0.16, -0.1, -0.8),
    /** `hexL` is the left hand's colour when two characters are fused; fused casts use both hands */
    cast(slot: number, hex: number, holdFor = 0, hexL?: number) {
      castT = 0;
      hold = holdFor;
      both = TWO_HANDED[slot] || hexL !== undefined;
      flip = false;
      const R = arm("R");
      const L = arm("L");
      R.setPose(SLOT_POSES[slot]);
      L.setPose(both ? SLOT_POSES[slot] : FIST);
      R.glowMat.color.setHex(hex);
      L.glowMat.color.setHex(hexL ?? hex);
      spark.color.setHex(hex);
    },
    /** thumbs up or down while switching character */
    sign(up: boolean) {
      castT = 0;
      hold = 0;
      both = false;
      flip = !up;
      arm("R").setPose(THUMB_UP);
    },
    setCharacter(id: CharId) {
      if (want.R === id && want.L === id) return;
      want = { R: id, L: id };
      swapT = 0;
    },
    /** right arm wears one character, left arm the other */
    setFusion(a: CharId, b: CharId) {
      want = { R: a, L: b };
      swapT = 0;
    },
    setLight(sky: number, ground: number, intensity: number) {
      hemi.color.setHex(sky);
      hemi.groundColor.setHex(ground);
      hemi.intensity = intensity * 1.1;
    },
    resize(aspect: number, fov: number) {
      camera.aspect = aspect;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    },
    update(dt: number, t: number, bob: number) {
      // switching: arms drop out of view, change clothes, come back up
      swapT = Math.min(1, swapT + dt / 0.5);
      if (swapT >= 0.5 && (shown.R !== want.R || shown.L !== want.L)) {
        sets[shown.R].R.arm.visible = false;
        sets[shown.L].L.arm.visible = false;
        shown = { ...want };
        sets[shown.R].R.arm.visible = true;
        sets[shown.L].L.arm.visible = true;
        auraR.color.setHex(OUTFITS[shown.R].aura);
        auraL.color.setHex(OUTFITS[shown.L].aura);
      }
      const drop = Math.sin(Math.min(1, swapT) * Math.PI);

      if (hold > 0) hold -= dt;
      else castT = Math.min(1, castT + dt / 0.75);
      const k = castT < 0.18 ? castT / 0.18 : castT < 0.55 ? 1 : 1 - (castT - 0.55) / 0.45;
      const e = k * k * (3 - 2 * k);
      const R = arm("R");
      const L = arm("L");
      pose(R, REST_R, CAST_R, e, bob, 1, t, drop);
      pose(L, REST_L, CAST_L, both ? e : 0, bob + Math.PI, -1, t, drop);
      if (castT >= 1) {
        R.setPose(FIST);
        L.setPose(FIST);
      }
      spark.position.copy(R.arm.position).add(tmp.set(0, 0.1, -0.15));
      spark.intensity = e * 2.5;

      // idle effect, a different motion per character
      handPos.R.copy(R.arm.position).add(tmp.set(0, 0.06, -0.06));
      handPos.L.copy(L.arm.position).add(tmp.set(0, 0.06, -0.06));
      for (const a of aura) {
        const c = a.side > 0 ? handPos.R : handPos.L;
        const ph = t * 1.3 + a.seed;
        const f = ((ph % 1) + 1) % 1;
        const o = auraOffset(a.side > 0 ? shown.R : shown.L, a, t, f);
        a.m.position.set(c.x + o.x, c.y + o.y, c.z + o.z);
        a.m.scale.setScalar(Math.max(0.0001, o.s * (1 - drop)));
        a.m.rotation.set(t + a.seed, t * 0.7, 0);
      }
      auraR.opacity = auraL.opacity = 0.9;
    },
    dispose() {
      box.dispose();
      for (const m of mats.values()) m.dispose();
      auraR.dispose();
      auraL.dispose();
      for (const id of Object.keys(sets) as CharId[]) {
        sets[id].R.glowMat.dispose();
        sets[id].L.glowMat.dispose();
      }
    },
  };
}

export type Arms = ReturnType<typeof buildArms>;
