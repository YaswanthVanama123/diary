// Desk and the little things on it: a fountain pen, a cup of chai with steam, dust in the lamp light.
import * as THREE from 'three';
import { woodTexture, softDotTexture } from './textures.js';

export function buildDesk(renderer, quality) {
  const tex = woodTexture(renderer, quality === 'low' ? 512 : 1024);
  tex.repeat.set(2.4, 1.8);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0 });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), mat);
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  return desk;
}

export function buildPen() {
  const pen = new THREE.Group();
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x0f1a2e, roughness: 0.22, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b061, metalness: 1, roughness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });

  const add = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = true;
    pen.add(m);
    return m;
  };
  // Built along +Y with the nib at the top, then laid down.
  add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.2, 28), lacquer, 0);
  add(new THREE.CylinderGeometry(0.0172, 0.0172, 0.006, 28), gold, 0.1);
  add(new THREE.CylinderGeometry(0.0125, 0.0158, 0.045, 28), dark, 0.125);
  const nib = add(new THREE.ConeGeometry(0.0115, 0.05, 28, 1, false, 0, Math.PI * 2), gold, 0.172);
  nib.scale.z = 0.55;
  // Posted cap at the back end
  add(new THREE.CylinderGeometry(0.0182, 0.0182, 0.12, 28), lacquer, -0.11);
  add(new THREE.CylinderGeometry(0.0188, 0.0188, 0.008, 28), gold, -0.054);
  add(new THREE.SphereGeometry(0.0182, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lacquer, -0.17);
  const clip = add(new THREE.BoxGeometry(0.005, 0.085, 0.006), gold, -0.12);
  clip.position.z = 0.02;

  const holder = new THREE.Group();
  pen.rotation.z = -Math.PI / 2; // lie along +X
  pen.rotation.y = 0;
  holder.add(pen);
  holder.userData.pen = pen;
  return holder;
}

export function buildCup() {
  const cup = new THREE.Group();
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf2ece1, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const rimGold = new THREE.MeshStandardMaterial({ color: 0xcaa25a, metalness: 1, roughness: 0.3 });

  const profile = [
    [0.0, 0.0], [0.085, 0.0], [0.092, 0.006], [0.098, 0.05], [0.112, 0.14], [0.118, 0.17],
    [0.112, 0.171], [0.104, 0.142], [0.092, 0.05], [0.08, 0.016], [0.0, 0.016],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), ceramic);
  body.position.y = 0.012;
  body.castShadow = true;
  body.receiveShadow = true;
  cup.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.0032, 8, 64), rimGold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.012 + 0.1705;
  cup.add(rim);

  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.104, 48), new THREE.MeshPhysicalMaterial({ color: 0x9a6236, roughness: 0.1, clearcoat: 1 }));
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.012 + 0.135;
  cup.add(tea);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 12, 32, Math.PI * 1.25), ceramic);
  handle.position.set(0.118, 0.012 + 0.095, 0);
  handle.rotation.z = -Math.PI * 0.62;
  handle.castShadow = true;
  cup.add(handle);

  const saucerProfile = [[0, 0], [0.19, 0], [0.205, 0.012], [0.215, 0.022], [0.2, 0.02], [0.13, 0.012], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y));
  const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerProfile, 56), ceramic);
  saucer.castShadow = true;
  saucer.receiveShadow = true;
  cup.add(saucer);

  // Steam
  const dot = softDotTexture();
  const puffs = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 }));
    s.userData.phase = i / 16;
    s.userData.seed = Math.random() * 10;
    cup.add(s);
    puffs.push(s);
  }
  cup.userData.update = (time, strength) => {
    for (const s of puffs) {
      const life = (time * 0.18 + s.userData.phase) % 1;
      const sway = Math.sin(time * 1.3 + s.userData.seed + life * 4) * 0.03 * life;
      s.position.set(sway + Math.sin(s.userData.seed) * 0.02, 0.16 + life * 0.42, Math.cos(s.userData.seed) * 0.02);
      const size = 0.05 + life * 0.16;
      s.scale.set(size, size, size);
      s.material.opacity = Math.sin(Math.PI * life) * 0.16 * strength;
    }
  };
  return cup;
}

export function buildDust(count = 140) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 3.4;
    pos[i * 3 + 1] = 0.15 + Math.random() * 1.6;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
    seeds[i] = Math.random() * 100;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: softDotTexture(),
    size: 0.016,
    color: 0xffe2b0,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const base = pos.slice();
  points.userData.update = (time) => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      pos[i * 3] = base[i * 3] + Math.sin(time * 0.07 + s) * 0.12;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(time * 0.05 + s * 1.7) * 0.1;
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(time * 0.06 + s * 0.6) * 0.12;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return points;
}
