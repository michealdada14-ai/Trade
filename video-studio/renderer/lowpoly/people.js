// Soft vinyl-toy people. Model faces +z, feet at y=0. Poses are plain angle dictionaries; main.js runs them through springs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const mats = {};
export const mat = (c, o) => { if (o) return new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0, ...o }); return mats[c] || (mats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0 })); };
export const mesh = (geo, c, x = 0, y = 0, z = 0, o) => {
  if (geo.type === 'IcosahedronGeometry') { const r = geo.parameters.radius; geo = new THREE.SphereGeometry(r, r > 0.12 ? 18 : 12, r > 0.12 ? 13 : 9); }
  const m = new THREE.Mesh(geo, typeof c === 'string' ? mat(c, o) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
};
export const box = (w, h, d, c, x, y, z, o) => { const s = Math.min(w, h, d); return mesh(s > 0.025 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(s * 0.3, 0.035)) : new THREE.BoxGeometry(w, h, d), c, x, y, z, o); };
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 18, 14), c, x, y, z); m.scale.set(sx, sy, sz); return m; };
const cap = (r, l, c, x, y, z, r2 = r) => { const m = mesh(new THREE.CapsuleGeometry(r, l, 4, 12), c, x, y, z); if (r2 !== r) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (r2 / r - 1) * (0.5 - p.getY(i) / (l + 2 * r)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } m.geometry.computeVertexNormals(); } return m; };
const lathe = (pts, c, p0 = 0, len = Math.PI * 2, n = 26) => mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n, p0, len), typeof c === 'string' ? mat(c, { side: THREE.DoubleSide }) : c);
const G = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

export const REST = { lean: 0, twist: 0, side: 0, head: [0, 0, 0], aL: [0.04, 0.12, -0.18, 0], aR: [0.04, -0.12, -0.18, 0], lL: [0, 0], lR: [0, 0], hip: 0, hL: 0.35, hR: 0.35, pt: 0 };
const p = o => ({ ...REST, ...o });
// arm = [forward(-)/back(+), outwards (left +, right -), elbow bend(-), elbow side], leg = [hip, knee], hL/hR = finger curl, pt = right index points
export const POSE = {
  stand: p({}), sit: p({ lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.75, 0.06, -0.75], aR: [-0.75, -0.06, -0.75] }),
  sitUp: p({ lean: -0.04, side: 0.1, lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.75, 0.06, -0.75], aR: [-2.95, 0.5, -0.1], hR: 0.05 }),
  sitWrite: p({ lean: 0.25, head: [0.35, 0, 0], lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.95, 0.15, -0.75], aR: [-0.95, -0.1, -0.8], hR: 0.9 }),
  sitTurn: p({ twist: 0.9, head: [0, 1.1, 0], lL: [-1.5, 1.45], lR: [-1.5, 1.45], aL: [-0.5, 0.3, -0.7], aR: [-0.8, -0.1, -0.6] }),
  hips: p({ aL: [0.25, 0.85, -0.25, -1.75], aR: [0.25, -0.85, -0.25, 1.75], hL: 0.9, hR: 0.9, lean: -0.05 }),
  crossed: p({ aL: [-0.75, -0.25, -1.75], aR: [-0.65, 0.25, -1.75], hL: 0.8, hR: 0.8 }),
  pointF: p({ lean: 0.12, aR: [-1.5, -0.05, 0], lR: [-0.15, 0.1], pt: 1, hL: 1 }), pointUp: p({ aR: [-2.8, 0.25, -0.1], pt: 1 }),
  shock: p({ lean: -0.12, aL: [-2.2, 0.5, -1.5], aR: [-2.2, -0.5, -1.5], hL: 0, hR: 0 }), gasp: p({ lean: -0.08, aL: [-1.35, -0.3, -2.0], aR: [0.1, -0.15, -0.3], hL: 0.1 }),
  laugh: p({ lean: 0.55, head: [-0.3, 0, 0], aL: [-0.5, 0.2, -1.3], aR: [-1.7, -0.1, 0], lL: [-0.25, 0.4], lR: [-0.1, 0.25], pt: 1 }),
  cheer: p({ lean: -0.1, aL: [-2.9, -0.5, -0.2], aR: [-2.9, 0.5, -0.2], hL: 0, hR: 0 }),
  guard: p({ lean: 0.25, aL: [-1.3, 0.1, -1.4], aR: [-1.1, -0.1, -1.8], lL: [-0.45, 0.35], lR: [0.35, 0.2], hL: 1, hR: 1 }),
  punch: p({ lean: 0.35, twist: 0.5, aL: [-1.0, 0.1, -1.9], aR: [-1.65, 0.1, 0], lL: [-0.55, 0.4], lR: [0.5, 0.1], hL: 1, hR: 1 }),
  ear: p({ head: [0, 0, 0.3], aL: [-2.0, 0.55, -2.25], aR: [0.05, -0.12, -0.15], hL: 0.7 }),
  book: p({ aL: [-0.8, -0.12, -1.2], aR: [-0.8, 0.12, -1.2], head: [0.15, 0, 0] }), hold: p({ aL: [-0.7, 0.05, -1.2], aR: [-0.7, -0.05, -1.2] }),
  hands: p({ aL: [-0.35, -0.2, -1.25], aR: [-0.35, 0.2, -1.25], hL: 0.6, hR: 0.6 }), limp: p({ lean: 0.15, head: [0.4, 0, 0], aL: [-0.1, 0.02, 0], aR: [-0.1, -0.02, 0] }),
  fly: p({ lean: -0.3, aL: [-2.2, 0.9, -0.4], aR: [-1.4, -1.2, -0.5], lL: [-0.9, 0.7], lR: [0.4, 0.9], head: [-0.4, 0, 0.3], hL: 0, hR: 0 }),
};
export const walk = (t, amt = 0.6, sp = 9) => { const s = Math.sin(t * sp), c = Math.cos(t * sp); return p({ lean: 0.08, twist: s * 0.14 * amt, side: s * 0.05, head: [0, -s * 0.1 * amt, -s * 0.04], hip: Math.abs(c) * 0.045 - 0.02, lL: [-s * amt, Math.max(0, c) * 0.95 * amt + 0.05], lR: [s * amt, Math.max(0, -c) * 0.95 * amt + 0.05], aL: [s * amt * 0.9, 0.12, -0.4 - Math.max(0, -s) * 0.3], aR: [-s * amt * 0.9, -0.12, -0.4 - Math.max(0, s) * 0.3] }); };
const mix = (a, b, k) => Array.isArray(a) ? Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * k) : a + (b - a) * k;
export const blend = (a, b, k) => { const o = {}; for (const q in REST) o[q] = mix(a[q] ?? REST[q], b[q] ?? REST[q], k); return o; };
export const tweak = (a, o) => ({ ...a, ...o });

// mouth [half width, openness], curve = smile(+)/frown(-), eye = size, squint 1 open..0 shut, pupil = size, brow = lift, tilt = angry(+)/sad(-)
export const FACE = {
  calm: { curve: 0.15 }, smile: { mouth: [0.05, 0], curve: 0.8, low: 0.12 }, happy: { mouth: [0.062, 0.03], curve: 0.9, brow: 0.015, low: 0.25 }, laugh: { mouth: [0.066, 0.06], curve: 0.8, brow: 0.03, squint: 0.42, low: 0.45 },
  shock: { nb: 1, mouth: [0.034, 0.075], curve: -0.1, brow: 0.045, eye: 1.22, pupil: 0.62 }, stare: { nb: 1, mouth: [0.03, 0], curve: -0.1, eye: 1.14, pupil: 0.6, brow: 0.03 }, panic: { mouth: [0.062, 0.028], curve: -0.8, eye: 1.2, pupil: 0.52, brow: 0.035, tilt: -0.45, sweat: 1, wob: 1 },
  angry: { nb: 1, mouth: [0.045, 0], curve: -0.75, tilt: 0.5, brow: -0.02, squint: 0.7 }, rage: { nb: 1, mouth: [0.07, 0.045], curve: -0.5, tilt: 0.62, brow: -0.02, eye: 1.08, pupil: 0.7 }, sad: { mouth: [0.036, 0], curve: -0.8, tilt: -0.5, brow: 0.01, squint: 0.8 }, smug: { mouth: [0.05, 0.004], curve: 0.8, squint: 0.55, brow: 0.012, tilt: 0.14, low: 0.2, skew: 0.35 }, dead: { mouth: [0.04, 0], curve: -0.2, squint: 0.45 },
};
export const FACE0 = { mouth: [0.036, 0], curve: 0, eye: 1, squint: 1, pupil: 1, brow: 0, tilt: 0, low: 0, skew: 0, look: [0, 0], sweat: 0, wob: 0, nb: 0, one: 0 };   // one = how far the left eye alone is open while the other stays shut

export class Person {
  constructor(s) {
    const k = s.kid ? 1 : 0; this.s = s;
    const D = this.D = k ? { leg: 0.54, tor: 0.36, w: 0.29, r: 0.2, arm: 0.35, lw: 0.064, aw: 0.044 } : { leg: 0.86, tor: 0.54, w: 0.4, r: 0.178, arm: 0.56, lw: 0.082, aw: 0.053 };
    const skin = this.skin = mat(s.skin || '#f0c8a4', { roughness: 0.62 }), topc = s.top || '#4c9ed9', top = mat(topc), sleeve = s.long ? top : skin, pants = mat(s.pants || '#4a4d5c'), shoe = mat(s.shoe || '#f4f1ea');
    const root = this.root = new THREE.Group(); root.rotation.order = 'YXZ'; const hips = this.hips = G(root, 0, D.leg, 0);
    this.legs = [1, -1].map(x => { const h = G(hips, x * D.w * 0.23, 0, 0), a = D.leg * 0.5, lo = s.skirt || s.shorts ? skin : pants; h.add(cap(D.lw, a - D.lw * 0.6, s.skirt ? skin : pants, 0, -a / 2, 0, D.lw * 0.88)); const n = G(h, 0, -a, 0); n.add(cap(D.lw * 0.9, a - D.lw * 1.5, lo, 0, -a / 2 + D.lw * 0.3, 0, D.lw * 0.8)); const f = G(n, 0, -a + 0.045, 0); f.add(ball(D.lw * 0.98, shoe, 0, 0.0, D.lw * 0.75, 0.95, 0.68, 1.55), ball(D.lw * 1.02, shade(s.shoe || '#f4f1ea', 0.6), 0, -0.03, D.lw * 0.75, 0.95, 0.25, 1.55)); return [h, n, f]; });
    const W = D.w, T = D.tor; const pel = ball(W * 0.5, s.skirt ? mat(s.skirt) : pants, 0, 0.03, 0, 0.98, 0.62, 0.7); hips.add(pel);
    if (s.skirt) { const L = D.leg * (s.gown ? 0.93 : 0.58), b = W * (s.gown ? 1.2 : 0.72); const sk = lathe([[W * 0.46, 0.12], [W * 0.52, 0], [(W * 0.52 + b) / 2 * 0.98, -L * 0.5], [b, -L], [b * 0.96, -L - 0.012], [0.01, -L * 0.96]], s.skirt); sk.scale.z = 0.8; hips.add(sk); this.skirt = sk; }
    // torso: turned profile, flattened front to back; stripes, shirt front and tie are slices of the same profile
    const tor = this.tor = G(hips, 0, 0.05, 0), tg = G(tor); tg.scale.z = 0.66;
    const R = f => W * (f < 0 ? 0.44 : f < 0.72 ? 0.47 + 0.07 * Math.sin(f / 0.72 * 1.57) : Math.max(0.16, 0.54 * Math.sqrt(Math.max(0, 1 - ((f - 0.72) / 0.32) ** 2.4)))), prof = (a, b, e = 0, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const f = a + (b - a) * i / n; return [R(f) + e, f * T]; });
    tg.add(lathe([[0.01, -0.02], ...prof(-0.02, 1.02), [0.01, T * 1.02]], topc));
    if (s.stripe) for (let i = 0; i < 3; i++) tg.add(lathe(prof(0.12 + i * 0.24, 0.23 + i * 0.24, 0.0025, 4), s.stripe));
    if (s.open) { tg.add(lathe(prof(0.02, 0.97, 0.004), s.open, -0.24, 0.48, 8)); for (const x of [-1, 1]) tg.add(lathe(prof(0.42, 0.98, 0.009, 8), shade(topc, 0.82), x > 0 ? 0.2 : -0.36, 0.16, 4)); }
    if (s.tie) { tg.add(lathe(prof(0.3, 0.9, 0.011), s.tie, -0.075, 0.15, 4)); }
    if (s.badge) { tg.add(lathe(prof(0.5, 0.98, 0.012), '#d43a4a', 0.12, 0.05, 2), lathe(prof(0.34, 0.52, 0.014, 4), '#ffd34d', 0.03, 0.22, 4)); }
    const col = mesh(new THREE.TorusGeometry(D.r * 0.44, D.r * 0.1, 8, 18), s.open && s.open !== '#f7efe0' ? s.open : shade(topc, 0.88), 0, T * 0.99, 0); col.rotation.x = Math.PI / 2; tor.add(col); tor.add(cap(D.r * 0.36, 0.06, skin, 0, T + 0.02, 0));
    this.arms = [1, -1].map(x => { const h = G(tor, x * (W * 0.5 + D.aw * 0.35), T * 0.84, 0), a = D.arm * 0.5; h.add(ball(D.aw * 1.24, top, 0, 0, 0)); h.add(cap(D.aw * 1.17, a * 0.38, top, 0, -a * 0.27, 0), cap(D.aw, a * 0.72, sleeve, 0, -a * 0.55, 0)); const n = G(h, 0, -a, 0); n.add(cap(D.aw * 0.98, a - D.aw * 1.2, sleeve, 0, -a / 2, 0, D.aw * 0.8)); if (s.long) n.add(mesh(new THREE.CylinderGeometry(D.aw * 0.98, D.aw * 0.98, 0.03, 14), shade(topc, 0.85), 0, -a + 0.015, 0));
      const hand = G(n, 0, -a - 0.03, 0), q = D.aw; hand.add(ball(q * 0.98, skin, 0, -q * 0.15, 0, 0.62, 1, 0.95)); const th = cap(q * 0.27, q * 0.5, skin, 0, 0, 0); const tg_ = G(hand, 0, q * 0.1, q * 0.75); tg_.rotation.x = -0.75; th.position.y = -q * 0.4; tg_.add(th);
      const fs = [0, 1, 2, 3].map(i => { const f = G(hand, 0, -q * 0.85, q * (0.62 - i * 0.42)); f.add(cap(q * 0.23, q * (i === 3 ? 0.45 : 0.62), skin, 0, -q * 0.38, 0)); return f; }); return [h, n, hand, fs, -x]; });
    this.head(s, D);
  }
  head(s, D) {
    const r = D.r, H = this.hd = G(this.tor, 0, D.tor + 0.035, 0), skin = this.skin, h = G(H, 0, r * 0.95, 0), kid = s.kid; this.hh = h; const E = this.E = [r * (kid ? 1.0 : 0.92), r * (kid ? 0.98 : 1.06), r * 0.93];
    const sk = mesh(new THREE.SphereGeometry(1, 28, 22), skin); const P = sk.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), f = y < 0 ? 1 - 0.13 * y * y * (kid ? 0.6 : 1.3) : 1 - 0.03 * y; P.setXYZ(i, P.getX(i) * E[0] * f, y * E[1], P.getZ(i) * E[2] * (y < 0 ? 1 - 0.05 * y * y : 1)); } sk.geometry.computeVertexNormals(); h.add(sk);
    this.surf = (x, y) => E[2] * Math.sqrt(Math.max(0.05, 1 - (x / E[0]) ** 2 - (y / E[1]) ** 2));
    h.add(ball(r * 0.135, mat(shade(s.skin || '#f0c8a4', 0.94), { roughness: 0.6 }), 0, -r * 0.14, this.surf(0, -r * 0.14) + r * 0.04, 1, 0.85, 1));
    [1, -1].forEach(x => { h.add(ball(r * 0.21, skin, x * E[0] * 0.98, -r * 0.06, -r * 0.05, 0.5, 1, 0.8)); if (!s.beard && !(s.dot && !kid)) { const c = mesh(new THREE.CircleGeometry(r * 0.17, 14), new THREE.MeshBasicMaterial({ color: '#ff6f6a', transparent: true, opacity: kid ? 0.26 : 0.16, depthWrite: false })); const cx = x * r * 0.58, cy = -r * 0.27; c.castShadow = false; c.position.set(cx, cy, this.surf(cx, cy) + r * 0.012); c.lookAt(cx * 3, cy * 2.2, r * 4); c.scale.y = 0.72; h.add(c); } });
    const er = this.er = r * (kid ? 0.27 : 0.235), ex = r * (kid ? 0.37 : 0.35), iris = s.eyes || (['#5a3a1e', '#3f6f9a', '#4a7a4a'][(s.hair || '#').charCodeAt(2) % 3]), lidm = mat(shade(s.skin || '#f0c8a4', 0.93), { roughness: 0.65, side: THREE.DoubleSide });
    // deadpan look (s.dot): small dark oval eyes, a drawn line when shut, heavy brows
    if (s.dot) this.dots = [1, -1].map(x => { const dx = x * r * (kid ? 0.36 : 0.33), dy = r * 0.1, e = G(h, dx, dy, this.surf(dx, dy)); e.rotation.y = x * 0.3; const ink = new THREE.MeshStandardMaterial({ color: '#17131a', roughness: 0.22 }), b = ball(r * (kid ? 0.115 : 0.1), ink, 0, 0, 0, 0.72, 1.45, 0.42), hl = ball(r * 0.026, new THREE.MeshBasicMaterial({ color: '#ffffff' }), r * 0.02, r * 0.07, r * 0.036, 1, 1.3, 0.6); b.castShadow = hl.castShadow = false; const o = G(e); o.add(b, hl); if (s.lips) { const la = cap(r * 0.02, r * 0.075, ink, x * r * 0.09, r * 0.12, 0); la.rotation.z = -x * 0.95; o.add(la); }
      const shut = mesh(new THREE.TorusGeometry(r * 0.115, r * 0.02, 6, 18, 2.3), ink, 0, r * 0.075, r * 0.004); shut.rotation.z = Math.PI + 0.42; shut.castShadow = false; e.add(shut); if (s.lips) for (const q of [-1, 0, 1]) { const la = cap(r * 0.013, r * 0.045, ink, q * r * 0.085, -r * (0.075 - Math.abs(q) * 0.025), r * 0.01); la.rotation.z = q * 0.5; shut.add(la); la.position.y *= -1; } return { e, o, shut, x: dx, y: dy, side: x }; });
    this.eyes = s.dot ? [] : [1, -1].map(x => { const e = G(h, x * ex, r * 0.1, this.surf(ex, r * 0.1) - er * 0.5); e.rotation.y = x * 0.16; const w = mesh(new THREE.SphereGeometry(er, 18, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#6b6b70' })); w.castShadow = false; w.scale.set(0.93, 1.0, 0.9);
      const b = G(e), ir = mesh(new THREE.CircleGeometry(er * 0.56, 20), new THREE.MeshBasicMaterial({ color: iris })), pu = mesh(new THREE.CircleGeometry(er * 0.36, 18), new THREE.MeshBasicMaterial({ color: '#14101a' })), hl = mesh(new THREE.CircleGeometry(er * 0.14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' })); [ir, pu, hl].forEach((m, i) => { m.castShadow = m.receiveShadow = false; m.position.set(i === 2 ? er * 0.17 : 0, i === 2 ? er * 0.2 : 0, er * (0.925 + i * 0.02)); b.add(m); });
      const lid = (up) => { const m = mesh(new THREE.SphereGeometry(er * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidm); m.castShadow = false; m.scale.set(0.95, 1, 1); const g = G(e); g.add(m); if (!up) m.rotation.x = Math.PI; return g; }; const u = lid(true), l = lid(false); e.add(w); if (s.lips) { const la = mesh(new THREE.TorusGeometry(er * 1.09, er * 0.07, 6, 16, Math.PI), '#1d161b', 0, 0, 0); la.rotation.x = Math.PI / 2; la.scale.set(0.96, 1.02, 1); u.add(la); } return [e, w, b, pu, u, l, ir]; });
    this.brows = [1, -1].map(x => { const b = cap(r * (s.dot ? (s.lips ? 0.055 : 0.082) : s.lips ? 0.042 : 0.058), r * (s.dot ? 0.25 : 0.3), s.brow || shade(s.hair || '#3a2616', 0.42), 0, 0, 0); b.rotation.z = Math.PI / 2; const g = G(h, x * ex, r * 0.5, 0); g.add(b); return g; });
    // mouth: a live outline laid on the curved face
    const N = this.N = 18, mk = (c, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3 * 7), 3)); const id = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 6; k++) { const a = i * 7 + k; id.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); } g.setIndex(id); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.frustumCulled = false; h.add(m); return m; };
    this.lipM = mk(s.lips || shade(s.skin || '#f0c8a4', 0.17), N); this.inM = mk('#4a141c', N); this.tgM = mk('#e2707a', N); this.thM = mk('#ffffff', N);
    this.sweat = [1, -1].map(x => { const d = ball(r * 0.075, new THREE.MeshStandardMaterial({ color: '#9fe2ff', roughness: 0.1, emissive: '#2a6a8a' }), 0, 0, 0, 1, 1.5, 1); h.add(d); return d; });
    if (s.glasses) { [1, -1].forEach(x => { const g = mesh(new THREE.TorusGeometry(er * 1.32, r * 0.035, 8, 24), '#23222b', x * ex, r * 0.1, this.surf(ex, r * 0.1) + er * 0.42); g.rotation.y = x * 0.16; h.add(g); const a = box(r * 0.03, r * 0.05, r * 0.62, '#23222b', x * E[0] * 0.95, r * 0.12, r * 0.2); h.add(a); }); h.add(box(r * 0.2, r * 0.04, r * 0.04, '#23222b', 0, r * 0.13, this.surf(0, r * 0.1) + r * 0.1)); }
    this.sway = []; const swing = (x, y, z) => { const g = G(h, x * r, y * r, z * r); this.sway.push(g); return g; };
    const c = s.hair ? mat(s.hair, { roughness: 0.55 }) : null, c2 = s.hair ? mat(shade(s.hair, 0.86), { roughness: 0.55 }) : null, st = s.style || 'short';
    if (c) {
      const capm = (a, tilt, k = 1.07) => { const m = mesh(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, a), mat(s.hair, { roughness: 0.55, side: THREE.DoubleSide }), 0, r * 0.06, -r * 0.05); m.scale.set(E[0] * k, E[1] * k, E[2] * (k + 0.04)); m.rotation.x = tilt - 0.3; h.add(m); };
      const lock = (x, y, z, sx, sy, sz, rx = 0, rz = 0, m = c, par = h, ry = 0) => { const b = ball(r, m, x * r, y * r, z * r, sx, sy, sz); b.rotation.set(rx, ry, rz); par.add(b); return b; };
      if (st === 'short') { capm(1.75, -0.5); lock(0.3, 0.8, 0.62, 0.5, 0.2, 0.34, 0.5, -0.25); lock(-0.28, 0.84, 0.62, 0.42, 0.19, 0.32, 0.5, 0.22, c2); lock(0.02, 0.96, 0.42, 0.52, 0.2, 0.4, 0.3, -0.08); lock(0.05, 1.1, -0.1, 0.4, 0.14, 0.5); }
      if (st === 'spiky') { capm(1.7, -0.5); for (let i = 0; i < 13; i++) { const a = i * 2.39996, q = Math.sqrt(i / 13) * 0.82, x = Math.cos(a) * q, z = Math.sin(a) * q; const k = mesh(new THREE.ConeGeometry(r * 0.24, r * 0.62, 10), i % 3 ? c : c2, x * r * 0.95, r * (1.24 - q * q * 0.5), z * r * 0.9 - r * 0.02); k.rotation.set(z * 0.95 + 0.12, 0, -x * 0.95); h.add(k); } lock(0.0, 0.84, 0.66, 0.62, 0.16, 0.24, 0.5); }
      if (st === 'curly') { capm(1.75, -0.45, 1.05); for (let i = 0; i < 34; i++) { const a = i * 2.39996, q = i / 34, ph = q * 1.75, x = Math.sin(ph) * Math.cos(a), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(a); if (z > 0.45 && y < 0.5) continue; h.add(ball(r * 0.25, i % 3 ? c : c2, x * E[0] * 1.08, y * E[1] * 1.08 + r * 0.06, z * E[2] * 1.05 - r * 0.05)); } }
      if (st === 'bob' || st === 'long') { const L = st === 'long' ? 1.35 : 0.8; capm(1.8, -0.48, 1.09); lock(0.36, 0.78, 0.62, 0.62, 0.2, 0.32, 0.5, -0.38); lock(-0.45, 0.76, 0.58, 0.42, 0.18, 0.3, 0.5, 0.45, c2); const b = swing(0, 0.35, -0.45); lock(0, -L * 0.72, -0.28, 0.98, L, 0.42, 0, 0, c, b); for (const x of [1, -1]) { const g = swing(x * 0.93, 0.35, -0.05); lock(x * 0.06, -L * 0.62, 0, 0.22, L * 0.86, 0.48, 0, 0, x > 0 ? c : c2, g); } }
      if (st === 'mop') { capm(1.78, -0.42, 1.09); for (let i = 0; i < 9; i++) { const a = -1.15 + i * 0.29; lock(Math.sin(a) * 0.72, 0.72 + (i % 2) * 0.06 - Math.abs(a) * 0.1, Math.cos(a) * 0.62, 0.24, 0.13, 0.2, 0.55, (i % 2 ? 0.5 : 0.25), i % 2 ? c2 : c); } for (let i = 0; i < 6; i++) { const a = i * 1.05; lock(Math.cos(a) * 0.36, 1.06, Math.sin(a) * 0.36 - 0.1, 0.32, 0.16, 0.3, Math.sin(a) * 0.5, -Math.cos(a) * 0.6, i % 2 ? c : c2); } const u = lock(0.12, 1.24, -0.2, 0.09, 0.22, 0.09, -0.4, -0.35); u.castShadow = true; }
      if (st === 'ring') for (let i = 0; i < 13; i++) { const a = Math.PI * (-0.06 + 1.12 * i / 12); lock(Math.cos(a) * 0.93, 0.0 + (i % 2) * 0.07, -Math.sin(a) * 0.92, 0.17, 0.25, 0.17, 0, 0, i % 2 ? c : c2); }
      if (st === 'bun') { capm(1.75, -0.45); lock(0, 1.28, -0.35, 0.46, 0.42, 0.46, 0, 0, c2); lock(0.25, 0.82, 0.6, 0.5, 0.17, 0.3, 0.5, -0.3); lock(-0.3, 0.82, 0.6, 0.45, 0.17, 0.3, 0.5, 0.3); }
      if (st === 'pony') { capm(1.75, -0.45); lock(0.2, 0.82, 0.6, 0.62, 0.18, 0.3, 0.5, -0.22); const g = swing(0, 0.65, -0.98); h.add(ball(r * 0.17, '#e2574c', 0, r * 0.65, -r * 1.02)); lock(0, -0.55, -0.32, 0.32, 0.78, 0.32, 0.35, 0, c, g); }
      if (st === 'pigs') { capm(1.75, -0.45); lock(0.24, 0.82, 0.6, 0.5, 0.17, 0.3, 0.5, -0.25); lock(-0.24, 0.82, 0.6, 0.5, 0.17, 0.3, 0.5, 0.25); [1, -1].forEach(x => { const g = swing(x * 1.02, 0.38, -0.2); g.add(ball(r * 0.14, '#ffd34d', 0, 0, 0)); lock(x * 0.24, -0.34, 0, 0.3, 0.5, 0.3, 0, x * 0.35, c, g); }); }
    }
    if (s.dot && c && ['bun', 'mop', 'short', 'pony', 'pigs'].includes(st)) h.add(ball(r, c, 0, r * 0.12, -r * 0.38, 0.97, 0.9, 0.7));   // hair down to the neck at the back
    if (s.beard) { const b = mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 1.85, 1.3), mat(s.hair, { roughness: 0.6, side: THREE.DoubleSide }), 0, r * 0.02, r * 0.03); b.scale.set(E[0] * 1.08, E[1] * 1.13, E[2] * 1.09); b.rotation.x = 0.18; h.add(b); this.beard = b; [1, -1].forEach(x => { const m = ball(r, c, x * r * 0.17, -r * 0.33, this.surf(0.17 * r, -r * 0.33) + r * 0.05, 0.22, 0.075, 0.1); m.rotation.z = -x * 0.28; h.add(m); const sb = ball(r, c, x * E[0] * 0.98, -r * 0.18, r * 0.1, 0.09, 0.42, 0.2); h.add(sb); }); }
    if (s.stache) [1, -1].forEach(x => { const m = ball(r, c, x * r * 0.15, -r * 0.33, this.surf(0.15 * r, -r * 0.33) + r * 0.03, 0.21, 0.085, 0.1); m.rotation.z = -x * 0.3; h.add(m); });
    if (s.veil) { const v = mesh(new THREE.ConeGeometry(r * 1.7, r * 5, 18, 1, true), mat('#ffffff', { transparent: true, opacity: 0.5, side: THREE.DoubleSide }), 0, -r * 1.35, -r * 1.0); v.castShadow = false; const g = swing(0, 0, 0); g.add(v); for (let i = 0; i < 7; i++) h.add(ball(r * 0.17, i % 2 ? '#f6a5c0' : '#ffffff', Math.sin((i - 3) * 0.36) * r * 0.98, r * 0.98 - Math.abs(i - 3) * r * 0.06, Math.cos((i - 3) * 0.36) * r * 0.5)); }
  }
  drawMouth(w, op, cv, skew, t, wob) {
    const r = this.D.r, q = r / 0.16, W = w * q * 1.25, H = Math.min(op * q * 1.15, r * 0.4), y0 = -r * 0.5, N = this.N, S = this.surf, set = (m, up, lo, z) => { const a = m.geometry.attributes.position; for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, [x1, y1] = up(u), [x2, y2] = lo(u); for (let k = 0; k < 7; k++) { const x = x1 + (x2 - x1) * k / 6, y = y1 + (y2 - y1) * k / 6; a.setXYZ(i * 7 + k, x, y, S(x, y) + z); } } a.needsUpdate = true; };
    const arc = u => y0 + (u * u - 0.45) * cv * W * 0.42 + u * skew * W * 0.35 + (wob ? Math.sin(u * 9 + t * 14) * r * 0.018 : 0), e = u => Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)), top = u => arc(u) + H * 0.36 * e(u) * (1 - 0.6 * Math.max(0, cv)), bot = u => arc(u) - H * 0.95 * Math.max(0, 1 - u * u) ** 0.8, lw = r * (this.s.lips ? 0.052 : 0.034), z = r * (this.s.beard ? 0.13 : 0.02);
    set(this.lipM, u => [u * W * 1.05, top(u) + lw * (0.35 + 0.65 * e(u))], u => [u * W * 1.05, bot(u) - lw * (0.35 + 0.65 * e(u))], z); const open = H > r * 0.03; this.inM.visible = this.thM.visible = this.tgM.visible = open;
    if (open) { set(this.inM, u => [u * W * 0.97, top(u)], u => [u * W * 0.97, bot(u)], z + r * 0.006); const th = Math.min(H * 0.34, r * 0.11); set(this.thM, u => [u * W * 0.94, top(u * 0.97)], u => [u * W * 0.94, Math.max(bot(u * 0.97), top(u * 0.97) - th * (0.4 + 0.6 * e(u)))], z + r * 0.012); set(this.tgM, u => [u * W * 0.55, Math.max(bot(u * 0.55), bot(0) + H * 0.36 * e(u))], u => [u * W * 0.55, bot(u * 0.55)], z + r * 0.01); }
  }
  // P pose, f face (numbers already spring-smoothed), sp = {open, wide} from the voice, lag = follow-through angles for hair
  set(P, f, t, sp, lag) {
    const D = this.D, j = (o, x, y, z) => o.rotation.set(x, y, z), r = D.r;
    this.hips.position.y = D.leg + P.hip; j(this.tor, P.lean, P.twist, P.side); j(this.hd, P.head[0], P.head[1], P.head[2]);
    [P.aL, P.aR].forEach((a, i) => { const A = this.arms[i]; A[0].rotation.set(a[0], 0, a[1], 'ZXY'); A[1].rotation.set(a[2], 0, a[3] || 0); const cu = i ? P.hR : P.hL; A[3].forEach((g, n) => { const c = i && n === 0 ? cu * (1 - P.pt) : i ? Math.max(cu, P.pt) : cu; g.rotation.set(0, 0, A[4] * c * 1.9); g.scale.y = 1 - c * 0.25; }); });
    [P.lL, P.lR].forEach((a, i) => { const L = this.legs[i]; L[0].rotation.x = a[0]; L[1].rotation.x = a[1]; L[2].rotation.x = Math.max(-0.7, Math.min(0.5, -(a[0] + a[1]) * 0.8)); });
    const nob = f.nb > 0.5; const ph = this.root.position.x * 0.37 + this.root.position.z * 0.21 + 7, bt = ((t * 0.29 + ph) % 1 + 1) % 1, bl = !nob && bt < 0.045 ? 1 - Math.abs(bt / 0.0225 - 1) : 0, sq = Math.max(0, f.squint * (1 - bl)), er = this.er;
    this.eyes.forEach(([e, , b, pu, u, l, ir], i) => { e.scale.setScalar(f.eye); b.position.set(f.look[0] * er * 0.3, f.look[1] * er * 0.32, -Math.hypot(...f.look) * er * 0.05); b.rotation.set(-f.look[1] * 0.4, f.look[0] * 0.42, 0); pu.scale.setScalar(f.pupil); ir.scale.setScalar(0.72 + 0.28 * f.pupil); u.rotation.set(-1.0 + (1 - sq) * 0.95 + (1 - sq) ** 4 * 0.65 + Math.max(0, f.tilt) * 0.38, 0, (i ? -1 : 1) * f.tilt * 0.42); l.visible = f.low > 0.05; l.rotation.x = 1.05 - f.low * 1.3; });
    if (this.dots) this.dots.forEach((d, i) => { const q = f.one > 0.02 ? (i ? 0 : Math.min(1, f.one)) : sq, open = q > 0.16, x = d.x + f.look[0] * r * 0.075, y = d.y + f.look[1] * r * 0.07; d.e.position.set(x, y, this.surf(x, y)); d.o.visible = open; d.shut.visible = !open; d.o.scale.set(f.eye * (0.8 + 0.2 * f.pupil), f.eye * Math.min(1, q * 1.05), 1); });
    this.brows.forEach((g, i) => { if (this.dots) { const x = this.dots[i].x * 1.02, y = r * (0.4 + (f.one > 0.02 && !i ? 0.12 : 0)) + f.brow * (r / 0.16) * 1.2 + (i ? 1 : -1) * f.skew * r * 0.12; g.position.set(x, y, this.surf(x, y) + r * 0.02); g.rotation.z = (i ? -1 : 1) * f.tilt * 0.7; g.rotation.y = this.dots[i].side * 0.3; return; } const x = g.position.x, y = r * (0.52 + (f.eye - 1) * 0.5) + f.brow * (r / 0.16) * 1.3 + (i ? 1 : -1) * f.skew * r * 0.12; g.position.y = y; g.position.z = this.surf(x, Math.min(y, r * 0.7)) + r * 0.05; g.rotation.z = (i ? -1 : 1) * f.tilt * 0.95; });
    let [w, h] = f.mouth, cv = f.curve; if (this.dots) w *= 0.78; if (sp) { h = Math.max(h * 0.35, 0.006 + sp.open * 0.055); w = (w * 0.45 + 0.024) * (0.72 + 0.4 * sp.wide); cv *= 0.6; } this.drawMouth(w, h, cv, f.skew, t, f.wob > 0.5);
    this.sweat.forEach((d, i) => { const k = (t * 0.8 + i * 0.5) % 1, y = r * (0.72 - k * 1.15), x = (i ? -1 : 1) * r * 0.8; d.visible = f.sweat > 0.5; d.position.set(x, y, this.surf(x * 0.9, y) + r * 0.03); d.scale.set(1 - k * 0.3, 1.5 + k * 0.6, 1); });
    this.sway.forEach(g => g.rotation.set(lag[0], 0, lag[1]));
  }
}
