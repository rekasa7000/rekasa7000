import * as THREE from "three";

/**
 * The clearing around the tree, built from voxels in the site's palette:
 * a golden meadow, voxel pines and mountains fading into teal haze, drifting clouds,
 * and Carlos keeping watch from his rock. Day follows light mode; dusk follows dark mode.
 */

export const CLEARING = 40; // how far from the Elder Tree you can walk
const TS = 1; // ground voxel size
const EXTENT = 92;

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function h2(i: number, j: number) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise2(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = h2(xi, zi);
  const b = h2(xi + 1, zi);
  const c = h2(xi, zi + 1);
  const d = h2(xi + 1, zi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fz) + (a - b - c + d) * s(fx) * s(fz);
}

/** terrain height: flat clearing, then voxel hills stepping up toward the treeline */
export function groundHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < CLEARING + 1.5) return 0;
  const k = Math.min(1, (r - CLEARING - 1.5) / 10);
  const raw = (r - CLEARING - 1.5) * 0.38 + (noise2(x * 0.07, z * 0.07) * 4 + noise2(x * 0.19, z * 0.19)) * k;
  return Math.max(0, Math.floor(raw / TS) * TS);
}

/** height under any point, snapped to the voxel the point stands on */
export function groundAt(x: number, z: number) {
  return groundHeight((Math.floor(x / TS) + 0.5) * TS, (Math.floor(z / TS) + 0.5) * TS);
}

interface Palette {
  skyTop: number;
  skyMid: number;
  horizon: number;
  fog: number;
  sun: number;
  sunI: number;
  hemiSky: number;
  hemiGround: number;
  hemiI: number;
  sunDir: [number, number, number];
  stars: number;
  disc: number;
}

const DAY: Palette = {
  skyTop: 0x2c7a80,
  skyMid: 0x8cc6bd,
  horizon: 0xf6e8cf,
  fog: 0xdfe4d0,
  sun: 0xfff0d6,
  sunI: 2.3,
  hemiSky: 0xd4ece6,
  hemiGround: 0x8a5a36,
  hemiI: 1.25,
  sunDir: [0.55, 0.78, 0.45],
  stars: 0,
  disc: 0xfff6e0,
};

const DUSK: Palette = {
  skyTop: 0x011d1c,
  skyMid: 0x0d5c57,
  horizon: 0xff8a3d,
  fog: 0x264b45,
  sun: 0xffa060,
  sunI: 1.7,
  hemiSky: 0x6aa69d,
  hemiGround: 0x4a2c18,
  hemiI: 1.05,
  sunDir: [0.8, 0.26, 0.5],
  stars: 1,
  disc: 0xffb347,
};

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uSunColor;
varying vec3 vDir;
void main() {
  float y = vDir.y;
  vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.28, y));
  c = mix(c, uTop, smoothstep(0.25, 0.85, y));
  float s = max(0.0, dot(normalize(vDir), normalize(uSun)));
  c += uSunColor * (pow(s, 12.0) * 0.35 + pow(s, 3.0) * 0.12);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** where the trees stand, so rocks keep clear and the grass turns to soil around each trunk */
export interface Plot {
  x: number;
  z: number;
  soil: number;
}

export function buildWorld(scene: THREE.Scene, plots: Plot[], carlosAt: [number, number], shadowSize: number) {
  const rand = rng(7);
  const disposables: { dispose: () => void }[] = [];
  const box = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(box);
  const std = (opts: THREE.MeshLambertMaterialParameters = {}) => {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, ...opts });
    disposables.push(m);
    return m;
  };
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  /** an instanced pile of boxes from a list of [x,y,z,sx,sy,sz,color] */
  const boxes = (list: number[][], mat: THREE.Material, shadows = true) => {
    const mesh = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach(([x, y, z, sx, sy, sz, c, ry = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(sx, sy, sz);
      dummy.rotation.set(0, ry, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, col.setHex(c));
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    scene.add(mesh);
    disposables.push(mesh);
    return mesh;
  };

  /* ── sky, fog, light ── */

  const skyU = {
    uTop: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3() },
    uSunColor: { value: new THREE.Color() },
  };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: skyU,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyGeo = new THREE.SphereGeometry(500, 32, 16);
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);
  disposables.push(skyGeo, skyMat);

  scene.fog = new THREE.Fog(0xffffff, 70, 300);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const sc = sun.shadow.camera;
  sc.left = -52;
  sc.right = 52;
  sc.top = 52;
  sc.bottom = -52;
  sc.near = 1;
  sc.far = 340;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // a square sun, because everything here is a voxel
  const discMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const discGeo = new THREE.PlaneGeometry(1, 1);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.scale.setScalar(26);
  scene.add(disc);
  disposables.push(discMat, discGeo);

  // stars for dusk
  const starPos: number[] = [];
  for (let i = 0; i < 500; i++) {
    const u = rand() * Math.PI * 2;
    const v = 0.12 + rand() * 0.88;
    const r = 420;
    starPos.push(Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf3ebdd,
    size: 2.2,
    sizeAttenuation: false,
    fog: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);
  disposables.push(starGeo, starMat);

  /* ── ground: one grass voxel per column, soil underneath where hills rise ── */

  const GRASS = [0x9bb35a, 0xb5b35c, 0xc9a44a, 0x86ab5c, 0x6fae7f, 0xd4b45e];
  const caps: number[][] = [];
  const bodies: number[][] = [];
  const n = Math.ceil(EXTENT / TS);
  for (let gx = -n; gx < n; gx++)
    for (let gz = -n; gz < n; gz++) {
      const x = (gx + 0.5) * TS;
      const z = (gz + 0.5) * TS;
      const r = Math.hypot(x, z);
      if (r > EXTENT) continue;
      const h = groundHeight(x, z);
      const v = noise2(x * 0.09, z * 0.09) * 0.75 + h2(gx, gz) * 0.35;
      let c = GRASS[Math.min(GRASS.length - 1, Math.floor(v * GRASS.length))];
      for (const p of plots)
        if (Math.hypot(x - p.x, z - p.z) < p.soil + noise2(x, z) * 1.8) c = h2(gx, gz + 9) < 0.5 ? 0x7a4a2b : 0x8a5a36; // bare soil around the roots
      caps.push([x, h - TS / 2, z, TS, TS, TS, c]);
      if (h > 0) {
        const stripe = h2(gx + 3, gz) < 0.5 ? 0x7a4a2b : 0x6b4526;
        bodies.push([x, (h - TS) / 2 - TS / 2, z, TS, h, TS, stripe]);
      }
    }
  const ground = boxes(caps, std(), false);
  ground.castShadow = false;
  if (bodies.length) boxes(bodies, std(), false);
  const groundBase = new Float32Array(caps.length * 3);
  groundBase.set(ground.instanceColor!.array as Float32Array);
  const groundPos = caps.map((c) => [c[0], c[2]]);

  /* ── meadow: grass tufts and flowers ── */

  const tufts: number[][] = [];
  const blooms: number[][] = [];
  const FLOWERS = [0xe58aa0, 0xf3ebdd, 0xff6a1f, 0x9a86d6, 0xf5bd4a, 0xf4a3b5];
  for (let i = 0; i < 7000; i++) {
    const a = rand() * Math.PI * 2;
    const r = 6 + Math.sqrt(rand()) * (CLEARING + 4);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const gy = groundAt(x, z);
    const tall = 0.25 + rand() * 0.35;
    const g = GRASS[Math.floor(rand() * GRASS.length)];
    tufts.push([x, gy + tall / 2, z, 0.09, tall, 0.09, g, rand() * 3]);
    if (rand() < 0.16) {
      const fx = x + 0.15;
      const stem = 0.3 + rand() * 0.25;
      tufts.push([fx, gy + stem / 2, z, 0.05, stem, 0.05, 0x3d7f56]);
      blooms.push([fx, gy + stem + 0.06, z, 0.17, 0.12, 0.17, FLOWERS[Math.floor(rand() * FLOWERS.length)], rand() * 3]);
    }
  }
  boxes(tufts, std(), false);
  boxes(blooms, std(), false);

  /* ── rocks ── */

  const colliders: { x: number; z: number; r: number }[] = [];
  const rocks: number[][] = [];
  const ROCK = [0xcfc8b6, 0xb5ad9b, 0x9f9886];
  const rock = (x: number, z: number, s: number, collide = true) => {
    const gy = groundAt(x, z);
    rocks.push([x, gy + s * 0.35, z, s * 1.3, s * 0.8, s, ROCK[0], rand()]);
    rocks.push([x + s * 0.3, gy + s * 0.75, z - s * 0.1, s * 0.8, s * 0.55, s * 0.75, ROCK[1], rand()]);
    rocks.push([x - s * 0.35, gy + s * 0.2, z + s * 0.3, s * 0.7, s * 0.45, s * 0.6, ROCK[2], rand()]);
    if (collide) colliders.push({ x, z, r: s * 0.85 });
  };
  for (let i = 0, placed = 0; i < 200 && placed < 22; i++) {
    const a = rand() * Math.PI * 2;
    const r = 14 + rand() * 27;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (plots.some((p) => Math.hypot(x - p.x, z - p.z) < p.soil + 3)) continue;
    if (Math.hypot(x - carlosAt[0], z - carlosAt[1]) < 4) continue;
    rock(x, z, 0.5 + rand() * 1.1, r < CLEARING);
    placed++;
  }
  // Carlos's rock: one flat slab to sit on, pebbles round the foot
  const CARLOS = carlosAt;
  {
    const [x, z] = CARLOS;
    rocks.push([x, 0.5, z, 2.3, 1.0, 1.9, ROCK[0], 0.3]);
    rocks.push([x + 0.9, 0.25, z + 0.8, 1.0, 0.5, 0.8, ROCK[1], 0.9]);
    rocks.push([x - 1.1, 0.2, z - 0.5, 0.8, 0.4, 0.9, ROCK[2], 0.2]);
    colliders.push({ x, z, r: 1.5 });
  }
  boxes(rocks, std());

  /* ── pines on the hills ── */

  const pines: number[][] = [];
  const PINE = [0x2a5c3d, 0x2f6a46, 0x1f4f3e, 0x2c5f55, 0x356f4a];
  for (let i = 0; i < 230; i++) {
    const a = rand() * Math.PI * 2;
    const r = CLEARING + 4 + rand() * (EXTENT - CLEARING - 8);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const gy = groundAt(x, z);
    const s = 0.9 + rand() * 0.9 + (r - CLEARING) * 0.012;
    const c = PINE[Math.floor(rand() * PINE.length)];
    const ry = rand() * Math.PI;
    pines.push([x, gy + 0.9 * s, z, 0.45 * s, 1.8 * s, 0.45 * s, 0x5a3a22, ry]);
    const layers = 5;
    for (let l = 0; l < layers; l++) {
      const w = (3.2 - l * 0.6) * s;
      pines.push([x, gy + (1.7 + l * 0.95) * s, z, w, 0.95 * s, w, l % 2 ? c : PINE[(PINE.indexOf(c) + 1) % PINE.length], ry]);
    }
    pines.push([x, gy + (1.7 + layers * 0.95) * s, z, 0.35 * s, 0.7 * s, 0.35 * s, c, ry]);
  }
  boxes(pines, std());

  /* ── mountains: stepped teal blocks fading into haze ── */

  const peaks: number[][] = [];
  const MTN = [0x2f6f70, 0x3d7a74, 0x2a5f63, 0x467f78];
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rand() * 0.15;
    const r = 170 + rand() * 70;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const H = 30 + rand() * 55;
    const W = 34 + rand() * 30;
    const c = MTN[Math.floor(rand() * MTN.length)];
    const steps = 5;
    for (let s = 0; s < steps; s++) {
      const k = 1 - s / steps;
      peaks.push([x, (H * s) / steps + H / steps / 2 - 2, z, W * k, H / steps + 0.5, W * k * 0.8, c, a]);
    }
    if (H > 62) peaks.push([x, H + 1, z, W * 0.2, 3, W * 0.16, 0xf3ebdd, a]);
  }
  boxes(peaks, std(), false);

  /* ── clouds ── */

  const cloudMat = std({ fog: false, emissive: 0x3a3a30 });
  const clouds = new THREE.Group();
  const cloudList: number[][] = [];
  for (let i = 0; i < 14; i++) {
    const a = rand() * Math.PI * 2;
    const r = 90 + rand() * 150;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = 70 + rand() * 40;
    const s = 4 + rand() * 6;
    const puffs = 4 + Math.floor(rand() * 4);
    for (let p = 0; p < puffs; p++) {
      cloudList.push([
        x + (p - puffs / 2) * s * 0.9,
        y + (p % 2) * s * 0.4,
        z + (rand() - 0.5) * s,
        s * (1.2 + rand()),
        s * (0.7 + rand() * 0.5),
        s * (1 + rand() * 0.6),
        p % 2 ? 0xfbf6ec : 0xf3ebdd,
      ]);
    }
  }
  const cloudMesh = boxes(cloudList, cloudMat, false);
  scene.remove(cloudMesh);
  clouds.add(cloudMesh);
  scene.add(clouds);

  /* ── Carlos: white cat, grey cap and patch, black sunglasses ── */

  const carlos = new THREE.Group();
  const head = new THREE.Group();
  const u = 0.11;
  const part = (g: THREE.Group, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number) => {
    const m = new THREE.Mesh(box, std({ color: c }));
    m.position.set(x * u, y * u, z * u);
    m.scale.set(sx * u, sy * u, sz * u);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const WHITE = 0xf7f3ea;
  const GREY = 0xa9a9a9;
  part(carlos, 0, 3, 0, 5, 6, 5, WHITE); // body
  part(carlos, 0, 1, 0.3, 6, 2, 5.6, WHITE); // haunches
  part(carlos, -2.55, 3.5, 0.5, 0.3, 2.6, 2.4, GREY); // side patch
  part(carlos, -1.2, 1.4, 2.7, 1.3, 2.8, 1.3, WHITE); // front legs
  part(carlos, 1.2, 1.4, 2.7, 1.3, 2.8, 1.3, WHITE);
  // tail curling round the front
  part(carlos, 3.4, 0.6, 0.5, 1.2, 1.2, 4.5, WHITE);
  part(carlos, 2.6, 0.6, 3.1, 2.4, 1.2, 1.2, WHITE);
  part(carlos, 1.2, 0.6, 3.6, 1.6, 1.1, 1.1, GREY);
  head.position.set(0, 8.1 * u, 0.2 * u);
  part(head, 0, 0, 0, 6.2, 4.8, 5.2, WHITE);
  part(head, 0, 2.05, 0, 6.3, 1, 5.3, GREY); // grey cap
  part(head, -1.2, 2.2, 1.4, 0.7, 0.8, 2.6, 0x8d8d8d); // stripes
  part(head, 0, 2.2, 1.4, 0.7, 0.8, 2.6, 0x8d8d8d);
  part(head, 1.2, 2.2, 1.4, 0.7, 0.8, 2.6, 0x8d8d8d);
  part(head, -2.2, 3.4, -0.4, 1.8, 2, 1.2, GREY); // ears
  part(head, 2.2, 3.4, -0.4, 1.8, 2, 1.2, GREY);
  part(head, -2.2, 3.3, 0.25, 1, 1.2, 0.2, 0xf4a3b5);
  part(head, 2.2, 3.3, 0.25, 1, 1.2, 0.2, 0xf4a3b5);
  part(head, 0, 0.5, 2.7, 5.8, 0.7, 0.3, 0x111111); // sunglasses
  part(head, -1.5, 0.2, 2.75, 2.2, 1.4, 0.3, 0x111111);
  part(head, 1.5, 0.2, 2.75, 2.2, 1.4, 0.3, 0x111111);
  part(head, -1.9, 0.55, 2.92, 0.6, 0.35, 0.05, 0x5f6f6c); // glint
  part(head, 0, -0.8, 2.72, 0.7, 0.5, 0.2, 0xf4a3b5); // nose
  part(head, 0, -1.5, 2.65, 1.4, 0.25, 0.1, 0x013230); // smile
  carlos.add(head);
  const carlosY = 1.0;
  carlos.position.set(CARLOS[0], carlosY, CARLOS[1]);
  carlos.lookAt(0, carlosY, 0);
  carlos.scale.setScalar(1.15);
  scene.add(carlos);
  let hop = 0;
  let hopV = 0;
  let look = 0;
  const lookTarget = new THREE.Vector3();

  /* ── palette ── */

  let dusk = false;
  const setPalette = (isDusk: boolean) => {
    dusk = isDusk;
    const p = isDusk ? DUSK : DAY;
    skyU.uTop.value.setHex(p.skyTop);
    skyU.uMid.value.setHex(p.skyMid);
    skyU.uHorizon.value.setHex(p.horizon);
    skyU.uSun.value.set(...p.sunDir).normalize();
    skyU.uSunColor.value.setHex(p.disc);
    (scene.fog as THREE.Fog).color.setHex(p.fog);
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiI;
    sun.color.setHex(p.sun);
    sun.intensity = p.sunI;
    sun.position.set(...p.sunDir).normalize().multiplyScalar(160);
    discMat.color.setHex(p.disc);
    disc.position.set(...p.sunDir).normalize().multiplyScalar(400);
    starMat.opacity = p.stars;
    cloudMat.color.setHex(isDusk ? 0x4f7a74 : 0xffffff);
    cloudMat.emissive.setHex(isDusk ? 0x16302d : 0x3a3a30);
  };
  setPalette(false);

  /* ── scorch marks on the grass, healed by regrowth ── */

  const gcol = ground.instanceColor!.array as Float32Array;
  const scorch = (x: number, z: number, r: number) => {
    for (let i = 0; i < groundPos.length; i++) {
      const dx = groundPos[i][0] - x;
      const dz = groundPos[i][1] - z;
      const d = Math.hypot(dx, dz);
      if (d > r) continue;
      const k = (1 - d / r) * (0.6 + Math.random() * 0.4);
      const o = i * 3;
      gcol[o] *= 1 - k * 0.85;
      gcol[o + 1] *= 1 - k * 0.88;
      gcol[o + 2] *= 1 - k * 0.9;
    }
    ground.instanceColor!.needsUpdate = true;
  };
  const heal = () => {
    gcol.set(groundBase);
    ground.instanceColor!.needsUpdate = true;
  };

  return {
    colliders,
    carlos,
    setPalette,
    get dusk() {
      return dusk;
    },
    scorch,
    heal,
    /** Carlos turns his head toward the last bang, and jumps if it was a big one */
    startle(x: number, z: number, jump: number) {
      lookTarget.set(x, 0, z);
      const local = carlos.worldToLocal(lookTarget.clone().setY(carlos.position.y));
      look = Math.max(-0.9, Math.min(0.9, Math.atan2(local.x, local.z)));
      if (jump > 0 && hop <= 0.001) hopV = 2.2 * jump;
    },
    update(t: number, dt: number, camera: THREE.Camera) {
      clouds.rotation.y = t * 0.004;
      disc.lookAt(camera.position);
      // keep the shadow box centred on the clearing
      sun.target.position.set(0, 0, 0);
      hopV -= 14 * dt;
      hop = Math.max(0, hop + hopV * dt);
      if (hop === 0) hopV = 0;
      carlos.position.y = carlosY + hop;
      head.rotation.y += (look - head.rotation.y) * Math.min(1, dt * 4);
      head.rotation.z = Math.sin(t * 0.8) * 0.04;
      look *= Math.exp(-dt * 0.3);
      sky.position.copy(camera.position);
      stars.position.copy(camera.position);
    },
    dispose() {
      for (const d of disposables) d.dispose();
      carlos.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose();
      });
    },
  };
}

export type World = ReturnType<typeof buildWorld>;
