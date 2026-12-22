// A single paper leaf that bends as it turns, like a real page.
import * as THREE from 'three';

const SEG_X = 32;
const SEG_Y = 8;

export class Leaf {
  constructor(W, H, texW, texH, renderer) {
    this.W = W;
    this.H = H;
    this.texW = texW;
    this.texH = texH;
    this.renderer = renderer;

    const count = (SEG_X + 1) * (SEG_Y + 1);
    const pos = new Float32Array(count * 3);
    const uvF = new Float32Array(count * 2);
    const uvB = new Float32Array(count * 2);
    for (let j = 0; j <= SEG_Y; j++) {
      for (let i = 0; i <= SEG_X; i++) {
        const k = j * (SEG_X + 1) + i;
        uvF[k * 2] = i / SEG_X;
        uvF[k * 2 + 1] = 1 - j / SEG_Y;
        // The back is seen from the other side once turned, so mirror it.
        uvB[k * 2] = 1 - i / SEG_X;
        uvB[k * 2 + 1] = 1 - j / SEG_Y;
      }
    }
    const index = [];
    for (let j = 0; j < SEG_Y; j++) {
      for (let i = 0; i < SEG_X; i++) {
        const a = j * (SEG_X + 1) + i;
        const b = a + SEG_X + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    this.position = new THREE.BufferAttribute(pos, 3);
    this.position.setUsage(THREE.DynamicDrawUsage);
    this.front = new THREE.BufferGeometry();
    this.front.setIndex(index);
    this.front.setAttribute('position', this.position);
    this.front.setAttribute('uv', new THREE.BufferAttribute(uvF, 2));
    this.front.computeVertexNormals();
    this.normal = this.front.getAttribute('normal');
    this.back = new THREE.BufferGeometry();
    this.back.setIndex(index);
    this.back.setAttribute('position', this.position);
    this.back.setAttribute('normal', this.normal);
    this.back.setAttribute('uv', new THREE.BufferAttribute(uvB, 2));

    const paper = { roughness: 0.92, metalness: 0, color: 0xffffff };
    this.matFront = new THREE.MeshStandardMaterial({ ...paper, side: THREE.FrontSide });
    this.matBack = new THREE.MeshStandardMaterial({ ...paper, side: THREE.BackSide });
    this.meshFront = new THREE.Mesh(this.front, this.matFront);
    this.meshBack = new THREE.Mesh(this.back, this.matBack);
    this.meshFront.castShadow = true;
    this.matFront.shadowSide = THREE.DoubleSide;
    for (const m of [this.meshFront, this.meshBack]) {
      m.receiveShadow = true;
      m.frustumCulled = false;
    }
    this.group = new THREE.Group();
    this.group.add(this.meshFront, this.meshBack);
    this.group.visible = false;
    this.own = {};
  }

  /** A canvas + texture owned by this leaf for one face, created lazily. */
  face(side) {
    if (!this.own[side]) {
      const c = document.createElement('canvas');
      c.width = this.texW;
      c.height = this.texH;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.own[side] = { canvas: c, tex };
    }
    return this.own[side];
  }

  setMaps(frontTex, backTex) {
    this.matFront.map = frontTex;
    this.matBack.map = backTex;
    this.matFront.needsUpdate = this.matBack.needsUpdate = true;
  }

  /**
   * p: 0 = lying on the right, 1 = lying on the left.
   * dir: +1 turning forward (right → left), -1 turning back.
   */
  setProgress(p, dir) {
    const arr = this.position.array;
    const seg = this.W / SEG_X;
    const lead = dir * 0.24 * Math.sin(Math.PI * p);
    for (let j = 0; j <= SEG_Y; j++) {
      const v = j / SEG_Y;
      const z = (v - 0.5) * this.H;
      const vf = 0.65 + 0.7 * v; // the lower corner leads, as if lifted by a thumb
      let x = 0;
      let y = 0;
      for (let i = 0; i <= SEG_X; i++) {
        const k = (j * (SEG_X + 1) + i) * 3;
        arr[k] = x;
        arr[k + 1] = y;
        arr[k + 2] = z;
        const u = (i + 0.5) / SEG_X;
        const a = Math.PI * Math.min(1, Math.max(0, p + lead * Math.pow(u, 1.35) * vf));
        x += Math.cos(a) * seg;
        y += Math.sin(a) * seg;
      }
    }
    this.position.needsUpdate = true;
    this.front.computeVertexNormals();
  }
}
