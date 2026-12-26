// Low-poly jointed people. Model faces +z, feet at y=0. Poses are plain angle dictionaries so they can be blended.
import * as THREE from 'three';
export const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
export const mesh = (geo, c, x = 0, y = 0, z = 0, o) => { const m = new THREE.Mesh(geo, typeof c === 'string' ? mat(c, o) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const box = (w, h, d, c, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const cyl = (a, b, h, n, c, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z);
const ico = (r, d, c, x, y, z) => mesh(new THREE.IcosahedronGeometry(r, d), c, x, y, z);
const G = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

export const REST = { lean: 0, twist: 0, side: 0, head: [0, 0, 0], aL: [0.04, 0.1, -0.12], aR: [0.04, -0.1, -0.12], lL: [0, 0], lR: [0, 0], hip: 0, wL: 0 };
const p = o => ({ ...REST, ...o });
// arm = [forward(-)/back(+), outwards (left +, right -), elbow bend(-)], leg = [hip, knee]
export const POSE = {
  stand: p({}), sit: p({ lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.75, 0.06, -0.75], aR: [-0.75, -0.06, -0.75] }),
  sitUp: p({ lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.75, 0.06, -0.75], aR: [-3.0, -0.4, -0.05] }),
  sitWrite: p({ lean: 0.25, head: [0.35, 0, 0], lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.95, 0.15, -0.75], aR: [-0.95, -0.1, -0.8] }),
  sitTurn: p({ twist: 0.9, head: [0, 1.1, 0], lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.5, 0.3, -0.7], aR: [-0.8, -0.1, -0.6] }),
  hips: p({ aL: [0.25, 0.85, -0.25, -1.75], aR: [0.25, -0.85, -0.25, 1.75] }),
  crossed: p({ aL: [-0.75, -0.25, -1.75], aR: [-0.65, 0.25, -1.75] }),
  pointF: p({ lean: 0.12, aR: [-1.5, -0.05, 0], lR: [-0.15, 0.1] }), pointUp: p({ aR: [-2.8, -0.25, -0.1] }),
  shock: p({ lean: -0.12, aL: [-2.2, 0.5, -1.5], aR: [-2.2, -0.5, -1.5] }), gasp: p({ lean: -0.08, aL: [-1.35, -0.3, -2.0], aR: [0.1, -0.15, -0.3] }),
  laugh: p({ lean: 0.55, head: [-0.3, 0, 0], aL: [-0.5, 0.2, -1.3], aR: [-1.7, -0.1, 0], lL: [-0.25, 0.4], lR: [-0.1, 0.25] }),
  cheer: p({ lean: -0.1, aL: [-2.9, 0.35, -0.2], aR: [-2.9, -0.35, -0.2] }),
  guard: p({ lean: 0.25, aL: [-1.3, 0.1, -1.4], aR: [-1.1, -0.1, -1.8], lL: [-0.45, 0.35], lR: [0.35, 0.2] }),
  punch: p({ lean: 0.35, twist: 0.5, aL: [-1.0, 0.1, -1.9], aR: [-1.65, 0.1, 0], lL: [-0.55, 0.4], lR: [0.5, 0.1] }),
  ear: p({ head: [0, 0, 0.3], aL: [-2.0, 0.55, -2.25], aR: [0.05, -0.12, -0.15] }),
  book: p({ aL: [-0.8, -0.12, -1.2], aR: [-0.8, 0.12, -1.2], head: [0.15, 0, 0] }), hold: p({ aL: [-0.7, 0.05, -1.2], aR: [-0.7, -0.05, -1.2] }),
  hands: p({ aL: [-0.35, -0.2, -1.25], aR: [-0.35, 0.2, -1.25] }), limp: p({ lean: 0.15, head: [0.4, 0, 0], aL: [-0.1, 0.02, 0], aR: [-0.1, -0.02, 0] }),
  fly: p({ lean: -0.3, aL: [-2.2, 0.9, -0.4], aR: [-1.4, -1.2, -0.5], lL: [-0.9, 0.7], lR: [0.4, 0.9], head: [-0.4, 0, 0.3] }),
};
export const walk = (t, amt = 0.6, sp = 9) => { const s = Math.sin(t * sp), c = Math.cos(t * sp); return p({ lean: 0.06, hip: Math.abs(c) * 0.03, lL: [-s * amt, Math.max(0, c) * 0.8 * amt + 0.05], lR: [s * amt, Math.max(0, -c) * 0.8 * amt + 0.05], aL: [s * amt * 0.8, 0.1, -0.35], aR: [-s * amt * 0.8, -0.1, -0.35] }); };
const mix = (a, b, k) => Array.isArray(a) ? Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * k) : a + (b - a) * k;
export const blend = (a, b, k) => { const o = {}; for (const q in REST) o[q] = mix(a[q], b[q], k); return o; };
export const tweak = (a, o) => ({ ...a, ...o });

export const FACE = {
  calm: {}, smile: { mouth: [0.075, 0.012], curve: 1 }, happy: { mouth: [0.09, 0.035], brow: 0.02 }, laugh: { mouth: [0.1, 0.075], brow: 0.03, squint: 0.35 },
  shock: { mouth: [0.05, 0.08], brow: 0.045, eye: 1.35, pupil: 0.65 }, stare: { mouth: [0.05, 0.012], eye: 1.25, pupil: 0.6, brow: 0.03 }, panic: { mouth: [0.085, 0.03], eye: 1.35, pupil: 0.55, brow: 0.03, tilt: -0.4, sweat: 1 },
  angry: { mouth: [0.07, 0.014], tilt: 0.5, brow: -0.018, squint: 0.75 }, rage: { mouth: [0.1, 0.05], tilt: 0.6, brow: -0.02, eye: 1.15, pupil: 0.7 }, sad: { mouth: [0.05, 0.012], tilt: -0.45 }, smug: { mouth: [0.07, 0.013], squint: 0.5, brow: 0.01, tilt: 0.1 }, dead: { mouth: [0.06, 0.01], squint: 0.55 },
};

export class Person {
  constructor(s) {
    const k = s.kid ? 1 : 0; this.s = s;
    const D = this.D = k ? { leg: 0.54, tor: 0.4, w: 0.3, r: 0.155, arm: 0.36, lw: 0.062, aw: 0.045 } : { leg: 0.86, tor: 0.56, w: 0.4, r: 0.145, arm: 0.56, lw: 0.082, aw: 0.055 };
    const skin = this.skin = mat(s.skin || '#f0c8a4'), top = mat(s.top || '#4c9ed9'), sleeve = s.long ? top : skin, pants = mat(s.pants || '#4a4d5c'), shoe = mat(s.shoe || '#f2f2f2');
    const root = this.root = new THREE.Group(); root.rotation.order = 'YXZ'; const hips = this.hips = G(root, 0, D.leg, 0);
    // legs
    this.legs = [1, -1].map(x => { const h = G(hips, x * D.w * 0.24, 0, 0), a = D.leg * 0.5; h.add(cyl(D.lw, D.lw * 0.85, a, 6, s.skirt ? skin : pants, 0, -a / 2, 0)); const n = G(h, 0, -a, 0); n.add(cyl(D.lw * 0.85, D.lw * 0.72, a, 6, s.skirt || s.shorts ? skin : pants, 0, -a / 2, 0)); n.add(box(D.lw * 1.7, 0.07, D.lw * 3.1, shoe, 0, -a + 0.035, D.lw * 0.6)); return [h, n]; });
    const pel = cyl(D.w * 0.62, D.w * 0.58, D.tor * 0.26, 4, s.skirt ? mat(s.skirt) : pants, 0, 0.02, 0); pel.rotation.y = Math.PI / 4; const pg = G(hips); pg.scale.z = 0.62; pg.add(pel);
    if (s.skirt) { const sk = cyl(D.w * 0.52, D.w * (s.gown ? 1.35 : 0.72), D.leg * (s.gown ? 0.98 : 0.62), 9, s.skirt, 0, -D.leg * (s.gown ? 0.46 : 0.26), 0); sk.scale.z = 0.8; hips.add(sk); }
    // torso
    const tor = this.tor = G(hips, 0, 0.05, 0), tg = G(tor); tg.scale.z = 0.56; const tm = cyl(D.w * 0.76, D.w * 0.6, D.tor, 4, top, 0, D.tor / 2, 0); tm.rotation.y = Math.PI / 4; tg.add(tm);
    if (s.stripe) for (let i = 0; i < 3; i++) { const f = 0.25 + i * 0.25, w = D.w * (0.6 + 0.16 * f) * 1.02; const q = cyl(w, w, D.tor * 0.09, 4, s.stripe, 0, D.tor * f, 0); q.rotation.y = Math.PI / 4; tg.add(q); }
    if (s.open) { const f = box(D.w * 0.3, D.tor * 0.96, 0.02, s.open, 0, D.tor * 0.5, D.w * 0.265); f.rotation.x = 0.06; tor.add(f); }
    if (s.tie) { const f = box(0.055, D.tor * 0.6, 0.02, s.tie, 0, D.tor * 0.62, D.w * 0.31); f.rotation.x = 0.06; tor.add(f); }
    if (s.badge) tor.add(box(0.09, 0.12, 0.015, '#ffffff', 0.05, D.tor * 0.42, D.w * 0.3), box(0.012, D.tor * 0.5, 0.012, '#d43a4a', 0.05, D.tor * 0.7, D.w * 0.31));
    tor.add(cyl(D.r * 0.42, D.r * 0.45, 0.1, 6, skin, 0, D.tor + 0.03, 0));
    // arms
    this.arms = [1, -1].map(x => { const h = G(tor, x * (D.w * 0.52 + D.aw * 0.5), D.tor * 0.93, 0), a = D.arm * 0.5; h.add(ico(D.aw * 1.55, 0, top, 0, -0.01, 0)); h.add(cyl(D.aw * 1.35, D.aw * 1.3, a * 0.62, 6, top, 0, -a * 0.31, 0), cyl(D.aw, D.aw * 0.9, a * 0.5, 6, sleeve, 0, -a * 0.75, 0)); const n = G(h, 0, -a, 0); n.add(cyl(D.aw * 0.92, D.aw * 0.75, a, 6, sleeve, 0, -a / 2, 0)); const hand = G(n, 0, -a - 0.03, 0); hand.add(box(D.aw * 1.5, D.aw * 2, D.aw * 1.0, skin, 0, -0.01, 0), box(D.aw * 0.5, D.aw * 1.1, D.aw * 0.5, skin, -x * D.aw * 0.85, 0.01, D.aw * 0.2)); return [h, n, hand]; });
    this.head(s, D);
  }
  head(s, D) {
    const r = D.r, H = this.hd = G(this.tor, 0, D.tor + 0.07, 0), skin = this.skin, h = G(H, 0, r * 0.95, 0); this.hh = h;
    const sk = ico(r, 1, skin); sk.scale.set(0.93, 1.1, 0.95); h.add(sk);
    const jaw = box(r * 1.05, r * 0.5, r * 0.95, skin, 0, -r * 0.72, r * 0.12); h.add(jaw);
    const nose = mesh(new THREE.ConeGeometry(r * 0.17, r * 0.42, 4), skin, 0, -r * 0.08, r * 1.0); nose.rotation.x = 0.35; h.add(nose);
    [1, -1].forEach(x => h.add(ico(r * 0.2, 0, skin, x * r * 0.95, -r * 0.05, 0)));
    this.eyes = [1, -1].map(x => { const e = G(h, x * r * 0.36, r * 0.16, r * 0.84); const w = mesh(new THREE.SphereGeometry(r * 0.21, 10, 8), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#555555' })); w.castShadow = false; const pu = mesh(new THREE.SphereGeometry(r * 0.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#15121a' }), 0, 0, r * 0.15); pu.castShadow = false; e.add(w, pu); return [e, w, pu]; });
    this.brows = [1, -1].map(x => { const b = box(r * 0.42, r * 0.09, r * 0.1, s.brow || s.hair || '#3a2616', x * r * 0.36, r * 0.5, r * 0.95); h.add(b); return b; });
    this.mouth = box(1, 1, r * 0.1, s.lips || '#8c3a3a', 0, -r * 0.52, r * 0.93); this.mouth.castShadow = false; h.add(this.mouth);
    this.teeth = box(1, 1, r * 0.1, '#ffffff', 0, -r * 0.45, r * 0.935); this.teeth.castShadow = false; h.add(this.teeth);
    this.sweat = [1, -1].map(x => { const d = mesh(new THREE.ConeGeometry(r * 0.07, r * 0.26, 5), new THREE.MeshBasicMaterial({ color: '#8fdcff' }), x * r * 0.85, 0, r * 0.6); h.add(d); return d; });
    if (s.glasses) [1, -1].forEach(x => { const g = mesh(new THREE.TorusGeometry(r * 0.29, r * 0.035, 4, 10), '#22222a', x * r * 0.36, r * 0.14, r * 1.06); h.add(g); });
    const c = s.hair ? mat(s.hair) : null, st = s.style || 'short';
    if (c) {
      const cap = mesh(new THREE.SphereGeometry(r * 1.13, 8, 4, 0, 6.2832, 0, 1.55), c, 0, r * 0.12, -r * 0.1); cap.rotation.x = -0.42; cap.scale.set(0.98, 1.05, 1); h.add(cap);
      const f = (x, y, z, sx, sy, sz, rz = 0) => { const b = box(sx * r, sy * r, sz * r, c, x * r, y * r, z * r); b.rotation.z = rz; h.add(b); };
      if (st === 'short') { f(0.12, 0.8, 0.66, 1.35, 0.26, 0.5, -0.1); f(-0.45, 0.72, 0.72, 0.5, 0.3, 0.36, 0.35); }
      if (st === 'spiky') for (let i = 0; i < 9; i++) { const q = mesh(new THREE.ConeGeometry(r * 0.26, r * 0.6, 4), c, (i % 3 - 1) * r * 0.55, r * 1.12, (Math.floor(i / 3) - 1) * r * 0.5 + r * 0.1); q.rotation.set((Math.floor(i / 3) - 1) * 0.4, 0, -(i % 3 - 1) * 0.45); h.add(q); }
      if (st === 'curly') for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.25 + (i / 16) * 0.75; h.add(ico(r * 0.4, 0, c, Math.cos(a) * r * q, r * (1.12 - q * 0.65), Math.sin(a) * r * q * 0.9 - r * 0.2)); }
      if (st === 'bob' || st === 'long') { const L = st === 'long' ? 2.5 : 1.55; f(0, 0.55 - L / 2 + 0.2, -0.75, 1.9, L, 0.6); f(0.98, 0.5 - L * 0.42, -0.1, 0.34, L * 0.9, 1.2); f(-0.98, 0.5 - L * 0.42, -0.1, 0.34, L * 0.9, 1.2); f(0.2, 0.82, 0.66, 1.5, 0.3, 0.45, -0.1); }
      if (st === 'bun') { h.add(ico(r * 0.5, 0, c, 0, r * 1.35, -r * 0.45)); f(0, 0.95, 0.55, 1.4, 0.3, 0.5); }
      if (st === 'pony') { f(0, 0.95, 0.55, 1.4, 0.3, 0.5, 0.1); const q = mesh(new THREE.ConeGeometry(r * 0.38, r * 1.9, 5), c, 0, -r * 0.1, -r * 1.35); q.rotation.x = Math.PI + 0.3; h.add(q); h.add(ico(r * 0.3, 0, c, 0, r * 0.75, -r * 1.05)); }
      if (st === 'pigs') { f(0, 0.95, 0.55, 1.4, 0.3, 0.5, 0.1); [1, -1].forEach(x => { h.add(ico(r * 0.42, 0, c, x * r * 1.3, r * 0.3, -r * 0.2)); f(x * 1.42, -0.15, -0.2, 0.35, 0.8, 0.35, x * 0.25); }); }
    }
    if (s.beard) { const b = mat(s.hair || '#444'); h.add(box(r * 1.35, r * 0.75, r * 0.7, b, 0, -r * 0.95, r * 0.42), box(r * 0.2, r * 0.8, r * 0.8, b, r * 0.88, -r * 0.45, r * 0.2), box(r * 0.2, r * 0.8, r * 0.8, b, -r * 0.88, -r * 0.45, r * 0.2)); h.add(box(r * 0.8, r * 0.15, r * 0.15, b, 0, -r * 0.33, r * 0.98)); }
    if (s.veil) { const v = mesh(new THREE.ConeGeometry(r * 1.9, r * 5.5, 8, 1, true), mat('#ffffff', { transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, -r * 1.3, -r * 0.9); v.castShadow = false; h.add(v); for (let i = 0; i < 5; i++) h.add(ico(r * 0.22, 0, i % 2 ? '#f6a5c0' : '#ffffff', (i - 2) * r * 0.36, r * 1.12, r * 0.3)); }
  }
  set(P, f = {}, t = 0, talk = false) {
    const D = this.D, j = (o, x, y, z) => o.rotation.set(x, y, z);
    this.hips.position.y = D.leg + P.hip; j(this.tor, P.lean, P.twist, P.side); j(this.hd, P.head[0], P.head[1], P.head[2]);
    [P.aL, P.aR].forEach((a, i) => { this.arms[i][0].rotation.set(a[0], 0, a[1], 'ZXY'); this.arms[i][1].rotation.set(a[2], 0, a[3] || 0); }); [P.lL, P.lR].forEach((a, i) => { this.legs[i][0].rotation.x = a[0]; this.legs[i][1].rotation.x = a[1]; });
    const r = D.r, blink = ((t * 0.31 + this.root.position.x * 0.37 + this.root.position.z * 0.21) % 1 + 1) % 1 < 0.03, sq = blink ? 0.08 : f.squint ?? 1, lk = f.look || [0, 0];
    this.eyes.forEach(([e, , pu]) => { const s = f.eye || 1; e.scale.set(s, s * sq, s); const ps = f.pupil || 1, off = Math.hypot(lk[0], lk[1]); pu.scale.set(ps, ps, 0.45); pu.position.set(lk[0] * r * 0.09, lk[1] * r * 0.09, r * (0.195 - off * 0.02)); });
    this.brows.forEach((b, i) => { b.position.y = r * 0.5 + (f.brow || 0) * 1.2 + ((f.eye || 1) - 1) * r * 0.25; b.rotation.z = (i ? -1 : 1) * (f.tilt || 0); });
    let [w, h] = f.mouth || [0.055, 0.012]; if (talk) h = 0.015 + 0.05 * Math.abs(Math.sin(t * 19) * 0.7 + Math.sin(t * 13) * 0.3); const q = r / 0.145;
    this.mouth.scale.set(w * q, h * q, 1); this.teeth.visible = h > 0.028; this.teeth.scale.set(w * q * 0.8, h * q * 0.28, 1); this.teeth.position.y = -r * 0.52 + h * q * 0.32;
    this.sweat.forEach((d, i) => { d.visible = !!f.sweat; d.position.y = r * (0.75 - ((t * 0.9 + i * 0.5) % 1) * 1.1); });
  }
}
