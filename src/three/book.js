// The diary: leather covers, page blocks, live page surfaces, spine and ribbon.
import * as THREE from 'three';
import { leatherMaterialSet, pageEdgeTexture } from './textures.js';

export const BOOK = { W: 1, H: 1.42, M: 0.035, TC: 0.022, S: 0.055 };
BOOK.PAGE_Y = BOOK.TC + BOOK.S;

export function buildBook(renderer, { rightTex, leftTex, year }) {
  const { W, H, M, TC, S, PAGE_Y } = BOOK;
  const group = new THREE.Group();

  const { frontMaterial, leather } = leatherMaterialSet(renderer, { year });
  // Inside of the covers: the leather "turn-in" that frames the pages.
  const turnIn = leather.clone();
  turnIn.color = new THREE.Color(0.82, 0.78, 0.76);
  const edges = new THREE.MeshStandardMaterial({ map: pageEdgeTexture(renderer), roughness: 0.95 });
  const blank = new THREE.MeshStandardMaterial({ color: 0xf3ead6, roughness: 0.95 });

  const shadowy = (m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Right half (never moves): back cover + page block + writing page.
  const coverGeo = new THREE.BoxGeometry(W + M, TC, H + 2 * M);
  const back = shadowy(new THREE.Mesh(coverGeo, [leather, leather, turnIn, leather, leather, leather]));
  back.position.set((W + M) / 2, TC / 2, 0);
  const stackGeo = new THREE.BoxGeometry(W, S, H);
  const rightStack = shadowy(new THREE.Mesh(stackGeo, [edges, edges, blank, blank, edges, edges]));
  rightStack.position.set(W / 2, TC + S / 2, 0);

  const pageGeo = new THREE.PlaneGeometry(W, H);
  pageGeo.rotateX(-Math.PI / 2);
  const pageMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.93 });
  const rightPage = new THREE.Mesh(pageGeo, pageMat(rightTex));
  rightPage.receiveShadow = true;
  rightPage.position.set(W / 2, PAGE_Y + 0.0006, 0);
  group.add(back, rightStack, rightPage);

  // Left half swings on the spine: front cover + page block + date page.
  const hinge = TC + S;
  const pivot = new THREE.Group();
  pivot.position.set(0, hinge, 0);
  const front = shadowy(new THREE.Mesh(coverGeo, [leather, leather, turnIn, frontMaterial, leather, leather]));
  front.position.set(-(W + M) / 2, -hinge + TC / 2, 0);
  const leftStack = shadowy(new THREE.Mesh(stackGeo, [edges, edges, blank, blank, edges, edges]));
  leftStack.position.set(-W / 2, -S / 2, 0);
  const leftPage = new THREE.Mesh(pageGeo, pageMat(leftTex));
  leftPage.receiveShadow = true;
  leftPage.position.set(-W / 2, 0.0006, 0);
  pivot.add(front, leftStack, leftPage);
  group.add(pivot);

  // The spine stretches between the two covers' hinge edges.
  const spineGeo = new THREE.BoxGeometry(TC, 1, H + 2 * M);
  spineGeo.translate(-TC / 2, 0.5, 0);
  const spine = shadowy(new THREE.Mesh(spineGeo, leather));
  group.add(spine);

  group.add(buildRibbon(PAGE_Y, H, M));

  /** 0 = closed, 1 = flat open. */
  function setOpen(t) {
    const theta = -Math.PI * (1 - t);
    pivot.rotation.z = theta;
    // Hinge edge of the front cover in book space
    const px = hinge * Math.sin(theta);
    const py = hinge - hinge * Math.cos(theta);
    const len = Math.hypot(px, py);
    spine.visible = len > 0.002;
    spine.scale.y = Math.max(len, 0.001);
    spine.rotation.z = Math.atan2(-px, py);
    leftPage.visible = t > 0.02;
  }

  return { group, pivot, setOpen, covers: [front, back, spine], rightPage, leftPage };
}

function buildRibbon(pageY, H, M) {
  const pts = [
    new THREE.Vector3(0.016, pageY + 0.0016, -H / 2 + 0.01),
    new THREE.Vector3(0.02, pageY + 0.0016, 0),
    new THREE.Vector3(0.026, pageY + 0.0016, H / 2 - 0.06),
    new THREE.Vector3(0.03, pageY - 0.004, H / 2 + 0.012),
    new THREE.Vector3(0.036, pageY * 0.45, H / 2 + M + 0.02),
    new THREE.Vector3(0.05, 0.003, H / 2 + M + 0.1),
    new THREE.Vector3(0.09, 0.0025, H / 2 + M + 0.26),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const N = 60;
  const width = 0.022;
  const positions = [];
  const uvs = [];
  const index = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const side = new THREE.Vector3().crossVectors(up, tan).normalize().multiplyScalar(width / 2);
    // Swallow-tail cut at the end
    const cut = i === N ? 0.03 : 0;
    positions.push(p.x - side.x, p.y - side.y, p.z - side.z - cut, p.x + side.x, p.y + side.y, p.z + side.z);
    uvs.push(0, t, 1, t);
    if (i < N) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x7e1622, roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color(0xd86a6a), sheenRoughness: 0.5, side: THREE.DoubleSide });
  const ribbon = new THREE.Mesh(geo, mat);
  ribbon.castShadow = true;
  ribbon.receiveShadow = true;
  return ribbon;
}
