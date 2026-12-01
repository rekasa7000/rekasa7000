import * as THREE from "three";
import { glowBox, glowMaterial, writeTS } from "./tree";

/** Effects: loose voxels that tumble and settle, square particles, and felled chunks of tree. */

export type GroundFn = (x: number, z: number) => number;

/* ── debris: physical voxels ── */

export interface DebrisOpts {
  life?: number;
  /** edge length in metres */
  size?: number;
  grav?: number;
  drag?: number;
  glow?: number;
  spin?: number;
  /** 1: swallowed by the hole, 2: held in orbit around it */
  pulled?: 0 | 1 | 2;
  /** a group id, so a later effect (a slam) can find these pieces again */
  tag?: number;
  /** how much the wind pushes it (leaves: 1, wood: small) */
  float?: number;
}

export class Debris {
  mesh: THREE.InstancedMesh;
  count = 0;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private vz: Float32Array;
  private rx: Float32Array;
  private ry: Float32Array;
  private rz: Float32Array;
  private wx: Float32Array;
  private wy: Float32Array;
  private wz: Float32Array;
  private life: Float32Array;
  private size: Float32Array;
  private grav: Float32Array;
  private drag: Float32Array;
  private flt: Float32Array;
  private pulled: Uint8Array;
  private tag: Uint16Array;
  private col: Float32Array;
  private glow: Float32Array;
  private glowAttr: THREE.InstancedBufferAttribute;
  private mat: Float32Array;

  constructor(
    scene: THREE.Scene,
    public cap: number,
  ) {
    const f = () => new Float32Array(cap);
    this.px = f();
    this.py = f();
    this.pz = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.rx = f();
    this.ry = f();
    this.rz = f();
    this.wx = f();
    this.wy = f();
    this.wz = f();
    this.life = f();
    this.size = f();
    this.grav = f();
    this.drag = f();
    this.flt = f();
    this.pulled = new Uint8Array(cap);
    this.tag = new Uint16Array(cap);
    const { geo, glow } = glowBox(cap);
    this.glowAttr = glow;
    this.glow = glow.array as Float32Array;
    this.mesh = new THREE.InstancedMesh(geo, glowMaterial(), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.col = this.mesh.instanceColor.array as Float32Array;
    this.mat = this.mesh.instanceMatrix.array as Float32Array;
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    o: DebrisOpts = {},
  ) {
    if (this.count >= this.cap) return false;
    const i = this.count++;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.rx[i] = Math.random() * 6;
    this.ry[i] = Math.random() * 6;
    this.rz[i] = Math.random() * 6;
    const spin = o.spin ?? 6;
    this.wx[i] = (Math.random() - 0.5) * spin;
    this.wy[i] = (Math.random() - 0.5) * spin;
    this.wz[i] = (Math.random() - 0.5) * spin;
    this.life[i] = (o.life ?? 7) * (0.8 + Math.random() * 0.4);
    this.size[i] = o.size ?? 0.28;
    this.grav[i] = o.grav ?? 18;
    this.drag[i] = o.drag ?? 0.15;
    this.flt[i] = o.float ?? 0.1;
    this.pulled[i] = o.pulled ?? 0;
    this.tag[i] = o.tag ?? 0;
    this.col[i * 3] = r;
    this.col[i * 3 + 1] = g;
    this.col[i * 3 + 2] = b;
    this.glow[i] = o.glow ?? 0;
    return true;
  }

  get free() {
    return this.cap - this.count;
  }

  /** shorten every life, used when the tree regrows so the old pieces clear away */
  fadeAll(max: number) {
    for (let i = 0; i < this.count; i++) this.life[i] = Math.min(this.life[i], max * (0.4 + Math.random() * 0.6));
  }

  /** everything with this tag drops hard */
  slam(tag: number, vy: number, grav: number) {
    for (let i = 0; i < this.count; i++)
      if (this.tag[i] === tag) {
        this.vy[i] = vy * (0.8 + Math.random() * 0.4);
        this.vx[i] *= 0.2;
        this.vz[i] *= 0.2;
        this.grav[i] = grav;
        this.drag[i] = 0.05;
        this.tag[i] = 0;
      }
  }

  /** let go of everything in orbit, flinging it outward from the centre */
  release(x: number, y: number, z: number, speed: number) {
    for (let i = 0; i < this.count; i++) {
      if (this.pulled[i] !== 2) continue;
      this.pulled[i] = 0;
      const dx = this.px[i] - x;
      const dy = this.py[i] - y;
      const dz = this.pz[i] - z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const s = speed * (0.6 + Math.random() * 0.8);
      this.vx[i] = (dx / d) * s;
      this.vy[i] = (dy / d) * s + speed * 0.3;
      this.vz[i] = (dz / d) * s;
      this.life[i] = Math.max(this.life[i], 6);
    }
  }

  /** shove loose pieces near a point, along a direction or straight out from it */
  impulse(x: number, y: number, z: number, r: number, strength: number, dir?: { x: number; z: number }) {
    for (let i = 0; i < this.count; i++) {
      if (this.pulled[i]) continue;
      const dx = this.px[i] - x;
      const dy = this.py[i] - y;
      const dz = this.pz[i] - z;
      const d = Math.hypot(dx, dy, dz);
      if (d > r) continue;
      const k = strength * (1 - d / r);
      if (dir) {
        this.vx[i] += dir.x * k;
        this.vz[i] += dir.z * k;
      } else {
        this.vx[i] += (dx / (d || 1)) * k;
        this.vz[i] += (dz / (d || 1)) * k;
      }
      this.vy[i] += k * 0.45;
      this.wx[i] += (Math.random() - 0.5) * k;
      this.wz[i] += (Math.random() - 0.5) * k;
    }
  }

  /** spin loose pieces around an upright axis and lift them: a twister */
  swirl(x: number, z: number, r: number, spin: number, lift: number, dt: number) {
    for (let i = 0; i < this.count; i++) {
      if (this.pulled[i]) continue;
      const dx = this.px[i] - x;
      const dz = this.pz[i] - z;
      const d = Math.hypot(dx, dz);
      if (d > r || this.py[i] > 22) continue;
      const k = 1 - d / r;
      const inv = 1 / (d || 1);
      // round the axis, a little inward, and up
      this.vx[i] += (-dz * inv * spin - dx * inv * spin * 0.35) * k * dt;
      this.vz[i] += (dx * inv * spin - dz * inv * spin * 0.35) * k * dt;
      this.vy[i] += lift * k * dt;
      this.life[i] = Math.max(this.life[i], 2);
    }
  }

  private kill(i: number) {
    const j = --this.count;
    if (i === j) return;
    this.px[i] = this.px[j];
    this.py[i] = this.py[j];
    this.pz[i] = this.pz[j];
    this.vx[i] = this.vx[j];
    this.vy[i] = this.vy[j];
    this.vz[i] = this.vz[j];
    this.rx[i] = this.rx[j];
    this.ry[i] = this.ry[j];
    this.rz[i] = this.rz[j];
    this.wx[i] = this.wx[j];
    this.wy[i] = this.wy[j];
    this.wz[i] = this.wz[j];
    this.life[i] = this.life[j];
    this.size[i] = this.size[j];
    this.grav[i] = this.grav[j];
    this.drag[i] = this.drag[j];
    this.flt[i] = this.flt[j];
    this.pulled[i] = this.pulled[j];
    this.tag[i] = this.tag[j];
    this.col[i * 3] = this.col[j * 3];
    this.col[i * 3 + 1] = this.col[j * 3 + 1];
    this.col[i * 3 + 2] = this.col[j * 3 + 2];
    this.glow[i] = this.glow[j];
  }

  update(
    dt: number,
    ground: GroundFn,
    wind: THREE.Vector3,
    hole: { x: number; y: number; z: number; on: boolean; ring: number },
    onSwallow: (x: number, y: number, z: number) => void,
  ) {
    const m = this.mat;
    for (let i = this.count - 1; i >= 0; i--) {
      let life = (this.life[i] -= dt);
      if (this.pulled[i]) {
        if (!hole.on) {
          this.kill(i);
          continue;
        }
        const dx = hole.x - this.px[i];
        const dy = hole.y - this.py[i];
        const dz = hole.z - this.pz[i];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
        const orbit = this.pulled[i] === 2;
        if (!orbit && d < 0.35) {
          onSwallow(this.px[i], this.py[i], this.pz[i]);
          this.kill(i);
          continue;
        }
        // orbiting pieces are pushed back out once they get close, so they circle
        const a = orbit ? (d < hole.ring ? -30 : 22) : Math.min(90, 26 / (d * 0.6 + 0.2));
        // pull in, with a swirl around the vertical axis
        this.vx[i] += ((dx / d) * a - (dz / d) * a * 0.55) * dt;
        this.vy[i] += (dy / d) * a * dt;
        this.vz[i] += ((dz / d) * a + (dx / d) * a * 0.55) * dt;
        const damp = Math.exp(-dt * 1.6);
        this.vx[i] *= damp;
        this.vy[i] *= damp;
        this.vz[i] *= damp;
        if (!orbit) life = Math.min(life, d * 1.2);
        else this.life[i] = Math.max(this.life[i], 1.5);
      } else {
        const k = this.drag[i];
        const fl = this.flt[i];
        this.vx[i] += ((wind.x * fl - this.vx[i]) * k) * dt;
        this.vz[i] += ((wind.z * fl - this.vz[i]) * k) * dt;
        this.vy[i] += (-this.grav[i] - this.vy[i] * k) * dt;
      }
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      this.rx[i] += this.wx[i] * dt;
      this.ry[i] += this.wy[i] * dt;
      this.rz[i] += this.wz[i] * dt;
      const s = this.size[i] * Math.max(0, Math.min(1, life));
      if (!this.pulled[i]) {
        const gy = ground(this.px[i], this.pz[i]) + s * 0.5;
        if (this.py[i] < gy) {
          this.py[i] = gy;
          if (this.vy[i] < -1.5) {
            this.vy[i] *= -0.28;
            this.vx[i] *= 0.6;
            this.vz[i] *= 0.6;
            this.wx[i] *= 0.6;
            this.wy[i] *= 0.6;
            this.wz[i] *= 0.6;
          } else {
            // resting: lie flat-ish and stop
            this.vy[i] = 0;
            this.vx[i] *= Math.exp(-dt * 8);
            this.vz[i] *= Math.exp(-dt * 8);
            this.wx[i] *= Math.exp(-dt * 10);
            this.wy[i] *= Math.exp(-dt * 10);
            this.wz[i] *= Math.exp(-dt * 10);
          }
        }
      }
      if (this.glow[i] > 0) this.glow[i] = Math.max(0, this.glow[i] - dt * 0.18);
      if (life <= 0) {
        this.kill(i);
        continue;
      }
      // matrix from XYZ euler, scaled
      const a = Math.cos(this.rx[i]);
      const b = Math.sin(this.rx[i]);
      const c = Math.cos(this.ry[i]);
      const d = Math.sin(this.ry[i]);
      const e = Math.cos(this.rz[i]);
      const f = Math.sin(this.rz[i]);
      const ae = a * e;
      const af = a * f;
      const be = b * e;
      const bf = b * f;
      const o = i * 16;
      m[o] = c * e * s;
      m[o + 1] = (af + be * d) * s;
      m[o + 2] = (bf - ae * d) * s;
      m[o + 3] = 0;
      m[o + 4] = -c * f * s;
      m[o + 5] = (ae - bf * d) * s;
      m[o + 6] = (be + af * d) * s;
      m[o + 7] = 0;
      m[o + 8] = d * s;
      m[o + 9] = -b * c * s;
      m[o + 10] = a * c * s;
      m[o + 11] = 0;
      m[o + 12] = this.px[i];
      m[o + 13] = this.py[i];
      m[o + 14] = this.pz[i];
      m[o + 15] = 1;
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.glowAttr.needsUpdate = true;
  }
}

/* ── particles: square points, so even the sparks look like voxels ── */

const VERT = /* glsl */ `
attribute float size;
attribute vec4 tint;
uniform float uScale;
uniform float uNear;
uniform float uFar;
varying vec4 vTint;
varying float vFog;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = max(0.1, -mv.z);
  // capped, and faded out right in front of the camera, so nothing fills the screen
  gl_PointSize = min(size * uScale / depth, 90.0);
  vTint = tint;
  vTint.a *= smoothstep(0.8, 3.0, depth);
  vFog = smoothstep(uNear, uFar, -mv.z);
}`;

const FRAG = /* glsl */ `
uniform vec3 uFogColor;
uniform float uAdditive;
varying vec4 vTint;
varying float vFog;
void main() {
  if (vTint.a <= 0.003) discard;
  vec3 c = mix(vTint.rgb, uFogColor, vFog * (1.0 - uAdditive));
  gl_FragColor = vec4(c, vTint.a * (1.0 - vFog * uAdditive));
  #include <colorspace_fragment>
}`;

export interface ParticleOpts {
  life: number;
  size: number;
  /** size at the end of its life, as a multiple */
  grow?: number;
  /** start and end colour, linear */
  c0: [number, number, number];
  c1?: [number, number, number];
  alpha?: number;
  grav?: number;
  drag?: number;
}

export class Particles {
  points: THREE.Points;
  uniforms: {
    uScale: { value: number };
    uNear: { value: number };
    uFar: { value: number };
    uFogColor: { value: THREE.Color };
    uAdditive: { value: number };
  };
  count = 0;
  private pos: Float32Array;
  private tint: Float32Array;
  private sz: Float32Array;
  private v: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private s0: Float32Array;
  private s1: Float32Array;
  private c: Float32Array;
  private a0: Float32Array;
  private g: Float32Array;
  private dr: Float32Array;
  private geo: THREE.BufferGeometry;

  constructor(
    scene: THREE.Scene,
    public cap: number,
    additive: boolean,
  ) {
    this.pos = new Float32Array(cap * 3);
    this.tint = new Float32Array(cap * 4);
    this.sz = new Float32Array(cap);
    this.v = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.s0 = new Float32Array(cap);
    this.s1 = new Float32Array(cap);
    this.c = new Float32Array(cap * 6);
    this.a0 = new Float32Array(cap);
    this.g = new Float32Array(cap);
    this.dr = new Float32Array(cap);
    const geo = (this.geo = new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("tint", new THREE.BufferAttribute(this.tint, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("size", new THREE.BufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.uniforms = {
      uScale: { value: 400 },
      uNear: { value: 40 },
      uFar: { value: 190 },
      uFogColor: { value: new THREE.Color() },
      uAdditive: { value: additive ? 1 : 0 },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
    scene.add(this.points);
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, o: ParticleOpts) {
    if (this.count >= this.cap) return;
    const i = this.count++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.v[i * 3] = vx;
    this.v[i * 3 + 1] = vy;
    this.v[i * 3 + 2] = vz;
    this.life[i] = this.max[i] = o.life * (0.75 + Math.random() * 0.5);
    this.s0[i] = o.size;
    this.s1[i] = o.size * (o.grow ?? 1);
    const c1 = o.c1 ?? o.c0;
    this.c.set([o.c0[0], o.c0[1], o.c0[2], c1[0], c1[1], c1[2]], i * 6);
    this.a0[i] = o.alpha ?? 1;
    this.g[i] = o.grav ?? 0;
    this.dr[i] = o.drag ?? 0.5;
  }

  private kill(i: number) {
    const j = --this.count;
    if (i === j) return;
    for (let k = 0; k < 3; k++) {
      this.pos[i * 3 + k] = this.pos[j * 3 + k];
      this.v[i * 3 + k] = this.v[j * 3 + k];
    }
    for (let k = 0; k < 6; k++) this.c[i * 6 + k] = this.c[j * 6 + k];
    this.life[i] = this.life[j];
    this.max[i] = this.max[j];
    this.s0[i] = this.s0[j];
    this.s1[i] = this.s1[j];
    this.a0[i] = this.a0[j];
    this.g[i] = this.g[j];
    this.dr[i] = this.dr[j];
  }

  update(dt: number, wind: THREE.Vector3) {
    for (let i = this.count - 1; i >= 0; i--) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.kill(i);
        continue;
      }
      const k = this.dr[i];
      const o = i * 3;
      this.v[o] += (wind.x * 0.6 - this.v[o]) * k * dt;
      this.v[o + 1] += (-this.g[i] - this.v[o + 1] * k) * dt;
      this.v[o + 2] += (wind.z * 0.6 - this.v[o + 2]) * k * dt;
      this.pos[o] += this.v[o] * dt;
      this.pos[o + 1] += this.v[o + 1] * dt;
      this.pos[o + 2] += this.v[o + 2] * dt;
      if (this.pos[o + 1] < 0.02) {
        this.pos[o + 1] = 0.02;
        this.v[o + 1] *= -0.3;
      }
    }
    for (let i = 0; i < this.count; i++) {
      const t = 1 - this.life[i] / this.max[i];
      const c = i * 6;
      const q = i * 4;
      this.tint[q] = this.c[c] + (this.c[c + 3] - this.c[c]) * t;
      this.tint[q + 1] = this.c[c + 1] + (this.c[c + 4] - this.c[c + 1]) * t;
      this.tint[q + 2] = this.c[c + 2] + (this.c[c + 5] - this.c[c + 2]) * t;
      // quick fade in, slow fade out
      this.tint[q + 3] = this.a0[i] * Math.min(1, t * 8) * (1 - t * t);
      this.sz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
    }
    this.geo.setDrawRange(0, this.count);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.tint as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }
}

/* ── a felled piece of tree: tips over its lowest point, then breaks on the ground ── */

export class Chunk {
  group = new THREE.Group();
  mesh: THREE.InstancedMesh;
  local: Float32Array;
  colors: Float32Array;
  glows: Float32Array;
  axis = new THREE.Vector3();
  angle = 0;
  omega = 0;
  dropV = 0;
  done = false;
  private probe = new THREE.Vector3();
  private samples: number[] = [];
  /** tall pieces topple slowly, like a real felled tree */
  private alpha = 2.4;

  constructor(
    scene: THREE.Scene,
    public vs: number,
    pivot: THREE.Vector3,
    away: THREE.Vector3,
    positions: Float32Array,
    colors: Float32Array,
    glows: Float32Array,
    private supported: () => boolean,
  ) {
    const n = positions.length / 3;
    this.local = new Float32Array(n * 3);
    this.colors = colors;
    this.glows = glows;
    for (let i = 0; i < n; i++) {
      this.local[i * 3] = positions[i * 3] - pivot.x;
      this.local[i * 3 + 1] = positions[i * 3 + 1] - pivot.y;
      this.local[i * 3 + 2] = positions[i * 3 + 2] - pivot.z;
    }
    const { geo, glow } = glowBox(n);
    (glow.array as Float32Array).set(glows);
    this.mesh = new THREE.InstancedMesh(geo, glowMaterial(), n);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(colors.slice(), 3);
    const arr = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < n; i++) writeTS(arr, i, this.local[i * 3], this.local[i * 3 + 1], this.local[i * 3 + 2], vs);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.group.position.copy(pivot);
    scene.add(this.group);

    // tip away from the side that holds most of the weight
    const lean = new THREE.Vector3(away.x, 0, away.z);
    if (lean.lengthSq() < 1e-4) lean.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    lean.normalize();
    this.axis.set(lean.z, 0, -lean.x);
    this.omega = 0.08;

    // a handful of far-out voxels to tell when it touches the ground
    let far = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(this.local[i * 3], this.local[i * 3 + 1], this.local[i * 3 + 2]);
      if (d > far) far = d;
    }
    this.alpha = Math.min(3, 15 / Math.max(2, far));
    const every = Math.max(1, Math.floor(n / 400));
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(this.local[i * 3], this.local[i * 3 + 1], this.local[i * 3 + 2]);
      if ((d > far * 0.8 && i % Math.max(1, every >> 2) === 0) || i % every === 0) this.samples.push(i);
    }
  }

  get size() {
    return this.local.length / 3;
  }

  /** returns true on the frame it lands */
  update(dt: number, ground: GroundFn) {
    if (this.done) return false;
    const onStump = this.supported() && this.angle < 0.5;
    if (!onStump) {
      this.dropV += 14 * dt;
      this.group.position.y -= this.dropV * dt;
    }
    this.omega += (this.alpha * Math.sin(this.angle + 0.12) + this.alpha * 0.12) * dt;
    this.angle += this.omega * dt;
    this.group.quaternion.setFromAxisAngle(this.axis, this.angle);
    this.group.updateMatrixWorld();
    if (this.angle > 1.5) return (this.done = true);
    for (const i of this.samples) {
      this.probe.set(this.local[i * 3], this.local[i * 3 + 1], this.local[i * 3 + 2]).applyMatrix4(this.group.matrixWorld);
      if (this.probe.y < ground(this.probe.x, this.probe.z) + 0.05) return (this.done = true);
    }
    return false;
  }

  /** world position and velocity of each voxel at the moment it breaks */
  forEachWorld(fn: (x: number, y: number, z: number, vx: number, vy: number, vz: number, i: number) => void) {
    const m = this.group.matrixWorld;
    const p = this.probe;
    const w = new THREE.Vector3().copy(this.axis).multiplyScalar(this.omega);
    const r = new THREE.Vector3();
    const v = new THREE.Vector3();
    const n = this.size;
    for (let i = 0; i < n; i++) {
      p.set(this.local[i * 3], this.local[i * 3 + 1], this.local[i * 3 + 2]).applyMatrix4(m);
      r.copy(p).sub(this.group.position);
      v.crossVectors(w, r);
      fn(p.x, p.y, p.z, v.x, v.y - this.dropV, v.z, i);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
