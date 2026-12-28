// The 3D desk scene: renderer, lights, camera framing, the book, live HTML pages and page turns.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOOK, buildBook } from './book.js';
import { Leaf } from './leaf.js';
import { buildDesk, buildPen, buildCup, buildDust } from './props.js';
import { tween, updateTweens, ease, lerp } from '../lib/tween.js';
import { PAGE } from '../pages/layout.js';

const LOOKS = {
  night: {
    bg: 0x0d0907, fogNear: 0.4, fogFar: 4.2,
    hemiSky: 0xffd9b0, hemiGround: 0x140c07, hemi: 0.16,
    spot: 85, spotColor: 0xffc58c, spotAngle: 0.56, penumbra: 0.95,
    fill: 0.06, env: 0.12, exposure: 1.0, dust: 0.9, steam: 1,
  },
  day: {
    bg: 0xcbb89c, fogNear: 1.2, fogFar: 7.5,
    hemiSky: 0xfff4e4, hemiGround: 0x7d6046, hemi: 0.95,
    spot: 55, spotColor: 0xfff1de, spotAngle: 0.95, penumbra: 1,
    fill: 0.55, env: 0.45, exposure: 1.0, dust: 0.2, steam: 0.55,
  },
};

const PEN_REST = { pos: new THREE.Vector3(1.3, 0.019, 0.2), dir: new THREE.Vector3(-0.38, 0, -0.92).normalize() };
const PEN_HOVER = { tip: new THREE.Vector3(1.03, 0.12, 0.3), dir: new THREE.Vector3(-0.72, -0.55, -0.42).normalize() };
const X_AXIS = new THREE.Vector3(1, 0, 0);
const CSS_SCALE = PAGE.w / BOOK.W; // 1 css-scene unit = 1 page pixel

export class DiaryScene {
  constructor(stage, { leftEl, rightEl, quality = 'high', reducedMotion = false, year }) {
    this.stage = stage;
    this.quality = quality;
    this.reducedMotion = reducedMotion;
    this.insets = { top: 64, bottom: 100, side: 12 };
    this.layout = 'spread';
    this.focus = 'closed';
    this.openT = 0;
    this.par = { x: 0, y: 0, tx: 0, ty: 0 };
    this.parallax = true;
    this.penMix = 0;
    this.look = { ...LOOKS.night };

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'low' ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = 'gl';
    stage.append(renderer.domElement);
    this.renderer = renderer;

    const css = new CSS3DRenderer();
    css.domElement.className = 'css3d';
    stage.append(css.domElement);
    this.css = css;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(this.look.bg);
    scene.fog = new THREE.Fog(this.look.bg, this.look.fogNear, this.look.fogFar);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene = scene;

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
    this.rig = { tx: 0, ty: 0, tz: 0, dist: 4, tilt: 0.6, yaw: -0.1 };

    // Lights: a warm desk lamp (shadows), soft sky fill and a gentle front fill.
    this.hemi = new THREE.HemisphereLight(this.look.hemiSky, this.look.hemiGround, this.look.hemi);
    this.spot = new THREE.SpotLight(this.look.spotColor, this.look.spot, 0, this.look.spotAngle, this.look.penumbra, 2);
    this.spot.position.set(-1.5, 3.7, -1.1);
    this.spot.target.position.set(0.2, 0, 0.15);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.setScalar(quality === 'low' ? 1024 : 2048);
    this.spot.shadow.camera.near = 1.5;
    this.spot.shadow.camera.far = 8;
    this.spot.shadow.bias = -0.0003;
    this.spot.shadow.normalBias = 0.012;
    this.spot.shadow.radius = 4;
    this.spot.shadow.intensity = 0.72;
    this.fill = new THREE.DirectionalLight(0xfff0e0, this.look.fill);
    this.fill.position.set(1.8, 2.5, 3.2);
    scene.add(this.hemi, this.spot, this.spot.target, this.fill);

    // Page textures (painted by the app)
    const texW = quality === 'low' ? 640 : 900;
    const texH = Math.round(texW * (PAGE.h / PAGE.w));
    this.texSize = [texW, texH];
    const makeTex = () => {
      const c = document.createElement('canvas');
      c.width = texW;
      c.height = texH;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return { canvas: c, tex };
    };
    this.pages = { right: makeTex(), left: makeTex() };
    this.blank = { right: makeTex(), left: makeTex() };

    scene.add(buildDesk(renderer, quality));
    this.book = buildBook(renderer, { rightTex: this.pages.right.tex, leftTex: this.pages.left.tex, year });
    scene.add(this.book.group);

    this.pen = buildPen();
    scene.add(this.pen);
    this.cup = buildCup();
    this.cup.position.set(-1.4, 0, -0.45);
    scene.add(this.cup);
    this.dust = buildDust(quality === 'low' ? 80 : 150);
    scene.add(this.dust);

    // Live HTML pages laid exactly on the 3D paper. They live in a mirror scene
    // scaled so 1 unit = 1 page pixel, which keeps browsers' CSS 3D maths and
    // text rendering in their comfortable range.
    this.cssScene = new THREE.Scene();
    this.cssCamera = new THREE.PerspectiveCamera();
    this.cssRight = new CSS3DObject(rightEl);
    this.cssLeft = new CSS3DObject(leftEl);
    this.anchors = [];
    for (const [o, x] of [[this.cssRight, BOOK.W / 2], [this.cssLeft, -BOOK.W / 2]]) {
      o.element.style.userSelect = '';
      o.visible = false;
      this.cssScene.add(o);
      const anchor = new THREE.Object3D();
      anchor.position.set(x, BOOK.PAGE_Y + 0.001, 0);
      anchor.rotation.x = -Math.PI / 2;
      anchor.scale.setScalar(BOOK.W / PAGE.w);
      this.book.group.add(anchor);
      this.anchors.push([anchor, o]);
    }

    this.leaves = [0, 1, 2].map(() => {
      const leaf = new Leaf(BOOK.W, BOOK.H, texW, texH, renderer);
      this.book.group.add(leaf.group);
      return leaf;
    });

    this.applyOpen(0);
    this.bindPointer();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(stage);

    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(this.raf);
      if (document.visibilityState === 'visible') this.raf = requestAnimationFrame(this.loop);
    });
  }

  /* ---------- layout & camera ---------- */

  setInsets(insets) {
    Object.assign(this.insets, insets);
    this.snap();
  }

  resize() {
    const w = Math.max(1, this.stage.clientWidth);
    const h = Math.max(1, this.stage.clientHeight);
    this.size = { w, h };
    this.renderer.setSize(w, h);
    this.css.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const layout = w < 760 || w / h < 1.08 ? 'single' : 'spread';
    if (layout !== this.layout) {
      this.layout = layout;
      this.onLayout?.(layout);
    }
    this.snap();
  }

  /** Camera parameters that frame a region of the desk inside the free area of the screen. */
  viewFor(focus) {
    const { W, H, M, PAGE_Y } = BOOK;
    const single = this.layout === 'single';
    const pageH = H + 2 * M;
    const rects = {
      closed: { cx: 0, cz: 0.06, w: single ? 1.62 : 2.5, h: 2.0, tilt: 0.62, yaw: -0.12 },
      spread: { cx: 0, cz: 0, w: 2 * (W + M) + 0.08, h: pageH + 0.06, tilt: 0.17, yaw: 0 },
      right: { cx: (W + M) / 2 - 0.012, cz: 0, w: W + M + 0.05, h: pageH + 0.04, tilt: 0.1, yaw: 0 },
      left: { cx: -(W + M) / 2 + 0.012, cz: 0, w: W + M + 0.05, h: pageH + 0.04, tilt: 0.1, yaw: 0 },
    };
    const r = focus === 'write' ? { ...rects.right, tilt: 0.06, alignTop: true } : rects[focus];
    const { w, h } = this.size;
    const { top, bottom, side } = this.insets;
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const availH = Math.max(120, h - top - bottom);
    const availW = Math.max(120, w - side * 2);
    const byH = (r.h * Math.cos(r.tilt) * h) / (2 * tanH * availH);
    const byW = (r.w * h) / (2 * tanH * availW);
    const dist = (r.alignTop ? byW : Math.max(byH, byW)) * 1.02;
    const perPx = (2 * dist * tanH) / h;
    let tz = r.cz + (((bottom - top) / 2) * perPx) / Math.cos(r.tilt);
    if (r.alignTop) tz = -pageH / 2 + ((h / 2 - top) * perPx) / Math.cos(r.tilt);
    return { tx: r.cx, ty: PAGE_Y, tz, dist, tilt: r.tilt, yaw: r.yaw };
  }

  /** Move the camera to a focus. Returns a promise that resolves when it arrives. */
  setFocus(focus, duration = 0.9) {
    this.focus = focus;
    this.camTween?.cancel();
    const from = { ...this.rig };
    const to = this.viewFor(focus);
    if (duration <= 0 || this.reducedMotion) {
      Object.assign(this.rig, to);
      return Promise.resolve();
    }
    this.camTween = tween(duration, (e) => {
      for (const k of Object.keys(to)) this.rig[k] = lerp(from[k], to[k], e);
    });
    return this.camTween.promise;
  }

  snap() {
    if (!this.size) return;
    this.camTween?.cancel();
    Object.assign(this.rig, this.viewFor(this.focus));
  }

  applyCamera() {
    const r = this.rig;
    const tilt = Math.max(0.02, r.tilt + this.par.y * 0.035);
    const yaw = r.yaw + this.par.x * 0.05;
    const c = this.camera;
    c.position.set(
      r.tx + Math.sin(yaw) * Math.sin(tilt) * r.dist,
      r.ty + Math.cos(tilt) * r.dist,
      r.tz + Math.cos(yaw) * Math.sin(tilt) * r.dist,
    );
    c.up.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    c.lookAt(r.tx, r.ty, r.tz);
    // Fog is measured from the camera, so keep it just beyond the book at any zoom.
    this.scene.fog.near = r.dist + this.look.fogNear;
    this.scene.fog.far = r.dist + this.look.fogFar;
  }

  /** Screen rectangle (px) covered by a page, for fitting the textarea above the keyboard. */
  pageScreenRect(side = 'right') {
    const { W, H, PAGE_Y } = BOOK;
    const x0 = side === 'right' ? 0 : -W;
    const pts = [[x0, -H / 2], [x0 + W, -H / 2], [x0, H / 2], [x0 + W, H / 2]].map(([x, z]) => {
      const v = this.book.group.localToWorld(new THREE.Vector3(x, PAGE_Y, z)).project(this.camera);
      return { x: (v.x + 1) / 2 * this.size.w, y: (1 - v.y) / 2 * this.size.h };
    });
    const ys = pts.map((p) => p.y);
    const xs = pts.map((p) => p.x);
    return { top: Math.min(...ys), bottom: Math.max(...ys), left: Math.min(...xs), right: Math.max(...xs) };
  }

  /* ---------- book ---------- */

  applyOpen(t) {
    this.openT = t;
    this.book.setOpen(t);
    const g = this.book.group;
    g.position.x = -(BOOK.W + BOOK.M) / 2 * (1 - t);
    g.rotation.y = 0.08 * (1 - t);
  }

  async open(focus) {
    if (this.openT === 1) return;
    const dur = this.reducedMotion ? 0.4 : 1.9;
    const from = this.openT;
    this.cssLeft.visible = this.cssRight.visible = true;
    this.setPagesVisible(false, true);
    const cam = this.setFocus(focus, dur);
    await tween(dur, (e) => this.applyOpen(lerp(from, 1, e)), { easing: ease.inOutCubic }).promise;
    await cam;
  }

  async close() {
    if (this.openT === 0) return;
    const dur = this.reducedMotion ? 0.4 : 1.6;
    this.setPagesVisible(false);
    const cam = this.setFocus('closed', dur);
    await tween(dur, (e) => this.applyOpen(1 - e), { easing: ease.inOutCubic }).promise;
    this.cssLeft.visible = this.cssRight.visible = false;
    await cam;
  }

  /** Fade the live HTML pages in/out over the painted 3D pages. */
  setPagesVisible(visible, instant = false) {
    for (const o of [this.cssLeft, this.cssRight]) {
      o.element.classList.toggle('instant', instant);
      o.element.classList.toggle('is-hidden', !visible);
    }
  }

  /** Repaint one of the static 3D pages. */
  paint(side, painter) {
    const p = this.pages[side];
    painter(p.canvas);
    p.tex.needsUpdate = true;
  }

  paintBlank(side, painter) {
    const p = this.blank[side];
    painter(p.canvas);
    p.tex.needsUpdate = true;
  }

  /**
   * Turn `count` leaves. dir +1 = forward. faces[i] = { front?: painter, back?: painter }.
   * Faces without a painter show a blank page.
   */
  async turn({ dir, count = 1, faces = [], onLeafStart }) {
    const n = Math.min(count, this.leaves.length);
    const dur = this.reducedMotion ? 0.35 : n > 1 ? 0.8 : 1.0;
    const stagger = this.reducedMotion ? 0.05 : 0.16;
    const base = BOOK.PAGE_Y + 0.0012;
    const jobs = [];
    for (let i = 0; i < n; i++) {
      const leaf = this.leaves[i];
      const f = faces[i] || {};
      let front = this.blank.right.tex;
      let back = this.blank.left.tex;
      if (f.front) {
        const o = leaf.face('front');
        f.front(o.canvas);
        o.tex.needsUpdate = true;
        front = o.tex;
      }
      if (f.back) {
        const o = leaf.face('back');
        f.back(o.canvas);
        o.tex.needsUpdate = true;
        back = o.tex;
      }
      leaf.setMaps(front, back);
      const startP = dir > 0 ? 0 : 1;
      leaf.setProgress(startP, dir);
      leaf.group.position.y = base + (n - i) * 0.0009;
      leaf.group.visible = true;
      const job = tween(
        dur,
        (e) => {
          if (!leaf.started) {
            leaf.started = true;
            onLeafStart?.(i, dur);
          }
          leaf.setProgress(dir > 0 ? e : 1 - e, dir);
          leaf.group.position.y = base + lerp((n - i) * 0.0009, (i + 1) * 0.0009, e) + Math.sin(Math.PI * e) * 0.004;
        },
        { easing: ease.inOutSine, delay: i * stagger },
      ).promise;
      jobs.push(job);
    }
    await Promise.all(jobs);
    for (let i = 0; i < n; i++) {
      this.leaves[i].group.visible = false;
      this.leaves[i].started = false;
    }
  }

  /* ---------- mood of the room ---------- */

  setLook(name, animate = true) {
    const to = LOOKS[name];
    const from = { ...this.look };
    const bgFrom = new THREE.Color(from.bg), bgTo = new THREE.Color(to.bg);
    const skyFrom = new THREE.Color(from.hemiSky), skyTo = new THREE.Color(to.hemiSky);
    const gFrom = new THREE.Color(from.hemiGround), gTo = new THREE.Color(to.hemiGround);
    const sFrom = new THREE.Color(from.spotColor), sTo = new THREE.Color(to.spotColor);
    const apply = (e) => {
      const L = this.look;
      for (const k of ['fogNear', 'fogFar', 'hemi', 'spot', 'spotAngle', 'penumbra', 'fill', 'env', 'exposure', 'dust', 'steam']) L[k] = lerp(from[k], to[k], e);
      this.scene.background.lerpColors(bgFrom, bgTo, e);
      this.scene.fog.color.copy(this.scene.background);
      this.hemi.color.lerpColors(skyFrom, skyTo, e);
      this.hemi.groundColor.lerpColors(gFrom, gTo, e);
      this.hemi.intensity = L.hemi;
      this.spot.color.lerpColors(sFrom, sTo, e);
      this.spot.intensity = L.spot;
      this.spot.angle = L.spotAngle;
      this.spot.penumbra = L.penumbra;
      this.fill.intensity = L.fill;
      this.scene.environmentIntensity = L.env;
      this.renderer.toneMappingExposure = L.exposure;
      this.dust.material.opacity = 0.7 * L.dust;
    };
    this.lookTween?.cancel();
    if (!animate) apply(1);
    else this.lookTween = tween(1.4, apply);
  }

  setListening(on) {
    this.penTween?.cancel();
    const from = this.penMix;
    this.penTween = tween(this.reducedMotion ? 0.2 : 0.9, (e) => (this.penMix = lerp(from, on ? 1 : 0, e)), { easing: ease.inOutCubic });
  }

  updatePen(t) {
    const m = this.penMix;
    const holder = this.pen;
    const hoverDir = PEN_HOVER.dir;
    const hoverPos = PEN_HOVER.tip.clone().addScaledVector(hoverDir, -0.2);
    if (m > 0) {
      // A little scribbling motion while listening
      hoverPos.x += Math.sin(t * 7.3) * 0.006;
      hoverPos.z += Math.sin(t * 3.1) * 0.01;
      hoverPos.y += Math.sin(t * 5.2) * 0.005;
    }
    holder.position.lerpVectors(PEN_REST.pos, hoverPos, m);
    holder.position.y += Math.sin(Math.PI * m) * 0.08;
    const q0 = new THREE.Quaternion().setFromUnitVectors(X_AXIS, PEN_REST.dir);
    const q1 = new THREE.Quaternion().setFromUnitVectors(X_AXIS, hoverDir);
    holder.quaternion.slerpQuaternions(q0, q1, m);
  }

  /* ---------- input ---------- */

  bindPointer() {
    const el = this.stage;
    let down = null;
    el.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved < 10 && this.openT === 0 && e.target === this.renderer.domElement) this.onTapClosed?.();
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !this.size) return;
      this.par.tx = (e.clientX / this.size.w) * 2 - 1;
      this.par.ty = (e.clientY / this.size.h) * 2 - 1;
    });
    document.addEventListener('mouseleave', () => {
      this.par.tx = this.par.ty = 0;
    });
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const t = now / 1000;
    updateTweens(t);
    const k = this.parallax && !this.reducedMotion ? 1 : 0;
    this.par.x += (this.par.tx * k - this.par.x) * 0.04;
    this.par.y += (this.par.ty * k - this.par.y) * 0.04;
    this.cup.userData.update(t, this.look.steam);
    this.dust.userData.update(t);
    this.updatePen(t);
    this.applyCamera();
    this.renderer.render(this.scene, this.camera);
    this.syncCss();
    this.css.render(this.cssScene, this.cssCamera);
  }

  syncCss() {
    const K = CSS_SCALE;
    const cam = this.camera;
    const cc = this.cssCamera;
    cam.updateMatrixWorld();
    cc.position.copy(cam.position).multiplyScalar(K);
    cc.quaternion.copy(cam.quaternion);
    if (cc.fov !== cam.fov || cc.aspect !== cam.aspect) {
      cc.fov = cam.fov;
      cc.aspect = cam.aspect;
      cc.near = cam.near * K;
      cc.far = cam.far * K;
      cc.updateProjectionMatrix();
    }
    for (const [anchor, o] of this.anchors) {
      anchor.updateWorldMatrix(true, false);
      anchor.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      o.position.multiplyScalar(K);
      o.scale.multiplyScalar(K);
    }
  }
}
