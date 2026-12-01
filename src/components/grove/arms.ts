import * as THREE from "three";
import type { SpellId } from "./spells";

/**
 * First-person voxel arms in a teal hoodie with orange cuffs. They rest as fists at the
 * bottom of the screen and, on a cast, thrust forward making the spell's own hand sign.
 * Drawn in their own pass so they never clip into the tree.
 */

type Finger = "thumb" | "index" | "middle" | "ring" | "pinky";
type Pose = Record<Finger, boolean> & { flip?: boolean };

const P = (t: boolean, i: boolean, m: boolean, r: boolean, p: boolean, flip = false): Pose => ({
  thumb: t,
  index: i,
  middle: m,
  ring: r,
  pinky: p,
  flip,
});

const POSES: Record<SpellId | "fist", Pose> = {
  fist: P(false, false, false, false, false),
  fireball: P(true, true, true, true, true),
  meteor: P(false, false, false, false, false),
  lightning: P(false, true, false, false, false),
  frost: P(false, true, true, false, false),
  gust: P(true, true, false, false, true),
  void: P(true, false, false, false, false, true),
  regrow: P(true, false, false, false, false),
};

const TWO_HANDED: Partial<Record<SpellId, boolean>> = { meteor: true, void: true, gust: true };

const SKIN = 0xe7b08a;
const SKIN_DARK = 0xc98f6b;
const SLEEVE = 0x0d5c57;
const SLEEVE_DARK = 0x013230;
const CUFF = 0xff6a1f;

function buildArm(box: THREE.BoxGeometry, mats: Map<number, THREE.Material>) {
  const mat = (c: number) => {
    let m = mats.get(c);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color: c });
      mats.set(c, m);
    }
    return m;
  };
  const cube = (parent: THREE.Object3D, c: number, s: [number, number, number], p: [number, number, number]) => {
    const m = new THREE.Mesh(box, mat(c));
    m.scale.set(...s);
    m.position.set(...p);
    parent.add(m);
    return m;
  };

  const arm = new THREE.Group();
  // sleeve runs back toward the camera from the wrist
  cube(arm, SLEEVE, [0.17, 0.17, 0.5], [0, 0, 0.27]);
  cube(arm, SLEEVE_DARK, [0.172, 0.05, 0.5], [0, -0.065, 0.27]);
  cube(arm, CUFF, [0.185, 0.185, 0.06], [0, 0, 0.03]);

  const hand = new THREE.Group();
  arm.add(hand);
  // palm faces away from the viewer, fingers up; the viewer sees the back of the hand
  cube(hand, SKIN, [0.15, 0.16, 0.065], [0, 0.08, 0]);
  const fingers = {} as Record<Finger, { up: THREE.Mesh; curl: THREE.Mesh }>;
  const xs: Record<Exclude<Finger, "thumb">, number> = { index: -0.054, middle: -0.018, ring: 0.018, pinky: 0.054 };
  const len: Record<Exclude<Finger, "thumb">, number> = { index: 0.11, middle: 0.125, ring: 0.115, pinky: 0.09 };
  for (const f of ["index", "middle", "ring", "pinky"] as const) {
    fingers[f] = {
      up: cube(hand, f === "middle" || f === "pinky" ? SKIN_DARK : SKIN, [0.034, len[f], 0.045], [xs[f], 0.16 + len[f] / 2, 0]),
      curl: cube(hand, SKIN_DARK, [0.034, 0.045, 0.07], [xs[f], 0.17, -0.025]),
    };
  }
  fingers.thumb = {
    up: cube(hand, SKIN, [0.038, 0.1, 0.045], [-0.1, 0.13, -0.005]),
    curl: cube(hand, SKIN_DARK, [0.05, 0.04, 0.06], [-0.06, 0.09, -0.045]),
  };
  fingers.thumb.up.rotation.z = 0.45;

  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.Mesh(box, glowMat);
  glow.scale.set(0.13, 0.13, 0.02);
  glow.position.set(0, 0.09, -0.04);
  hand.add(glow);

  const setPose = (p: Pose) => {
    for (const f of Object.keys(fingers) as Finger[]) {
      fingers[f].up.visible = p[f];
      fingers[f].curl.visible = !p[f];
    }
  };
  setPose(POSES.fist);
  return { arm, hand, glow, glowMat, setPose };
}

export function buildArms() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x553322, 1.2);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(0.6, 1, 0.8);
  const spark = new THREE.PointLight(0xff6a1f, 0, 2.5, 1.5);
  scene.add(hemi, key, spark, camera);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const mats = new Map<number, THREE.Material>();
  const R = buildArm(box, mats);
  const L = buildArm(box, mats);
  R.arm.scale.setScalar(0.6);
  L.arm.scale.set(-0.6, 0.6, 0.6); // mirrored for the left hand
  scene.add(R.arm, L.arm);

  const REST_R = new THREE.Vector3(0.29, -0.29, -0.6);
  const REST_L = new THREE.Vector3(-0.29, -0.3, -0.62);
  const CAST_R = new THREE.Vector3(0.15, -0.13, -0.64);
  const CAST_L = new THREE.Vector3(-0.15, -0.14, -0.66);

  let castT = 1;
  let both = false;
  let spell: SpellId = "fireball";
  const color = new THREE.Color();
  const tmp = new THREE.Vector3();

  const pose = (a: ReturnType<typeof buildArm>, rest: THREE.Vector3, cast: THREE.Vector3, k: number, bob: number, side: number, t: number) => {
    tmp.lerpVectors(rest, cast, k);
    a.arm.position.set(tmp.x + Math.sin(bob) * 0.012 * side, tmp.y + Math.abs(Math.cos(bob)) * 0.015 + Math.sin(t * 1.6) * 0.004, tmp.z);
    // resting: knuckles forward like a raised fist; casting: palm pushed at the target
    // the sleeve dips toward the bottom of the screen so it never fills the view
    a.arm.rotation.x = 0.6 * (1 - k) + 0.35 * k;
    a.arm.rotation.y = -0.18 * side * (1 - k) - 0.05 * side * k;
    a.hand.rotation.x = -1.35 * (1 - k);
    a.hand.rotation.z = k > 0.5 && POSES[spell].flip ? Math.PI : 0;
    a.glowMat.opacity = k * 0.85;
  };

  return {
    scene,
    camera,
    /** a world-space-free offset of the casting hand, for spawning spell effects */
    handOffset: new THREE.Vector3(0.16, -0.1, -0.8),
    cast(id: SpellId, hex: number) {
      spell = id;
      both = !!TWO_HANDED[id];
      castT = 0;
      color.setHex(hex);
      R.setPose(POSES[id]);
      L.setPose(both ? POSES[id] : POSES.fist);
      R.glowMat.color.copy(color);
      L.glowMat.color.copy(color);
      spark.color.copy(color);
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
      castT = Math.min(1, castT + dt / 0.75);
      // quick thrust, short hold, slower return
      const k = castT < 0.18 ? castT / 0.18 : castT < 0.55 ? 1 : 1 - (castT - 0.55) / 0.45;
      const e = k * k * (3 - 2 * k);
      pose(R, REST_R, CAST_R, e, bob, 1, t);
      pose(L, REST_L, CAST_L, both ? e : 0, bob + Math.PI, -1, t);
      if (castT >= 1) {
        R.setPose(POSES.fist);
        L.setPose(POSES.fist);
      }
      spark.position.copy(R.arm.position).add(tmp.set(0, 0.1, -0.15));
      spark.intensity = e * 2.5;
    },
    dispose() {
      box.dispose();
      for (const m of mats.values()) m.dispose();
      R.glowMat.dispose();
      L.glowMat.dispose();
    },
  };
}

export type Arms = ReturnType<typeof buildArms>;
