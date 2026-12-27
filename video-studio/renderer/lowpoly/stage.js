// Shared stagecraft for low-poly stories: camera shots that frame themselves, furniture, rooms, outdoors, vehicles, animals, extras.
import { POSE as P, FACE as F, walk, blend, tweak } from './people.js';
import { THREE, box, mesh, mat, group, sign, at, room } from './kit.js';
export { P, F, walk, blend, tweak, THREE, box, mesh, mat, group, sign, at, room };
export const PI = Math.PI, S = Math.sin, C = Math.cos, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const cyl = (r, h, c, x = 0, y = 0, z = 0, r2 = r, n = 22) => mesh(new THREE.CylinderGeometry(r2, r, h, n), c, x, y, z);
export const ball = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 20, 14), c, x, y, z); m.scale.set(sx, sy, sz); return m; };
export const glow = (w, h, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); return m; };

// ---- camera. Head heights: standing adult 1.62, seated adult 1.26, standing kid 1.12
export const H = { stand: 1.62, sit: 1.26, kid: 1.12, kidsit: 1.0 };
// one person from the front of their face. at = [x, z, ry, y] as given to put(); d = distance [from, to]
export function on(c, [x, z, ry = 0, y = 0], { h = 1.62, d = [1.5, 1.25], side = 0.12, up = 0.04, drop = 0.1, fov = 42, k, roll } = {}) {
  const p = q => [x + S(ry) * q + C(ry) * side, y + h + up, z + C(ry) * q - S(ry) * side]; c.push(p(d[0]), p(d[1]), [x, y + h - drop, z], undefined, fov, k, roll);
}
export const close = (c, a, h = 1.62, o = {}) => on(c, a, { h, d: [1.25, 1.02], ...o });
export const tight = (c, a, h = 1.62, o = {}) => on(c, a, { h, d: [0.86, 0.68], drop: 0.05, ...o });
export const waist = (c, a, h = 1.62, o = {}) => on(c, a, { h, d: [2.1, 1.85], drop: 0.28, fov: 46, ...o });
export const full = (c, a, h = 1.62, o = {}) => on(c, a, { h, d: [3.7, 3.35], drop: 0.62, fov: 48, up: 0.1, ...o });
// a stretch of the scene w metres wide, seen from direction ry, heads at height h
export function fit(c, x, z, ry, w, h = 1.62, { fov = 50, up = 0.25, k, drop = 0.11, move = 0.08, side = 0, y = 0 } = {}) {
  const V = w / 0.46, d = V / 2 / Math.tan(fov * PI / 360), ly = y + h - drop * V, p = q => [x + S(ry) * q + C(ry) * side, y + h + up, z + C(ry) * q - S(ry) * side]; c.push(p(d * (1 + move)), p(d), [x, ly, z], undefined, fov, k);
}
// cuts(c, 0, shotA, time, shotB, ...): plays the last shot whose time has come
export const cuts = (c, ...a) => { let f = a[1]; for (let i = 0; i < a.length; i += 2) if (c.lt >= a[i]) f = a[i + 1]; f(); };
export const SIT = tweak(P.sit, { hip: -0.36 }), sit = o => tweak(SIT, o), KSIT = tweak(P.sit, { hip: -0.04 });
export const CALL = tweak(P.ear, { aL: [-2.0, 0.5, -2.25] });
// phone against the ear of the person returned by put()
export const ear = (c, n, who) => { const o = c.o[n], h = who.hh; who.root.updateMatrixWorld(true); o.visible = true; o.scale.setScalar(1.1); o.position.copy(h.localToWorld(new THREE.Vector3(0.21, 0, 0.09))); h.getWorldQuaternion(o.quaternion); o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0.95, 0))); };
export const crowd = (c, ids, spots, pose, face, o) => ids.forEach((id, i) => { if (spots[i]) c.put(id, spots[i], typeof pose === 'function' ? pose(i) : pose, typeof face === 'function' ? face(i) : face, o); });
export const tears = (c, x, y, z, n = 6, pre = 'tear') => { for (let i = 0; i < n; i++) { const v = (c.t * 1.5 + i / n) % 1; c.show(pre + i, x + (i % 2 ? 1 : -1) * (0.1 + v * 0.22), y + 0.4 * v - 1.2 * v * v, z); } };
export const addTears = (k, n = 6) => { for (let i = 0; i < n; i++) k.addProp('tear' + i, ball(0.022, '#8fdcff')); };
export const addShards = (k, n, c, name = 'bit') => { for (let i = 0; i < n; i++) k.addProp(name + i, box(0.12 + (i % 3) * 0.06, 0.09, 0.03, [].concat(c)[i % [].concat(c).length], 0, 0, 0)); };
// debris thrown from a point, v = seconds since the blow
export const burst = (c, n, x, y, z, v, name = 'bit', pow = 1) => { if (v < 0) return; for (let i = 0; i < n; i++) { const a = i * 2.4, q = (0.6 + (i % 4) * 0.35) * pow; c.show(name + i, x + C(a) * q * v, Math.max(0.03, y + (1.4 + (i % 3) * 0.7) * pow * v - 4.9 * v * v), z + S(a) * q * v, v * 6 + i, i, v * 5); } };

// ---- faces used a lot
export const FF = { fakeSmile: { ...F.smile, sweat: 1, eye: 1.16, pupil: 0.62, brow: 0.03 }, cry: { ...F.sad, mouth: [0.055, 0.045], squint: 0.2 }, asleep: { squint: 0, low: 1, mouth: [0.036, 0], curve: 0.4, nb: 1 }, unsure: { ...F.calm, brow: 0.035, skew: 0.5, eye: 1.08 }, talk: { ...F.calm, brow: 0.02 }, side: { ...F.stare, look: [0.9, 0] } };

// ---- people in the background
const SK = ['#f3cfae', '#8a5636', '#e2ad80', '#5f3a26', '#f7d9bf', '#c08858'], HR = ['#6b3f1d', '#120d0b', '#e3bd63', '#1d1612', '#d1542a', '#8a4b22', '#4a4a52'], ST = ['short', 'curly', 'bob', 'spiky', 'bun', 'long', 'pony'], TP = ['#4c9ed9', '#e2574c', '#3fa07a', '#e0a030', '#7d4fc4', '#d9658f', '#3b6f8f', '#8a9a3a'];
export const extras = (pre, n, o = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => { const j = i + (o.seed || 0), fem = 'bob bun long pony'.includes(ST[j % 7]); return [pre + i, { skin: SK[(j * 5) % 6], hair: HR[(j * 3) % 7], style: ST[j % 7], top: [].concat(o.top || TP)[j % [].concat(o.top || TP).length], long: j % 2, pants: ['#3b3f55', '#4a4d5c', '#6a5a48'][j % 3], ...(fem ? { lips: '#c23b4e' } : {}), ...(j % 4 === 3 ? { glasses: 1 } : {}), ...(o.all || {}) }]; }));

// ---- furniture (origin on the floor, front towards +z)
const legs = (w, d, h, c, t = 0.05) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(t, h, t, c, x * (w / 2 - t), h / 2, z * (d / 2 - t)));
export const chair = (c = '#8a5a34', leg = '#6e4527') => group(box(0.46, 0.05, 0.44, c, 0, 0.46, 0), box(0.46, 0.5, 0.05, c, 0, 0.8, -0.22), ...legs(0.44, 0.42, 0.46, leg, 0.04));
export const table = (w, d, c = '#d9a866', leg = '#8a5a34', h = 0.75) => group(box(w, 0.06, d, c, 0, h, 0), ...legs(w, d, h, leg, 0.06));
export const desk = (w = 1.5, c = '#b98a5a', d = 0.7) => group(box(w, 0.06, d, c, 0, 0.75, 0), box(w - 0.1, 0.6, 0.04, c, 0, 0.42, d / 2 - 0.08), box(0.05, 0.74, d - 0.1, c, -w / 2 + 0.06, 0.37, 0), box(0.05, 0.74, d - 0.1, c, w / 2 - 0.06, 0.37, 0));
export const counter = (w, c = '#d9d2c4', top = '#8a5a34', h = 1.0, d = 0.6) => group(box(w, h - 0.05, d - 0.06, c, 0, h / 2, 0), box(w + 0.06, 0.06, d, top, 0, h, 0));
export const couch = (c = '#c9503f', dk = '#b34435', w = 1.9) => group(box(w, 0.4, 0.8, c, 0, 0.28, 0), box(w, 0.6, 0.22, dk, 0, 0.65, -0.35), box(0.2, 0.55, 0.8, dk, -w / 2, 0.4, 0), box(0.2, 0.55, 0.8, dk, w / 2, 0.4, 0));
export const bed = (c = '#4a7fb8', w = 1.4) => group(box(w + 0.1, 0.28, 2.1, '#8a5a34', 0, 0.2, 0), box(w, 0.2, 2.0, '#ffffff', 0, 0.42, 0), box(w + 0.1, 0.9, 0.08, '#8a5a34', 0, 0.5, -1.06), box(w * 0.6, 0.12, 0.34, '#ffffff', 0, 0.57, -0.78));
export const cover = (c = '#4a7fb8', w = 1.4) => group(box(w + 0.06, 0.2, 1.35, c, 0, 0.6, 0.32), box(w + 0.07, 0.21, 0.18, '#ffffff', 0, 0.61, -0.4));
export const shelf = (w = 1.6, h = 1.9, seed = 0, c = '#e9e4da', cols = ['#e2574c', '#ffd34d', '#4c9ed9', '#3fa07a', '#f6a5c0', '#ffffff']) => { const g = group(box(w, h, 0.05, c, 0, h / 2, -0.17), box(0.05, h, 0.38, c, -w / 2, h / 2, 0), box(0.05, h, 0.38, c, w / 2, h / 2, 0)); const n = Math.round(h / 0.45); for (let r = 0; r < n; r++) { const y = 0.1 + r * h / n; g.add(box(w, 0.04, 0.36, c, 0, y, 0)); for (let i = 0; i < Math.floor(w / 0.17); i++) { const q = (i * 7 + r * 5 + seed) % 11; if (q === 3) continue; const x = -w / 2 + 0.12 + i * 0.17, hh = 0.16 + (q % 4) * 0.035; g.add(q % 2 ? cyl(0.055, hh, cols[(q + r) % cols.length], x, y + 0.02 + hh / 2, 0.02) : box(0.12, hh, 0.12, cols[(q + r) % cols.length], x, y + 0.02 + hh / 2, 0.02)); } } return g; };
export const door = (c = '#8a5a34', w = 0.95, h = 2.1) => group(box(w + 0.16, h + 0.08, 0.05, '#f4efe4', 0, h / 2 + 0.04, 0), box(w, h, 0.07, c, 0, h / 2, 0.01), ball(0.04, '#ffd34d', w * 0.38, h * 0.47, 0.07));
export const pane = (w = 1.3, h = 1.0, sky = '#a9def5', curtain) => { const g = group(box(w + 0.14, h + 0.14, 0.06, '#ffffff', 0, 0, 0), glow(w, h, sky, 0, 0, 0.035), box(0.05, h, 0.05, '#ffffff', 0, 0, 0.04), box(w, 0.05, 0.05, '#ffffff', 0, 0, 0.04)); if (curtain) g.add(box(0.22, h + 0.3, 0.1, curtain, -w / 2 - 0.1, 0, 0.08), box(0.22, h + 0.3, 0.1, curtain, w / 2 + 0.1, 0, 0.08)); return g; };
export const plant = (h = 1.1, pot = '#c9774a') => group(cyl(0.17, 0.32, pot, 0, 0.16, 0, 0.21), ...Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, m = ball(0.2, i % 2 ? '#4f9a5a' : '#3f8a4f', C(a) * 0.16, 0.45 + (h - 0.45) * (i / 11), S(a) * 0.16, 0.45, 1, 0.22); m.rotation.set(S(a) * 0.6, a, -C(a) * 0.6); return m; }));
export const picture = (w, h, a, b, frame = '#8a5a34') => group(box(w + 0.1, h + 0.1, 0.04, frame, 0, 0, 0), glow(w, h, a, 0, 0, 0.024), glow(w, h * 0.35, b, 0, -h * 0.32, 0.026), at(new THREE.Mesh(new THREE.CircleGeometry(h * 0.16, 20), new THREE.MeshBasicMaterial({ color: '#ffd34d' })), w * 0.2, h * 0.18, 0.027));
export const fridge = (c = '#dfe6ea') => group(box(0.8, 1.9, 0.7, c, 0, 0.95, 0), box(0.78, 0.03, 0.02, '#8d99a6', 0, 1.25, 0.355), box(0.04, 0.4, 0.05, '#8d99a6', -0.3, 1.5, 0.37), box(0.04, 0.5, 0.05, '#8d99a6', -0.3, 0.9, 0.37));
export const lamp = (c = '#ffe9b8') => group(cyl(0.16, 0.03, '#3b3f55', 0, 0.02, 0), cyl(0.02, 1.4, '#3b3f55', 0, 0.7, 0), mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.3, 20), c, 0, 1.5, 0, { emissive: c, emissiveIntensity: 0.6 }));
export const phone = (c = '#7fd3ff') => group(box(0.1, 0.21, 0.022, '#23242e', 0, 0, 0), glow(0.086, 0.18, c, 0, 0, 0.0125), at(glow(0.086, 0.18, '#e2574c'), 0, 0, -0.0125, PI));
export const mic = () => group(cyl(0.02, 0.2, '#23222b', 0, 0, 0), ball(0.045, '#8d99a6', 0, 0.12, 0));
export const cup = (c = '#ffffff', txt, h = 0.16) => { const g = group(cyl(0.05, h, c, 0, h / 2, 0, 0.065), cyl(0.067, 0.02, '#6e4527', 0, h, 0, 0.067)); if (txt) g.add(at(sign(txt, 0.1, 0.06, '#ffffff', '#23222b'), 0, h * 0.5, 0.064)); return g; };
export const clock = (r = 0.3) => { const g = group(at(cyl(r, 0.05, '#3a2a2a'), 0, 0, 0, 0, PI / 2), at(cyl(r * 0.88, 0.06, '#fffbe8'), 0, 0, 0, 0, PI / 2)), hand = (w, l, col) => { const q = group(box(w, l, 0.012, col, 0, l / 2, 0)); q.position.z = 0.045; g.add(q); return q; }; for (let i = 0; i < 12; i++) { const a = i / 6 * PI, b = box(r * 0.06, r * 0.13, 0.01, '#23222b', S(a) * r * 0.74, C(a) * r * 0.74, 0.034); b.rotation.z = -a; g.add(b); } g.userData = { h: hand(r * 0.09, r * 0.45, '#23222b'), m: hand(r * 0.06, r * 0.68, '#c9253a') }; g.userData.m.position.z = 0.055; return g; };
export const setClock = (g, h) => { g.userData.h.rotation.z = -h / 6 * PI; g.userData.m.rotation.z = -(h % 1) * 2 * PI; };

// ---- outdoors
export function outside({ sky = ['#7cc4f0', '#dff3fb'], ground = '#7fb86a', road = '#5a5d68', walk: pave = '#c9c4ba', roadZ = 0, roadW = 4 } = {}) {
  const g = group(), v = document.createElement('canvas'); v.width = 8; v.height = 128; const q = v.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0.2, sky[0]); gr.addColorStop(0.52, sky[1]); q.fillStyle = gr; q.fillRect(0, 0, 8, 128); const t = new THREE.CanvasTexture(v); t.colorSpace = THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(new THREE.SphereGeometry(38, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  const flat = (w, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })); m.rotation.x = -PI / 2; m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; };
  flat(76, 76, ground, 0, 0, 0); if (road) { flat(76, roadW, road, 0, 0.012, roadZ); for (let i = -9; i < 10; i++) flat(0.9, 0.1, '#f4efe4', i * 2.2, 0.016, roadZ); flat(76, 1.7, pave, 0, 0.02, roadZ - roadW / 2 - 0.85); flat(76, 1.7, pave, 0, 0.02, roadZ + roadW / 2 + 0.85); } return g;
}
export const building = (w, h, c, o = {}) => { const g = group(box(w, h, 2, c, 0, h / 2, -1)); for (let y = o.shop ? 2.9 : 1.1; y < h - 0.6; y += 1.25) for (let x = -w / 2 + 0.7; x < w / 2 - 0.3; x += 1.05) g.add(box(0.62, 0.8, 0.04, '#ffffff', x, y, 0.01), glow(0.52, 0.7, (x * 7 + y * 3 | 0) % 3 ? '#bfe6f7' : '#ffe9a8', x, y, 0.04)); if (o.shop) g.add(glow(w - 1.6, 1.4, '#cfeefa', 0.4, 1.15, 0.03), box(w - 1.5, 0.08, 0.1, '#ffffff', 0.4, 0.42, 0.02), at(door(o.door || '#8a3a3a', 0.8, 1.95), -w / 2 + 0.6, 0, 0.02), at(sign(o.shop, w - 0.3, 0.5, o.sign || '#23303f', o.ink || '#ffe9b8'), 0, 2.25, 0.05), box(w, 0.06, 0.6, o.awn || '#e2574c', 0, 1.97, 0.3)); return g; };
export const tree = (s = 1, c = '#4f9a5a', snow) => { const g = group(cyl(0.09, 0.9, '#7a5233', 0, 0.45, 0)); if (snow) for (let i = 0; i < 3; i++) g.add(mesh(new THREE.ConeGeometry(0.75 - i * 0.18, 0.9, 12), i % 2 ? '#3f7a5a' : '#4a8a66', 0, 1.0 + i * 0.5, 0), mesh(new THREE.ConeGeometry(0.42 - i * 0.1, 0.42, 12), '#ffffff', 0, 1.27 + i * 0.5, 0)); else g.add(ball(0.62, c, 0, 1.4, 0), ball(0.45, c, 0.4, 1.15, 0.1), ball(0.42, c, -0.4, 1.2, 0.05)); g.scale.setScalar(s); return g; };
export const house = (c = '#f0d9a8', roof = '#b0503f', dr = '#4a7fb8') => { const r = mesh(new THREE.CylinderGeometry(0.02, 2.55, 1.3, 4), roof, 0, 3.25, -1.5); r.rotation.y = PI / 4; return group(box(3.4, 2.6, 3, c, 0, 1.3, -1.5), r, at(door(dr, 0.8, 1.95), 0, 0, 0.02), at(pane(0.7, 0.7), -1.1, 1.4, 0.02), at(pane(0.7, 0.7), 1.1, 1.4, 0.02)); };
export const flakes = (k, n = 40, c = '#ffffff', r = 0.03) => { for (let i = 0; i < n; i++) k.addProp('flake' + i, ball(r, c)); };
export const snowfall = (c, x, z, n = 40, w = 3, h = 3.2) => { for (let i = 0; i < n; i++) { const f = ((c.t * (0.28 + (i % 5) * 0.05) + i * 0.618) % 1); c.show('flake' + i, x + ((i * 0.37) % 1 - 0.5) * w * 2 + S(c.t + i) * 0.1, h * (1 - f), z + ((i * 0.71) % 1 - 0.5) * w * 1.6); } };

// ---- vehicles, side-on along x, nose towards +x
export const car = (c = '#e2574c', o = {}) => { const g = group(box(3.4, 0.55, 1.5, c, 0, 0.6, 0), box(1.9, 0.6, 1.36, c, -0.15, 1.12, 0)); for (const z of [0.69, -0.69]) { const s = z > 0 ? 0 : PI; g.add(at(glow(0.78, 0.4, '#bfe6f7'), -0.6, 1.14, z, s), at(glow(0.78, 0.4, '#bfe6f7'), 0.3, 1.14, z, s), box(0.14, 0.03, 0.03, '#23222b', -0.5, 0.75, z * 1.1), box(0.14, 0.03, 0.03, '#23222b', 0.4, 0.75, z * 1.1)); } for (const x of [-1.05, 1.05]) for (const z of [0.7, -0.7]) { const w = cyl(0.33, 0.2, '#23222b', x, 0.33, z), h = cyl(0.16, 0.22, '#c9ced6', x, 0.33, z); w.rotation.x = h.rotation.x = PI / 2; g.add(w, h); } g.add(box(0.06, 0.14, 0.3, '#fff2b0', 1.7, 0.66, 0.5), box(0.06, 0.14, 0.3, '#fff2b0', 1.7, 0.66, -0.5), box(0.06, 0.14, 0.3, '#d43a4a', -1.7, 0.66, 0.5), box(0.06, 0.14, 0.3, '#d43a4a', -1.7, 0.66, -0.5)); if (o.taxi) { g.add(box(0.5, 0.2, 0.22, '#fff2b0', -0.1, 1.52, 0)); for (const z of [0.12, -0.12]) g.add(at(sign('TAXI', 0.46, 0.17, '#fff2b0', '#23222b', { glow: 0.6 }), -0.1, 1.52, z, z > 0 ? 0 : PI)); for (const z of [0.762, -0.762]) for (let i = 0; i < 12; i++) g.add(at(glow(0.13, 0.09, i % 2 ? '#23222b' : '#ffffff'), -0.72 + i * 0.13, 0.62, z, z > 0 ? 0 : PI)); } return g; };

// ---- animals. Face +z, feet on the floor, about s metres tall. head is in userData.head for turning
export function animal({ c = '#8a8a92', belly = '#f4efe4', ears = 'point', s = 0.45, snout = 0.05, tail = 'up', sitting = 1, mask, spots, collar, eye = '#5fae4a', nose = '#e78a92', dead = 0 } = {}) {
  const g = group(), b = group(); g.add(b); const hd = group(); let hy;
  if (sitting) { hy = 0.78; b.add(ball(0.25, c, 0, 0.3, -0.04, 0.95, 1.15, 0.95), ball(0.18, belly, 0, 0.33, 0.1, 0.8, 1.15, 0.7), ball(0.13, c, 0.17, 0.13, 0.05, 0.8, 0.9, 1.5), ball(0.13, c, -0.17, 0.13, 0.05, 0.8, 0.9, 1.5)); for (const x of [0.08, -0.08]) b.add(cyl(0.045, 0.34, c, x, 0.17, 0.2), ball(0.06, belly, x, 0.04, 0.24, 1, 0.7, 1.3)); }
  else { hy = 0.74; b.add(ball(0.22, c, 0, 0.42, -0.1, 0.9, 0.9, 1.6), ball(0.17, belly, 0, 0.36, -0.08, 0.8, 0.8, 1.5)); for (const [x, z] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.32], [-0.12, -0.32]]) b.add(cyl(0.045, 0.36, c, x, 0.18, z), ball(0.06, belly, x, 0.04, z + 0.03, 1, 0.7, 1.3)); }
  hd.position.set(0, hy, sitting ? 0.04 : 0.24); g.add(hd); hd.add(ball(0.23, c, 0, 0, 0, 1.06, 0.92, 0.95), ball(0.11, belly, 0, -0.07, 0.15 + snout, 1.15, 0.75, 0.8 + snout * 5), ball(0.032, nose, 0, -0.025, 0.235 + snout * 1.9, 1.2, 0.8, 0.8));
  for (const x of [1, -1]) { const e = ears === 'point' ? mesh(new THREE.ConeGeometry(0.085, 0.17, 4), c, x * 0.13, 0.22, 0) : ears === 'round' ? ball(0.075, c, x * 0.15, 0.17, 0, 1, 1, 0.5) : ball(0.1, spots || c, x * 0.22, 0.02, 0, 0.45, 1.35, 0.8); if (ears === 'point') { e.rotation.z = -x * 0.2; const i = mesh(new THREE.ConeGeometry(0.045, 0.1, 4), '#f2b0b0', x * 0.127, 0.21, 0.032); i.rotation.z = -x * 0.2; hd.add(i); } hd.add(e);
    if (mask) hd.add(ball(0.085, mask, x * 0.095, 0.03, 0.155, 1.15, 0.8, 0.6)); hd.add(ball(0.052, '#ffffff', x * 0.09, 0.045, 0.19), ball(0.037, eye, x * 0.09, 0.043, 0.213), ball(0.022, '#14101a', x * 0.09, 0.043, 0.237)); if (dead) { const l = ball(0.057, c, x * 0.09, 0.075, 0.19, 1.05, 0.75, 1.05); hd.add(l); } }
  if (ears === 'point' && !mask) for (const x of [1, -1]) for (const y of [0, 1]) { const w = box(0.17, 0.006, 0.006, '#ffffff', x * 0.19, -0.07 + y * 0.03, 0.17); w.rotation.z = x * (y ? 0.15 : -0.12); hd.add(w); }
  const tl = group(); for (let i = 0; i < 7; i++) { const u = i / 6, q = tail === 'curl' ? [S(u * 4) * 0.12, u * 0.24, -0.1 - C(u * 4) * 0.08] : tail === 'stub' ? [0, u * 0.08, -u * 0.05] : [S(u * 2) * 0.12, u * 0.4, -0.05 - u * 0.12]; tl.add(ball(tail === 'ring' ? 0.07 : 0.045, tail === 'ring' ? (i % 2 ? '#23222b' : c) : c, ...q)); } tl.position.set(0, sitting ? 0.14 : 0.46, sitting ? -0.24 : -0.42); g.add(tl);
  if (spots) b.add(ball(0.13, spots, 0.13, 0.4, -0.1, 0.8, 1, 1)); if (collar) { const r = mesh(new THREE.TorusGeometry(0.15, 0.024, 8, 20), collar, 0, hy - 0.17, sitting ? 0.03 : 0.18); r.rotation.x = PI / 2; g.add(r, ball(0.035, '#ffd34d', 0, hy - 0.2, sitting ? 0.19 : 0.34)); }
  const o = group(); g.scale.setScalar(s); o.add(g); o.userData = { head: hd, tail: tl }; return o;
}
