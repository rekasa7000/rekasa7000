import * as THREE from "three";
import { CHAR, type CharId } from "./spells";

/*
 * How other players look in a shared grove: a small voxel figure in their character's colour,
 * hood and sleeves in that colour, with a name tag above (and, in versus, how much health is
 * left). A cast flashes their hands; going down lays them flat and greys them out.
 */

const SKIN = 0xc68e64;
const DARK = 0x2a2420;
const box = new THREE.BoxGeometry(1, 1, 1);

export class Avatar {
  readonly group = new THREE.Group();
  private body = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private trim = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private skin = new THREE.MeshLambertMaterial({ color: SKIN });
  private dark = new THREE.MeshLambertMaterial({ color: DARK });
  private glow = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  private figure = new THREE.Group();
  private tagCanvas = document.createElement("canvas");
  private tagTex: THREE.CanvasTexture;
  private tag: THREE.Sprite;
  private hands: THREE.Mesh[] = [];
  private castT = 0;
  private stride = 0;
  private down = false;
  private hp: number | null = null;
  private lastX = 0;
  private lastZ = 0;

  constructor(
    private name: string,
    private char: CharId,
  ) {
    const part = (m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(box, m);
      mesh.scale.set(sx, sy, sz);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.figure.add(mesh);
      return mesh;
    };
    part(this.dark, 0.22, 0.8, 0.26, -0.15, 0.4, 0);
    part(this.dark, 0.22, 0.8, 0.26, 0.15, 0.4, 0);
    part(this.body, 0.6, 0.72, 0.34, 0, 1.16, 0);
    part(this.trim, 0.62, 0.1, 0.36, 0, 0.84, 0);
    part(this.body, 0.18, 0.62, 0.22, -0.4, 1.18, 0);
    part(this.body, 0.18, 0.62, 0.22, 0.4, 1.18, 0);
    this.hands.push(part(this.skin, 0.17, 0.17, 0.2, -0.4, 0.8, 0), part(this.skin, 0.17, 0.17, 0.2, 0.4, 0.8, 0));
    part(this.skin, 0.42, 0.42, 0.42, 0, 1.73, 0);
    part(this.trim, 0.5, 0.2, 0.5, 0, 1.98, 0);
    part(this.trim, 0.5, 0.36, 0.12, 0, 1.78, -0.22);
    part(this.dark, 0.08, 0.08, 0.02, -0.1, 1.76, 0.215);
    part(this.dark, 0.08, 0.08, 0.02, 0.1, 1.76, 0.215);
    for (const h of this.hands) {
      const g = new THREE.Mesh(box, this.glow);
      g.scale.setScalar(1.8);
      h.add(g);
    }
    this.figure.rotation.y = Math.PI;
    this.group.add(this.figure);

    this.tagCanvas.width = 256;
    this.tagCanvas.height = 80;
    this.tagTex = new THREE.CanvasTexture(this.tagCanvas);
    this.tagTex.colorSpace = THREE.SRGBColorSpace;
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tagTex, transparent: true, depthWrite: false }));
    this.tag.scale.set(1.5, 0.47, 1);
    this.tag.position.y = 2.55;
    this.group.add(this.tag);
    this.setChar(char);
  }

  private drawTag() {
    const g = this.tagCanvas.getContext("2d")!;
    g.clearRect(0, 0, 256, 80);
    g.fillStyle = "#013230";
    g.fillRect(0, 0, 256, this.hp === null ? 52 : 70);
    g.fillStyle = CHAR[this.char].color;
    g.fillRect(0, 0, 8, this.hp === null ? 52 : 70);
    g.fillStyle = this.down ? "#9aa39f" : "#f3ebdd";
    g.font = "bold 30px 'Courier Prime', ui-monospace, monospace";
    g.textBaseline = "middle";
    g.fillText(this.name.slice(0, 14), 20, 27);
    if (this.hp !== null) {
      g.fillStyle = "#0d5c57";
      g.fillRect(20, 52, 220, 9);
      g.fillStyle = "#f3ebdd";
      g.fillRect(20, 52, Math.round(220 * this.hp), 9);
    }
    this.tagTex.needsUpdate = true;
  }

  setChar(char: CharId) {
    this.char = char;
    const c = CHAR[char].hex;
    this.body.color.setHex(this.down ? 0x8a8f8c : c);
    this.trim.color.setHex(this.down ? 0x6f7472 : new THREE.Color(c).multiplyScalar(0.55).getHex());
    this.glow.color.setHex(c);
    this.drawTag();
  }

  setName(name: string) {
    if (name === this.name) return;
    this.name = name;
    this.drawTag();
  }

  /** null hides the bar (co-op); 0..1 shows it (versus) */
  setHp(frac: number | null) {
    const v = frac === null ? null : Math.round(Math.max(0, Math.min(1, frac)) * 40) / 40;
    if (v === this.hp) return;
    this.hp = v;
    this.drawTag();
  }

  setDown(down: boolean) {
    if (down === this.down) return;
    this.down = down;
    this.setChar(this.char);
  }

  cast() {
    this.castT = 0.45;
  }

  update(dt: number) {
    const p = this.group.position;
    const moved = Math.hypot(p.x - this.lastX, p.z - this.lastZ);
    this.lastX = p.x;
    this.lastZ = p.z;
    this.stride += moved * 3.2;
    const swing = moved / Math.max(dt, 1e-3) > 0.5 ? Math.sin(this.stride) * 0.5 : 0;
    const [l, r, , , armL, armR] = this.figure.children;
    l.rotation.x = swing;
    r.rotation.x = -swing;
    armL.rotation.x = -swing * 0.6;
    armR.rotation.x = swing * 0.6;
    if (this.castT > 0) {
      this.castT -= dt;
      armL.rotation.x = armR.rotation.x = -1.3;
    }
    this.glow.opacity = Math.max(0, this.castT) * 1.6;
    const lie = this.down ? -Math.PI / 2 : 0;
    this.figure.rotation.x += (lie - this.figure.rotation.x) * Math.min(1, dt * 8);
    this.figure.position.y = this.down ? 0.2 : 0;
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of [this.body, this.trim, this.skin, this.dark, this.glow]) m.dispose();
    (this.tag.material as THREE.SpriteMaterial).dispose();
    this.tagTex.dispose();
  }
}
