// Blocky characters: body, hair, faces, poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawFace, torsoFront, limbTex, plaid, tex, rng, shade } from './textures.js';

const geoCache = new Map();
function rbox(w, h, d, r = 0.07) {
  const k = `${w},${h},${d},${r}`;
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, 2, r));
  return geoCache.get(k);
}
const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, ...o });

export const SKINS = ['#f3d2b3', '#e8b98f', '#c68a5f', '#9a6440', '#6e4428', '#f7dcc6'];
export const HAIRS = ['#2b1b12', '#5a3518', '#141414', '#d9b25f', '#8a4a22', '#3d2a1e', '#b8b8b8', '#e6c88a'];
export const EYES = ['#5a3b1c', '#3f7a4a', '#3b6aa8', '#c99a2e', '#7a4a2a'];

const FACE_CACHE = new Map();
function faceTexture(spec, expr, mouthOpen) {
  const key = `${spec.id}|${expr}|${mouthOpen ? 1 : 0}`;
  if (!FACE_CACHE.has(key)) {
    FACE_CACHE.set(key, tex(drawFace({ skin: spec.skin, hairColor: spec.hairColor, eyeColor: spec.eyeColor, lashes: spec.lashes, glasses: spec.glasses, blush: spec.blush, expr, mouthOpen })));
  }
  return FACE_CACHE.get(key);
}

// Fill unspecified fields with deterministic randoms.
export function resolveSpec(id, spec = {}, defaults = {}) {
  const r = rng(id);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const s = { id, ...defaults, ...spec };
  s.skin ??= pick(SKINS);
  s.hairColor ??= pick(HAIRS);
  s.eyeColor ??= pick(EYES);
  s.hair ??= pick(['spiky', 'spiky', 'slick', 'bob', 'long', 'afro', 'bun', 'buzz', 'ponytail', 'curly']);
  s.outfit ??= 'uniform';
  s.color ??= '#14523f';
  s.pants ??= '#23252b';
  s.shoes ??= '#151515';
  s.skirt ??= false;
  s.lashes ??= ['bob', 'long', 'bun', 'ponytail'].includes(s.hair);
  s.height ??= 1;
  return s;
}

function buildHair(spec, group) {
  const r = rng(spec.id + 'hair');
  const m = mat({ color: spec.hairColor, roughness: 0.9 });
  const add = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(rbox(w, h, d, Math.min(0.08, w / 4, h / 4, d / 4)), m);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true;
    group.add(mesh); return mesh;
  };
  const H = 1.35, top = H / 2;
  switch (spec.hair) {
    case 'bald': break;
    case 'buzz': add(1.56, 0.18, 1.42, 0, top, -0.02); add(1.58, 0.6, 0.2, 0, 0.25, -0.62); break;
    case 'slick':
      add(1.6, 0.32, 1.45, 0, top + 0.05, -0.02); add(1.6, 0.8, 0.22, 0, 0.2, -0.66);
      add(1.55, 0.25, 0.4, 0, top + 0.12, 0.55, -0.3);
      add(0.12, 0.5, 1.3, 0.79, 0.3, -0.05); add(0.12, 0.5, 1.3, -0.79, 0.3, -0.05);
      break;
    case 'bob': case 'long': case 'ponytail': case 'bun': {
      add(1.64, 0.34, 1.48, 0, top + 0.06, -0.02);
      const len = spec.hair === 'long' ? 1.9 : 1.1;
      if (spec.hair !== 'ponytail' && spec.hair !== 'bun') {
        add(0.2, len, 1.4, 0.82, top - len / 2 + 0.1, -0.06); add(0.2, len, 1.4, -0.82, top - len / 2 + 0.1, -0.06);
      } else { add(0.16, 0.7, 1.3, 0.8, 0.35, -0.06); add(0.16, 0.7, 1.3, -0.8, 0.35, -0.06); }
      add(1.62, len, 0.26, 0, top - len / 2 + 0.1, -0.74);
      // fringe
      for (let i = 0; i < 4; i++) add(0.42, 0.42 + r() * 0.12, 0.2, -0.57 + i * 0.38, top - 0.12, 0.7, 0, 0, (r() - 0.5) * 0.3);
      if (spec.hair === 'ponytail') add(0.45, 1.3, 0.45, 0, -0.1, -0.95, 0.35);
      if (spec.hair === 'bun') add(0.7, 0.6, 0.7, 0, top + 0.45, -0.25);
      break;
    }
    case 'afro': case 'curly': {
      const big = spec.hair === 'afro' ? 1.25 : 1.0;
      for (let i = 0; i < 16; i++) {
        const a = r() * Math.PI * 2, b = r() * 0.9;
        const s = 0.45 + r() * 0.3;
        add(s * big, s * big, s * big, Math.cos(a) * 0.62 * big * (0.5 + b), top + 0.1 + r() * 0.3 * big, Math.sin(a) * 0.55 * big * (0.5 + b) - 0.1, r(), r(), r());
      }
      add(1.62, 0.5, 1.46, 0, top, -0.04); add(1.62, 0.8, 0.3, 0, 0.2, -0.65);
      break;
    }
    default: { // spiky (chunky anime)
      add(1.62, 0.36, 1.46, 0, top + 0.08, -0.02);
      add(1.62, 0.9, 0.26, 0, 0.25, -0.68);
      add(0.18, 0.55, 1.3, 0.8, 0.35, -0.08); add(0.18, 0.55, 1.3, -0.8, 0.35, -0.08);
      for (let i = 0; i < 12; i++) {
        const x = (r() - 0.5) * 1.5, z = (r() - 0.5) * 1.3;
        add(0.38 + r() * 0.2, 0.35 + r() * 0.3, 0.38 + r() * 0.2, x, top + 0.22 + r() * 0.15, z, (r() - 0.5) * 0.8, r() * 3, (r() - 0.5) * 0.8);
      }
      for (let i = 0; i < 4; i++) add(0.36, 0.45, 0.22, -0.55 + i * 0.37, top - 0.1, 0.7, -0.2, 0, (r() - 0.5) * 0.6);
    }
  }
  if (spec.hat === 'tophat') {
    const hm = mat({ color: '#111' });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 24), hm); brim.position.y = top + 0.3; group.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.9, 24), hm); crown.position.y = top + 0.75; group.add(crown);
  }
  if (spec.hat === 'chef') {
    const hm = mat({ color: '#ffffff', roughness: 0.9 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 24), hm); band.position.y = top + 0.3; group.add(band);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 14), hm); puff.scale.set(1, 0.7, 1); puff.position.y = top + 0.85; group.add(puff);
  }
  if (spec.hat === 'cap') {
    const hm = mat({ color: spec.hatColor || '#c0392b' });
    const crown = new THREE.Mesh(rbox(1.66, 0.45, 1.5, 0.08), hm); crown.position.set(0, top + 0.18, -0.02); group.add(crown);
    const bill = new THREE.Mesh(rbox(1.4, 0.08, 0.7, 0.03), hm); bill.position.set(0, top - 0.02, 0.95); group.add(bill);
  }
  if (spec.goggles) {
    const gm = mat({ color: '#2a2a2a' });
    const band = new THREE.Mesh(rbox(1.66, 0.18, 1.5, 0.05), gm); band.position.y = top - 0.05; group.add(band);
    for (const x of [-0.35, 0.35]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 20), mat({ color: '#7fd3ff', metalness: 0.4, roughness: 0.15, emissive: '#1a4a66' }));
      l.rotation.x = Math.PI / 2; l.position.set(x, top + 0.02, 0.72); group.add(l);
    }
  }
}

export class Character {
  constructor(spec) {
    this.spec = spec;
    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.root.add(this.body);
    const skin = mat({ color: spec.skin });
    const main = mat({ color: spec.color });
    const torsoMats = [main, main, main, main, mat({ map: tex(torsoFront(spec)) }), main];
    const torso = new THREE.Mesh(rbox(2, 2, 1, 0.08), torsoMats);
    torso.position.y = 3; torso.castShadow = true; this.body.add(torso);
    this.torso = torso;

    // head
    this.head = new THREE.Group(); this.head.position.y = 4.05; this.body.add(this.head);
    this.faceMat = mat({ map: faceTexture(spec, 'neutral', false) });
    const headMesh = new THREE.Mesh(rbox(1.5, 1.35, 1.35, 0.12), [skin, skin, skin, skin, this.faceMat, skin]);
    headMesh.position.y = 0.68; headMesh.castShadow = true;
    this.head.add(headMesh);
    const hair = new THREE.Group(); hair.position.y = 0.68; this.head.add(hair);
    buildHair(spec, hair);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.5), skin); neck.position.y = 4.05; this.body.add(neck);

    // arms
    const sleeve = spec.outfit === 'tshirt' ? 0.38 : spec.outfit === 'vest' ? 0.8 : 0.8;
    const sleeveCol = spec.outfit === 'vest' ? '#f2f0ec' : spec.color;
    const cuff = spec.outfit === 'uniform' ? (spec.trim || '#e8c25a') : spec.outfit === 'suit' ? '#f4f1ea' : null;
    const armMat = mat({ map: tex(limbTex(sleeveCol, spec.skin, sleeve, cuff)) });
    const armMats = [armMat, armMat, mat({ color: sleeveCol }), skin, armMat, armMat];
    this.arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(side * 1.5, 3.85, 0);
      const arm = new THREE.Mesh(rbox(0.98, 2, 1, 0.08), armMats); arm.position.y = -0.85; arm.castShadow = true;
      pivot.add(arm); this.body.add(pivot);
      this.arms.push(pivot);
    }
    // legs
    const legMat = mat({ map: tex(limbTex(spec.pants, spec.shoes, 0.84, null)) });
    const legMats = [legMat, legMat, mat({ color: spec.pants }), mat({ color: spec.shoes }), legMat, legMat];
    this.legs = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.5, 2, 0);
      const leg = new THREE.Mesh(rbox(0.98, 2, 1, 0.06), legMats); leg.position.y = -1; leg.castShadow = true;
      pivot.add(leg); this.body.add(pivot); this.legs.push(pivot);
    }
    if (spec.skirt) {
      const sm = mat({ map: tex(plaid(...(spec.plaid || []))) });
      const skirt = new THREE.Mesh(rbox(2.15, 0.95, 1.15, 0.05), sm); skirt.position.y = 1.62; skirt.castShadow = true;
      this.body.add(skirt);
    }
    this.root.scale.setScalar(spec.height);
    this.expr = 'neutral';
    this.held = null;
  }

  setFace(expr, mouthOpen) {
    const t = faceTexture(this.spec, expr, mouthOpen);
    if (this.faceMat.map !== t) { this.faceMat.map = t; this.faceMat.needsUpdate = true; }
  }

  hold(obj) {
    if (this.held) this.arms[0].remove(this.held);
    this.held = obj;
    if (obj) { obj.position.set(0, -1.95, 0.15); this.arms[0].add(obj); }
  }

  // t: seconds into the beat, T: global time
  pose(name, t, T, opts = {}) {
    const [R, L] = this.arms; // R = character's right (-x)
    const ease = Math.min(1, t / 0.25);
    const breath = Math.sin(T * 2.2 + this.spec.id.length) * 0.03;
    let r = { x: 0, z: -0.06 }, l = { x: 0, z: 0.06 }, head = { x: 0, y: 0, z: 0 }, bodyY = 0, bodyRX = 0, legs = 0;
    switch (name) {
      case 'hold': r = { x: -0.95, z: 0.05 }; break;
      case 'present': r = { x: -1.0, z: -0.35 }; l = { x: -1.0, z: 0.35 }; break;
      case 'point': r = { x: -1.45, z: -0.75 }; break;
      case 'cheer': r = { x: 0, z: -2.7 + Math.sin(T * 10) * 0.1 }; l = { x: 0, z: 2.7 - Math.sin(T * 10) * 0.1 }; bodyY = Math.abs(Math.sin(T * 7)) * 0.35; break;
      case 'wave': l = { x: 0, z: 2.5 + Math.sin(T * 9) * 0.35 }; break;
      case 'crossed': r = { x: -0.85, z: 0.6 }; l = { x: -0.85, z: -0.6 }; head.x = -0.08; break;
      case 'shrug': r = { x: -0.5, z: -0.6 }; l = { x: -0.5, z: 0.6 }; head.z = 0.12; break;
      case 'facepalm': r = { x: -2.55, z: 0.35 }; head.x = 0.25; break;
      case 'think': r = { x: -2.2, z: 0.45 }; head.z = 0.1; head.x = -0.05; break;
      case 'shocked': r = { x: -0.7, z: -0.55 }; l = { x: -0.7, z: 0.55 }; bodyRX = -0.06; break;
      case 'sad': r = { x: 0.05, z: -0.02 }; l = { x: 0.05, z: 0.02 }; head.x = 0.28; bodyRX = 0.06; break;
      case 'angry': r = { x: -0.3, z: -0.25 }; l = { x: -0.3, z: 0.25 }; bodyRX = 0.05; head.x = 0.05; break;
      case 'laugh': r = { x: -0.4, z: 0.5 }; l = { x: -0.4, z: -0.5 }; bodyRX = Math.sin(T * 14) * 0.06 - 0.05; head.x = -0.15 + Math.sin(T * 14) * 0.05; break;
      case 'phone': r = { x: -1.9, z: 0.35 }; head.x = 0.2; break;
      case 'walk': {
        const s = Math.sin(T * 8);
        r = { x: s * 0.6, z: -0.05 }; l = { x: -s * 0.6, z: 0.05 }; legs = s * 0.6; bodyY = Math.abs(Math.cos(T * 8)) * 0.1; break;
      }
      case 'run': {
        const s = Math.sin(T * 13);
        r = { x: s * 1.1, z: -0.05 }; l = { x: -s * 1.1, z: 0.05 }; legs = s * 0.9; bodyY = Math.abs(Math.cos(T * 13)) * 0.2; bodyRX = 0.15; break;
      }
      case 'kneel': legs = 0; bodyY = -0.9; head.x = 0.2; break;
      case 'celebrate': r = { x: -2.9, z: -0.3 }; l = { x: -0.3, z: 0.2 }; bodyY = Math.abs(Math.sin(T * 6)) * 0.4; break;
      case 'counting': r = { x: -1.2, z: 0.3 + Math.sin(T * 12) * 0.1 }; l = { x: -1.2, z: -0.3 }; head.x = 0.2; break;
      default: // idle
        r = { x: Math.sin(T * 1.3) * 0.04, z: -0.06 }; l = { x: -Math.sin(T * 1.3) * 0.04, z: 0.06 };
    }
    if (this.held && !['hold', 'present', 'phone', 'point', 'counting', 'celebrate', 'cheer'].includes(name)) r = { x: -0.95, z: 0.05 };
    const lerp = (a, b) => a + (b - a) * ease;
    R.rotation.x = lerp(R.rotation.x, r.x); R.rotation.z = lerp(R.rotation.z, r.z);
    L.rotation.x = lerp(L.rotation.x, l.x); L.rotation.z = lerp(L.rotation.z, l.z);
    this.legs[0].rotation.x = legs; this.legs[1].rotation.x = -legs;
    this.head.rotation.set(head.x + breath, head.y + (opts.look || 0), head.z);
    this.body.position.y = bodyY + breath * 0.5;
    this.body.rotation.x = bodyRX;
  }
}
