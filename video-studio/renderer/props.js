// Procedural props. Each returns a Group with userData.top (height for labels).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tex, sign, rng, canvas } from './textures.js';

const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o });
const GOLD = () => M({ color: '#f2c14e', metalness: 0.85, roughness: 0.25, emissive: '#3a2600' });
const box = (w, h, d, m, r = 0.04) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)), m); b.castShadow = true; b.receiveShadow = true; return b; };

function rockGeo(seed, s = 1) {
  const g = new THREE.DodecahedronGeometry(0.5 * s, 1);
  const r = rng(seed); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.8 + r() * 0.35; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

function cashTex() {
  const [c, g] = canvas(256, 128);
  g.fillStyle = '#7fae6b'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#2f5a2a'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#2f5a2a'; g.font = 'bold 58px Cinzel, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$100', 128, 66);
  return c;
}

const builders = {
  glasses() {
    const g = new THREE.Group(); const m = M({ color: '#1b1b1b', metalness: 0.5 });
    for (const x of [-0.28, 0.28]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), m); r.position.x = x; g.add(r); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03), m); g.add(br);
    g.rotation.x = -Math.PI / 2 + 0.2; g.position.y = 0.05; g.userData.top = 0.3; return g;
  },
  bag(o) {
    const g = new THREE.Group(); const m = M({ color: o.color || '#f2b8c6', roughness: 0.4 });
    const b = box(1.0, 0.75, 0.45, m, 0.12); b.position.y = 0.38; g.add(b);
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 24, Math.PI), GOLD()); h.position.y = 0.75; g.add(h);
    const clasp = box(0.24, 0.12, 0.05, GOLD()); clasp.position.set(0, 0.6, 0.24); g.add(clasp);
    g.userData.top = 1.1; return g;
  },
  cash(o) {
    const g = new THREE.Group(); const m = M({ map: tex(cashTex()) }); const n = o.n || 6;
    for (let i = 0; i < n; i++) { const b = box(0.9, 0.08, 0.45, m, 0.01); b.position.y = 0.05 + i * 0.085; b.rotation.y = (i % 3 - 1) * 0.06; g.add(b); }
    const band = box(0.2, n * 0.085 + 0.02, 0.47, M({ color: '#e8d9a0' }), 0.01); band.position.y = n * 0.04 + 0.02; g.add(band);
    g.userData.top = n * 0.09 + 0.2; return g;
  },
  bill() { const g = new THREE.Group(); const b = box(0.9, 0.02, 0.45, M({ map: tex(cashTex()) }), 0.005); g.add(b); g.userData.top = 0.3; return g; },
  wallet() { const g = new THREE.Group(); const b = box(0.7, 0.12, 0.5, M({ color: '#4a2a18' }), 0.05); b.position.y = 0.06; g.add(b); g.userData.top = 0.3; return g; },
  phone(o) {
    const g = new THREE.Group(); const b = box(0.42, 0.06, 0.82, M({ color: '#1a1a1a', metalness: 0.4 }), 0.05); g.add(b);
    let mat;
    if (o.text) {
      const [c, x] = canvas(256, 512);
      x.fillStyle = '#0b0d12'; x.fillRect(0, 0, 256, 512);
      x.fillStyle = '#9aa3b5'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText(o.from || 'Unknown Number', 128, 48);
      x.fillStyle = '#2b2f3a'; x.beginPath(); x.roundRect(16, 90, 224, 40 + 30 * Math.ceil(o.text.length / 16), 18); x.fill();
      x.fillStyle = '#fff'; x.font = '22px sans-serif'; x.textAlign = 'left';
      const words = o.text.split(' '); let line = '', y = 124;
      for (const w of words) { if ((line + w).length > 17) { x.fillText(line, 30, y); y += 30; line = ''; } line += w + ' '; }
      x.fillText(line, 30, y);
      mat = new THREE.MeshBasicMaterial({ map: tex(c), toneMapped: false });
    } else mat = M({ color: '#000', emissive: o.screen || '#2a7fff', emissiveIntensity: 1.2 });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.74), mat);
    sc.rotation.x = -Math.PI / 2; sc.position.y = 0.035; g.add(sc); g.userData.top = 0.3; return g;
  },
  bus(o) {
    const g = new THREE.Group(); const col = M({ color: o.color || '#f2b134', roughness: 0.5 });
    const body = box(10, 3.6, 3, col, 0.3); body.position.y = 2.4; g.add(body);
    const win = M({ color: '#1b2533', metalness: 0.5, roughness: 0.1 });
    for (let i = 0; i < 6; i++) { const w = box(1.2, 1.1, 0.05, win, 0.02); w.position.set(-3.8 + i * 1.5, 3.3, 1.51); g.add(w); }
    const door = box(1.1, 2.6, 0.05, win, 0.02); door.position.set(4.2, 2.1, 1.51); g.add(door);
    const stripe = box(10.02, 0.2, 3.02, M({ color: '#222' }), 0.05); stripe.position.y = 2.2; g.add(stripe);
    for (const x of [-3.2, 3.2]) for (const z of [-1.5, 1.5]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 18), M({ color: '#111' })); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.6, z); g.add(wh); }
    g.userData.top = 4.6; return g;
  },
  rock(o) {
    const g = new THREE.Group(); const s = o.size || 1;
    const r = new THREE.Mesh(rockGeo(o.seed || 7, s), M({ color: o.color || '#6d655c', roughness: 0.95, flatShading: true }));
    r.position.y = 0.38 * s; r.castShadow = true; g.add(r); g.userData.top = 0.9 * s; return g;
  },
  geode(o) {
    const g = new THREE.Group(); const s = o.size || 1;
    const r = new THREE.Mesh(rockGeo(o.seed || 11, s * 1.1), M({ color: '#5d554c', roughness: 0.95, flatShading: true }));
    r.position.y = 0.42 * s; r.castShadow = true; g.add(r);
    const cm = M({ color: o.color || '#ffb14a', emissive: o.color || '#ff7a00', emissiveIntensity: 2.2, roughness: 0.2 });
    const rr = rng(4);
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.09 * s + rr() * 0.08 * s), cm);
      c.scale.y = 1.8; c.position.set((rr() - 0.5) * 0.5 * s, (0.3 + rr() * 0.3) * s, 0.42 * s); c.rotation.set(rr(), rr(), rr()); g.add(c);
    }
    const light = new THREE.PointLight(o.color || '#ff8a2a', 8, 5); light.position.set(0, 0.5 * s, 1.0 * s); g.add(light);
    g.userData.top = 1.0 * s; return g;
  },
  crate(o) {
    const g = new THREE.Group(); const w = M({ color: '#8a5a32', roughness: 0.9 });
    const b = box(2.2, 0.9, 1.3, w, 0.03); b.position.y = 0.45; g.add(b);
    if (o.label) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), M({ map: tex(sign(o.label, '#d8b98a', '#3b2412', 512, 128)) })); s.position.set(0, 0.45, 0.66); g.add(s); }
    if (o.rocks !== false) for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(rockGeo(i + 3, 0.55), M({ color: '#7a7268', flatShading: true })); r.position.set(-0.7 + (i % 3) * 0.7, 0.95 + Math.floor(i / 3) * 0.05, -0.35 + Math.floor(i / 3) * 0.35); g.add(r); }
    g.userData.top = 1.4; return g;
  },
  goldbar() {
    const g = new THREE.Group(); const m = GOLD();
    const bot = box(0.9, 0.16, 0.42, m, 0.03); bot.position.y = 0.08; g.add(bot);
    const top = box(0.78, 0.14, 0.32, m, 0.04); top.position.y = 0.21; g.add(top);
    g.userData.top = 0.4; return g;
  },
  goldpile() {
    const g = new THREE.Group();
    const rows = [[5, 0], [4, 1], [3, 2], [2, 3]];
    for (const [n, lvl] of rows) for (let i = 0; i < n; i++) for (const z of [-0.25, 0.25]) {
      const b = builders.goldbar(); b.position.set((i - (n - 1) / 2) * 0.46, lvl * 0.27, z); b.rotation.y = Math.PI / 2; b.scale.set(1, 1, 1); g.add(b);
    }
    g.userData.top = 1.2; return g;
  },
  coin() { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 24), GOLD()); c.rotation.x = Math.PI / 2; c.position.y = 0.25; g.add(c); g.userData.top = 0.6; return g; },
  car(o) {
    const g = new THREE.Group(); const body = M({ color: o.color || '#e9eef2', metalness: 0.6, roughness: 0.25 });
    const b = box(1.8, 0.4, 0.9, body, 0.18); b.position.y = 0.38; g.add(b);
    const cab = box(0.9, 0.32, 0.78, M({ color: '#1d2b4a', metalness: 0.7, roughness: 0.1 }), 0.12); cab.position.set(-0.1, 0.68, 0); g.add(cab);
    const stripe = box(1.82, 0.06, 0.92, M({ color: '#2a6cff', emissive: '#103080' }), 0.02); stripe.position.y = 0.4; g.add(stripe);
    for (const x of [-0.6, 0.6]) for (const z of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 16), M({ color: '#111' })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.2, z); g.add(w); }
    if (o.flying) { const l = new THREE.PointLight('#5fa8ff', 4, 3); l.position.y = -0.2; g.add(l); }
    g.userData.top = 1.0; return g;
  },
  trophy() {
    const g = new THREE.Group(); const m = GOLD();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.2, 0.6, 20), m); cup.position.y = 0.95; g.add(cup);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 12), m); stem.position.y = 0.45; g.add(stem);
    const base = box(0.6, 0.25, 0.6, M({ color: '#2a1a10' })); base.position.y = 0.12; g.add(base);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), m); h.position.set(s * 0.5, 1.0, 0); h.rotation.y = Math.PI / 2; g.add(h); }
    g.userData.top = 1.5; return g;
  },
  envelope(o) {
    const g = new THREE.Group(); const b = box(0.9, 0.04, 0.6, M({ color: o.color || '#f1e7d0' }), 0.01); g.add(b);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16), M({ color: '#9b1b1b' })); seal.position.y = 0.03; g.add(seal);
    g.userData.top = 0.3; return g;
  },
  watch() {
    const g = new THREE.Group(); const face = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 24), GOLD()); face.position.y = 0.06; g.add(face);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), M({ color: '#fdfaf0', emissive: '#333' })); glass.rotation.x = -Math.PI / 2; glass.position.y = 0.105; g.add(glass);
    const strap = box(0.2, 0.04, 1.0, M({ color: '#2a1a10' })); strap.position.y = 0.02; g.add(strap);
    g.userData.top = 0.4; return g;
  },
  laptop() {
    const g = new THREE.Group(); const m = M({ color: '#b8bcc4', metalness: 0.6, roughness: 0.3 });
    const b = box(1.2, 0.05, 0.8, m, 0.02); g.add(b);
    const lid = new THREE.Group(); lid.position.set(0, 0.03, -0.4); lid.rotation.x = -1.75; g.add(lid);
    const l = box(1.2, 0.04, 0.8, m, 0.02); l.position.z = 0.4; lid.add(l);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), M({ color: '#000', emissive: '#3a9cff', emissiveIntensity: 1 })); s.position.set(0, -0.025, 0.4); s.rotation.x = Math.PI / 2; lid.add(s);
    g.userData.top = 1.0; return g;
  },
  painting(o) {
    const g = new THREE.Group();
    const [c, x] = canvas(256, 320); const r = rng(o.seed || 3);
    x.fillStyle = '#f0e6cc'; x.fillRect(0, 0, 256, 320);
    for (let i = 0; i < 12; i++) { x.fillStyle = `hsl(${r() * 360},60%,${40 + r() * 30}%)`; x.beginPath(); x.ellipse(r() * 256, r() * 320, 20 + r() * 60, 15 + r() * 50, r() * 3, 0, Math.PI * 2); x.fill(); }
    const frame = box(1.5, 1.8, 0.1, GOLD(), 0.03); frame.position.y = 0.9; g.add(frame);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), M({ map: tex(c) })); art.position.set(0, 0.9, 0.06); g.add(art);
    g.userData.top = 2.0; return g;
  },
  sneaker(o) {
    const g = new THREE.Group(); const b = box(0.95, 0.35, 0.42, M({ color: o.color || '#e23b3b' }), 0.12); b.position.y = 0.25; g.add(b);
    const sole = box(1.0, 0.12, 0.45, M({ color: '#fff' }), 0.04); sole.position.y = 0.06; g.add(sole);
    const top = box(0.45, 0.3, 0.4, M({ color: o.color || '#e23b3b' }), 0.1); top.position.set(-0.22, 0.5, 0); g.add(top);
    g.userData.top = 0.9; return g;
  },
  ring() {
    const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 12, 32), GOLD()); r.position.y = 0.25; g.add(r);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), M({ color: '#bfe9ff', metalness: 0.2, roughness: 0.05, emissive: '#4aa3d8', emissiveIntensity: 0.6 })); gem.position.y = 0.48; g.add(gem);
    g.userData.top = 0.7; return g;
  },
  chest() {
    const g = new THREE.Group(); const w = M({ color: '#6b3d1e' });
    const b = box(1.4, 0.8, 0.9, w, 0.05); b.position.y = 0.4; g.add(b);
    const lid = box(1.42, 0.3, 0.92, w, 0.12); lid.position.y = 0.95; g.add(lid);
    for (const x of [-0.5, 0.5]) { const s = box(0.1, 1.15, 0.94, GOLD(), 0.02); s.position.set(x, 0.57, 0); g.add(s); }
    g.userData.top = 1.4; return g;
  },
  card(o) {
    const g = new THREE.Group(); const b = box(0.86, 0.02, 0.54, M({ color: o.color || '#111', metalness: 0.7, roughness: 0.3 }), 0.04); g.add(b);
    const chip = box(0.14, 0.01, 0.1, GOLD(), 0.01); chip.position.set(-0.22, 0.015, 0.05); g.add(chip);
    g.userData.top = 0.3; return g;
  },
  giftbox(o) {
    const g = new THREE.Group(); const b = box(0.9, 0.8, 0.9, M({ color: o.color || '#c23a5a' }), 0.04); b.position.y = 0.4; g.add(b);
    const r1 = box(0.16, 0.82, 0.92, GOLD(), 0.02); r1.position.y = 0.4; g.add(r1);
    const r2 = box(0.92, 0.82, 0.16, GOLD(), 0.02); r2.position.y = 0.4; g.add(r2);
    g.userData.top = 1.1; return g;
  },
  key() { const g = new THREE.Group(); const m = GOLD(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 20), m); r.position.y = 0.2; g.add(r); const s = box(0.06, 0.5, 0.06, m, 0.01); s.position.y = -0.15; g.add(s); g.userData.top = 0.5; return g; },
  table() {
    const g = new THREE.Group(); const top = box(2.4, 0.15, 1.5, M({ color: '#dfe3e8', metalness: 0.3, roughness: 0.4 }), 0.03); top.position.y = 2.4; g.add(top);
    for (const x of [-1.05, 1.05]) for (const z of [-0.6, 0.6]) { const l = box(0.1, 2.4, 0.1, M({ color: '#222' }), 0.02); l.position.set(x, 1.2, z); g.add(l); }
    g.userData.top = 2.5; return g;
  },
  pedestal(o) {
    const g = new THREE.Group(); const b = box(1.4, 2.2, 1.4, M({ color: o.color || '#1d1d22' }), 0.06); b.position.y = 1.1; g.add(b);
    const glass = box(1.3, 1.1, 1.3, new THREE.MeshPhysicalMaterial({ color: '#cfefff', transparent: true, opacity: 0.18, roughness: 0.05 }), 0.03); glass.position.y = 2.75; g.add(glass);
    g.userData.top = 2.3; return g;
  },
  sign(o) {
    const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.PlaneGeometry(o.w || 3, (o.w || 3) / 4), M({ map: tex(sign(o.text || 'SALE', o.bg, o.fg)), emissive: '#222' }));
    s.position.y = (o.w || 3) / 8; g.add(s); g.userData.top = (o.w || 3) / 4 + 0.2; return g;
  },
  locker(o) {
    const g = new THREE.Group();
    const rust = o.rusty !== false;
    const m = M({ color: o.color || (rust ? '#6f5a44' : '#1f5a45'), metalness: 0.5, roughness: rust ? 0.95 : 0.4 });
    const body = box(1.6, 5.2, 1.4, m, 0.03); body.position.y = 2.6; g.add(body);
    const [c, x] = canvas(256, 768);
    x.fillStyle = o.color || (rust ? '#7a6248' : '#22644d'); x.fillRect(0, 0, 256, 768);
    if (rust) { const r = rng(404); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${120 + r() * 60},${50 + r() * 30},20,${0.3 + r() * 0.5})`; x.beginPath(); x.ellipse(r() * 256, r() * 768, 4 + r() * 26, 3 + r() * 18, r() * 3, 0, Math.PI * 2); x.fill(); } }
    x.fillStyle = 'rgba(0,0,0,0.45)'; for (let k = 0; k < 5; k++) x.fillRect(50, 60 + k * 22, 156, 8);
    x.fillStyle = '#e8e2c8'; x.fillRect(78, 200, 100, 56); x.fillStyle = '#222'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.fillText(o.number || '404', 128, 244);
    x.fillStyle = '#bba15a'; x.fillRect(200, 380, 18, 60);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.0), M({ map: tex(c), metalness: 0.4, roughness: 0.8 })); door.position.set(0, 2.6, 0.71); g.add(door);
    g.userData.top = 5.4; return g;
  },
  pizza() {
    const g = new THREE.Group();
    const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 3, 1, false, 0, Math.PI / 3), M({ color: '#e0a64e' }));
    crust.position.y = 0.04; g.add(crust);
    const cheese = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.03, 3, 1, false, 0.04, Math.PI / 3 - 0.08), M({ color: '#f6d04d', roughness: 0.5 }));
    cheese.position.y = 0.095; g.add(cheese);
    for (const [x, z] of [[0.25, 0.35], [0.45, 0.2], [0.2, 0.6]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), M({ color: '#b8322a' })); p.position.set(x, 0.12, z); g.add(p); }
    g.userData.top = 0.4; return g;
  },
  sandwich(o) {
    const g = new THREE.Group(); const s = o.size || 1;
    const layers = [['#d9a45a', 0.14], ['#7cc24a', 0.05], ['#f2c94c', 0.05], ['#d2443a', 0.06], ['#b5523b', 0.08], ['#d9a45a', 0.16]];
    let y = 0;
    for (const [col, h] of layers) { const w = col === '#d9a45a' ? 0.95 : 1.02; const b = box(w * s, h * s, 0.7 * s, M({ color: col, roughness: 0.9 }), 0.03); b.position.y = y + h * s / 2; y += h * s; g.add(b); }
    if (o.gold) { const leaf = box(0.4 * s, 0.02, 0.3 * s, GOLD(), 0.01); leaf.position.y = y + 0.01; g.add(leaf); }
    g.userData.top = y + 0.3; return g;
  },
  stand(o) {
    const g = new THREE.Group(); const col = o.color || '#c0392b';
    const counter = box(4, 2.4, 1.4, M({ color: '#8a5a32' }), 0.04); counter.position.y = 1.2; g.add(counter);
    for (const x of [-1.9, 1.9]) { const p = box(0.15, 6.6, 0.15, M({ color: '#5a3a20' }), 0.02); p.position.set(x, 3.3, -0.5); g.add(p); }
    const [c, x] = canvas(256, 64);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffffff' : col; x.fillRect(i * 32, 0, 32, 64); }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.15, 1.8), M({ map: tex(c) })); awning.position.set(0, 6.6, -0.3); awning.rotation.x = 0.2; g.add(awning);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.8), M({ map: tex(sign(o.text || 'SANDWICHES $2', o.bg || '#fff3d6', o.fg || '#3a1a0a')), emissive: '#222' }));
    sg.position.set(0, 1.5, 0.72); g.add(sg);
    g.userData.top = 3.0; return g;
  },
  safe() {
    const g = new THREE.Group(); const m = M({ color: '#2c2f36', metalness: 0.7, roughness: 0.35 });
    const b = box(1.3, 1.3, 1.1, m, 0.06); b.position.y = 0.65; g.add(b);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 24), M({ color: '#c9ccd2', metalness: 0.9, roughness: 0.2 })); dial.rotation.x = Math.PI / 2; dial.position.set(0.15, 0.7, 0.58); g.add(dial);
    const h = box(0.08, 0.4, 0.08, GOLD(), 0.02); h.position.set(-0.35, 0.7, 0.6); g.add(h);
    g.userData.top = 1.5; return g;
  },
  box(o) { const g = new THREE.Group(); const b = box(1, 0.8, 0.8, M({ color: o.color || '#c49a6c', roughness: 0.95 }), 0.02); b.position.y = 0.4; g.add(b); g.userData.top = 1.0; return g; },
};

export const PROP_TYPES = Object.keys(builders);

export function makeProp(spec) {
  const o = typeof spec === 'string' ? { type: spec } : spec;
  const b = builders[o.type] || builders.box;
  const g = b(o);
  if (o.scale) g.scale.setScalar(o.scale);
  g.userData.top = (g.userData.top || 1) * (o.scale || 1);
  return g;
}
