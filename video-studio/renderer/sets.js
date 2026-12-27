// Reusable sets. Each returns { group, stage, wide, crowd, slots, bg, screen? }
// Camera generally looks toward -z; the stage centre is the origin.
import * as THREE from 'three';
import * as T from './textures.js';

const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
const plane = (w, h, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.receiveShadow = true; return p; };
const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = true; b.receiveShadow = true; return b; };

function floor(g, w, d, texCanvas, rx, ry, extra = {}) {
  const f = plane(w, d, M({ map: T.tex(texCanvas, rx, ry), ...extra }));
  f.rotation.x = -Math.PI / 2; g.add(f); return f;
}
function wall(g, w, h, texCanvas, rx, ry, pos, rotY = 0, extra = {}) {
  const p = plane(w, h, M({ map: T.tex(texCanvas, rx, ry), ...extra }));
  p.position.set(...pos); p.rotation.y = rotY; g.add(p); return p;
}
function sun(g, color, intensity, pos, size = 14) {
  const d = new THREE.DirectionalLight(color, intensity);
  d.position.set(...pos); d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 80 });
  d.shadow.bias = -0.0008; d.shadow.normalBias = 0.03;
  g.add(d); g.add(d.target); return d;
}
function chandelier(g, x, y, z, light = true) {
  const gold = M({ color: '#e7c063', metalness: 0.8, roughness: 0.3, emissive: '#2a1a00' });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 8, 32), gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); g.add(ring);
  const rod = box(0.06, 2, 0.06, gold); rod.position.set(x, y + 1, z); g.add(rod);
  const bulb = M({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 2.5 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bulb); b.position.set(x + Math.cos(a) * 1.1, y + 0.15, z + Math.sin(a) * 1.1); g.add(b); }
  if (light) { const p = new THREE.PointLight('#ffd9a0', 40, 18, 1.6); p.position.set(x, y - 0.3, z); g.add(p); }
}
function bulb(g, x, y, z, intensity = 12) {
  const cord = box(0.03, 3, 0.03, M({ color: '#111' })); cord.position.set(x, y + 1.6, z); g.add(cord);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), M({ color: '#fff', emissive: '#ffcf7a', emissiveIntensity: 3 })); b.position.set(x, y, z); g.add(b);
  const p = new THREE.PointLight('#ffc77a', intensity, 14, 1.6); p.position.set(x, y - 0.2, z); g.add(p);
}

export function buildSet(name, opts = {}) {
  const g = new THREE.Group();
  const school = opts.school || { letter: 'W', color: '#14523f', name: 'WESTBROOK ACADEMY' };
  const def = { group: g, stage: new THREE.Vector3(0, 0, 0), wide: { pos: [0, 7, 15], look: [0, 3, -2] }, crowd: { x: [-6, 6], z: [-7, -3] }, slots: {}, bg: '#000' };

  switch (name) {
    case 'hallway': {
      floor(g, 24, 50, T.marble(), 6, 12, { roughness: 0.35 });
      const panel = T.wood('#2e1b12');
      wall(g, 50, 14, panel, 12, 2, [-9, 7, 0], Math.PI / 2);
      wall(g, 50, 14, panel, 12, 2, [9, 7, 0], -Math.PI / 2);
      wall(g, 18, 14, T.lockers(T.shade(school.color, 0.05)), 7, 2, [0, 7, -16]);
      const ceil = plane(18, 50, M({ map: T.tex(T.coffered(), 4, 10) })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 13; g.add(ceil);
      const win = M({ map: T.tex(T.archWindow(opts.night)), emissive: '#ffffff', emissiveMap: T.tex(T.archWindow(opts.night)), emissiveIntensity: opts.night ? 0.4 : 1.1 });
      for (let z = -14; z <= 14; z += 5) { const w = plane(2.6, 7.8, win); w.position.set(8.95, 6.5, z); w.rotation.y = -Math.PI / 2; g.add(w); }
      for (let z = -12; z <= 12; z += 5) { const w = plane(2.6, 7.8, win); w.position.set(-8.95, 6.5, z); w.rotation.y = Math.PI / 2; g.add(w); }
      const ban = plane(2.6, 5.2, M({ map: T.tex(T.banner(school.letter, school.color)) })); ban.position.set(0, 8.5, -15.9); g.add(ban);
      chandelier(g, 0, 11, -9); chandelier(g, 0, 11, -1); chandelier(g, 0, 11, 7, false);
      g.add(new THREE.HemisphereLight('#fff1dc', '#5a4632', opts.night ? 0.4 : 1.1));
      sun(g, '#fff4e0', opts.night ? 0.3 : 1.6, [12, 16, 6]);
      def.bg = '#1a120d'; def.wide = { pos: [0, 6.5, 16], look: [0, 4, -4] };
      def.crowd = { x: [-6, 6], z: [-10, -3] };
      break;
    }
    case 'auditorium': {
      floor(g, 40, 40, T.plain('#2a1414', 0.05, 8), 6, 6);
      wall(g, 40, 18, T.plain('#140a0a', 0.04, 9), 4, 2, [0, 9, -12]);
      wall(g, 40, 18, T.wood('#3a1414'), 10, 2, [-13, 9, 0], Math.PI / 2);
      wall(g, 40, 18, T.wood('#3a1414'), 10, 2, [13, 9, 0], -Math.PI / 2);
      // screen
      const [sc] = T.canvas(1024, 640);
      const stex = T.tex(sc);
      const screen = plane(18, 11.25, new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }));
      screen.position.set(0, 8.2, -11.8); g.add(screen);
      const frame = box(18.6, 11.8, 0.3, M({ color: '#0a0a0a' })); frame.position.set(0, 8.2, -12); g.add(frame);
      def.screen = { canvas: sc, texture: stex, mesh: screen };
      const seat = M({ color: '#7d1b26', roughness: 0.7 });
      for (const z of [-6, -3, 3.4, 6]) for (let x = -10; x <= 10; x += 1.6) {
        if (z > 0 && Math.abs(x) < 1) continue;
        const s = box(1.3, 1.6, 1.0, seat); s.position.set(x, 0.8, z); g.add(s);
        const back = box(1.3, 1.4, 0.3, seat); back.position.set(x, 2.1, z + 0.45); g.add(back);
      }
      g.add(new THREE.HemisphereLight('#b0b8ff', '#301010', 0.55));
      const spot = new THREE.SpotLight('#ffe7c8', 260, 40, 0.55, 0.6, 1.4); spot.position.set(2, 14, 9); spot.target.position.set(0, 2, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); g.add(spot); g.add(spot.target);
      const fill = new THREE.PointLight('#6aa8ff', 40, 25, 1.5); fill.position.set(0, 7, -9); g.add(fill);
      def.bg = '#070507'; def.wide = { pos: [0, 6, 16], look: [0, 5.5, -4] };
      def.crowd = { x: [-7, 7], z: [-5, -1] };
      break;
    }
    case 'pawnshop': {
      floor(g, 30, 30, T.checker(), 8, 8, { roughness: 0.4 });
      const br = T.brick();
      wall(g, 30, 14, br, 5, 2.5, [0, 7, -8]);
      wall(g, 30, 14, br, 5, 2.5, [-8, 7, 0], Math.PI / 2);
      wall(g, 30, 14, T.cityBackdrop(opts.night), 1, 1, [9.5, 7, 0], -Math.PI / 2, { emissive: '#ffffff', emissiveMap: T.tex(T.cityBackdrop(opts.night)), emissiveIntensity: 0.6 });
      const frameM = M({ color: '#1a1a1a' });
      for (const z of [-6, -2, 2, 6]) { const f = box(0.3, 14, 0.3, frameM); f.position.set(8.5, 7, z); g.add(f); }
      // counter
      const counter = box(9, 2.4, 1.6, M({ color: '#3b2a20' })); counter.position.set(0, 1.2, -3.6); g.add(counter);
      const glass = box(9, 0.1, 1.6, M({ color: '#cfe8ff', roughness: 0.1, metalness: 0.2 })); glass.position.set(0, 2.45, -3.6); g.add(glass);
      // shelves & items
      const shelfM = M({ color: '#2a1c14' });
      for (const y of [4.6, 7.2]) { const s = box(12, 0.2, 1, shelfM); s.position.set(0, y, -7.5); g.add(s); }
      const r = T.rng(77);
      for (let i = 0; i < 8; i++) {
        const tv = box(1.2, 0.9, 0.8, M({ color: '#222' })); tv.position.set(-5 + i * 1.5, 5.15, -7.4); g.add(tv);
        const scr = plane(0.95, 0.65, M({ color: '#000', emissive: ['#2a6a9a', '#3a8a5a', '#8a5a2a'][i % 3], emissiveIntensity: 0.8 })); scr.position.set(-5 + i * 1.5, 5.15, -6.99); g.add(scr);
      }
      for (let i = 0; i < 6; i++) { // guitars
        const gm = M({ color: ['#c8742a', '#4a7fb8', '#d9d0c0', '#a33', '#2a2a2a', '#7a4a2a'][i] });
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.2, 16), gm); body.rotation.x = Math.PI / 2; body.position.set(-7.85, 6.5, -5 + i * 1.3); body.rotation.z = Math.PI / 2; g.add(body);
        const neck = box(0.1, 1.6, 0.12, M({ color: '#3a2412' })); neck.position.set(-7.85, 7.6, -5 + i * 1.3); g.add(neck);
      }
      const sg = plane(4.5, 1.1, M({ map: T.tex(T.sign('WE BUY GOLD')), emissive: '#ffffff', emissiveMap: T.tex(T.sign('WE BUY GOLD')), emissiveIntensity: 0.5 })); sg.position.set(-2.5, 10, -7.9); g.add(sg);
      const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 24), M({ color: '#f5f0e6' })); clock.rotation.x = Math.PI / 2; clock.position.set(3.5, 10, -7.9); g.add(clock);
      bulb(g, -3, 10.5, -2); bulb(g, 3, 10.5, -2); bulb(g, 0, 10.5, 3, 8);
      g.add(new THREE.HemisphereLight('#ffe6c8', '#3a2a20', 0.7));
      sun(g, '#ffd9b0', opts.night ? 0.2 : 1.0, [14, 12, 4]);
      def.bg = '#1a1210'; def.wide = { pos: [0, 6.5, 15], look: [0, 4, -4] };
      def.slots = { counter: [0, -5.2] };
      def.crowd = { x: [-5, 5], z: [-1, 2] };
      break;
    }
    case 'courtyard': {
      floor(g, 60, 60, T.stoneTiles(), 14, 14, { roughness: 0.85 });
      const sw = T.stoneWall();
      wall(g, 60, 16, sw, 10, 3, [0, 8, -14]);
      wall(g, 60, 16, sw, 10, 3, [-16, 8, 0], Math.PI / 2);
      const winM = M({ color: '#141824', roughness: 0.3 });
      for (let x = -12; x <= 12; x += 5) { const w = box(1.6, 3.2, 0.2, winM); w.position.set(x, 9, -13.9); g.add(w); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 16, 1, false, 0, Math.PI), winM); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 2; top.position.set(x, 10.6, -13.9); g.add(top); }
      for (const x of [-6, 6]) { const b = plane(2.2, 4.4, M({ map: T.tex(T.banner(school.letter, school.color)) })); b.position.set(x, 9, -13.8); g.add(b); }
      const crateM = M({ color: '#8a5a32' });
      for (const [x, z] of [[-8, -8], [8, -9], [-10, -4]]) { const c = box(2, 1.2, 1.4, crateM); c.position.set(x, 0.6, z); g.add(c); }
      const stall = box(5, 2.4, 1.6, M({ color: '#d8d6d0' })); stall.position.set(-4, 1.2, -9); g.add(stall);
      g.add(new THREE.HemisphereLight('#dfe8ff', '#6a6458', opts.night ? 0.3 : 1.2));
      sun(g, '#fff6e6', opts.night ? 0.2 : 1.7, [10, 20, 12], 18);
      def.bg = opts.night ? '#0d1220' : '#c9d3df'; def.wide = { pos: [0, 8, 17], look: [0, 3, -4] };
      def.crowd = { x: [-8, 8], z: [-10, -3] };
      break;
    }
    case 'street': {
      floor(g, 60, 60, T.plain('#22252c', 0.06, 30), 8, 8, { roughness: 0.25, metalness: 0.3 });
      const stucco = T.plain('#8f8371', 0.08, 31);
      wall(g, 40, 20, stucco, 4, 2, [0, 10, -6]);
      const door = box(2.4, 4.6, 0.3, M({ color: '#18342e' })); door.position.set(-3.5, 2.3, -5.9); g.add(door);
      const winM = M({ color: '#2a4a3e', emissive: '#203a30', emissiveIntensity: 0.4 }); const win = box(3, 3, 0.2, winM); win.position.set(2.5, 3.5, -5.9); g.add(win);
      const num = plane(0.9, 0.6, M({ map: T.tex(T.sign(opts.doorNumber || '3B', '#0e1a16', '#e8e2c8', 256, 160)) })); num.position.set(2.5, 5.6, -5.85); g.add(num);
      const lamp = box(0.5, 0.7, 0.4, M({ color: '#fff4d0', emissive: '#ffd890', emissiveIntensity: 3 })); lamp.position.set(-0.6, 5.6, -5.75); g.add(lamp);
      const p = new THREE.PointLight('#ffcf80', 60, 16, 1.5); p.position.set(-0.6, 5.4, -4.8); p.castShadow = true; p.shadow.mapSize.set(512, 512); g.add(p);
      g.add(new THREE.HemisphereLight('#7a8ac0', '#202020', 0.9));
      sun(g, '#9fb6ff', 0.9, [-8, 14, 10]);
      def.fill = 26;
      def.bg = '#0a0e1c'; def.wide = { pos: [0, 5, 14], look: [0, 3.5, -3] };
      def.crowd = { x: [-6, 6], z: [-4, -2] };
      def.rain = true;
      break;
    }
    case 'office': {
      floor(g, 30, 30, T.plain('#5a1820', 0.05, 40), 6, 6);
      const pan = T.wood('#3a2416');
      wall(g, 30, 14, pan, 8, 2, [0, 7, -9]);
      wall(g, 30, 14, pan, 8, 2, [-9, 7, 0], Math.PI / 2);
      wall(g, 30, 14, pan, 8, 2, [9, 7, 0], -Math.PI / 2);
      const shelf = box(6, 8, 1, M({ color: '#2a1a10' })); shelf.position.set(-5, 4, -8.4); g.add(shelf);
      const r = T.rng(12);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) { const b = box(0.5, 1.2 + r() * 0.4, 0.8, M({ color: `hsl(${r() * 360},40%,30%)` })); b.position.set(-7.4 + i * 0.6, 1.2 + row * 2, -7.9); g.add(b); }
      const desk = box(6, 2.4, 2.4, M({ color: '#4a2a16' })); desk.position.set(1.5, 1.2, -4.5); g.add(desk);
      const winTex = T.tex(T.cityBackdrop(opts.night !== false));
      const win = plane(4, 6, M({ map: winTex, emissive: '#fff', emissiveMap: winTex, emissiveIntensity: 0.7 })); win.position.set(4.5, 7, -8.95); g.add(win);
      const ban = plane(2.2, 4.4, M({ map: T.tex(T.banner(school.letter, school.color)) })); ban.position.set(0.5, 8, -8.9); g.add(ban);
      const lampL = new THREE.PointLight('#ffd49a', 30, 14, 1.5); lampL.position.set(-1, 4.5, -4); g.add(lampL);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 0.6, 16), M({ color: '#1f5a3a', emissive: '#203010' })); shade.position.set(-0.6, 3.4, -4.5); g.add(shade);
      g.add(new THREE.HemisphereLight('#ffe8cc', '#2a1410', 0.6));
      sun(g, '#ffe2bd', 0.9, [6, 14, 10]);
      def.bg = '#140c08'; def.wide = { pos: [0, 6, 14], look: [0, 3.8, -4] };
      def.slots = { desk: [1.5, -6.6] };
      def.crowd = { x: [-4, 4], z: [-2, 1] };
      break;
    }
    case 'bedroom': {
      floor(g, 20, 20, T.wood('#6a4a30'), 6, 3);
      const pw = T.peelingWall();
      wall(g, 20, 12, pw, 3, 2, [0, 6, -6]);
      wall(g, 20, 12, pw, 3, 2, [-7, 6, 0], Math.PI / 2);
      const mat = box(4, 0.6, 6, M({ color: '#c9c3b0' })); mat.position.set(-4, 0.3, -2.5); g.add(mat);
      const blanket = box(4.1, 0.2, 3.5, M({ color: '#4a5a7a' })); blanket.position.set(-4, 0.65, -1.2); g.add(blanket);
      const winTex = T.tex(T.cityBackdrop(opts.night !== false));
      const win = plane(3, 3.4, M({ map: winTex, emissive: '#fff', emissiveMap: winTex, emissiveIntensity: 0.5 })); win.position.set(2.5, 6, -5.95); g.add(win);
      const boxes = M({ color: '#b08a5a' }); for (const [x, z, h] of [[4.5, -4.5, 1.2], [5.6, -4.2, 0.9], [4.9, -3.2, 0.8]]) { const b = box(1.2, h, 1.2, boxes); b.position.set(x, h / 2, z); g.add(b); }
      bulb(g, 0, 9, -1, 18);
      g.add(new THREE.HemisphereLight('#c8d0ff', '#2a2018', 0.7));
      def.fill = 22;
      sun(g, '#9fb0ff', 0.4, [8, 10, 6]);
      def.bg = '#0e0c0a'; def.wide = { pos: [0, 6, 12], look: [0, 3, -2] };
      def.crowd = { x: [-2, 2], z: [-3, -2] };
      break;
    }
    case 'gala': {
      floor(g, 40, 40, T.marble('#e7c063'), 8, 8, { roughness: 0.25 });
      const red = T.plain('#5a0e18', 0.05, 50);
      wall(g, 40, 16, red, 4, 2, [0, 8, -12]);
      wall(g, 40, 16, red, 4, 2, [-12, 8, 0], Math.PI / 2);
      wall(g, 40, 16, red, 4, 2, [12, 8, 0], -Math.PI / 2);
      const carpet = plane(4, 40, M({ color: '#9a1424' })); carpet.rotation.x = -Math.PI / 2; carpet.position.y = 0.02; g.add(carpet);
      const gold = M({ color: '#e7c063', metalness: 0.8, roughness: 0.3 });
      for (const x of [-8, -4, 4, 8]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 14, 16), gold); c.position.set(x, 7, -11); g.add(c); }
      chandelier(g, -4, 12, -4); chandelier(g, 4, 12, -4); chandelier(g, 0, 12, 4);
      g.add(new THREE.HemisphereLight('#ffe9c8', '#401010', 0.8));
      sun(g, '#fff0d8', 1.0, [8, 18, 10]);
      def.bg = '#200608'; def.wide = { pos: [0, 7, 16], look: [0, 4, -4] };
      def.crowd = { x: [-9, 9], z: [-9, -3] };
      break;
    }
    default: throw new Error('Unknown set ' + name);
  }
  return def;
}

export const SET_NAMES = ['hallway', 'auditorium', 'pawnshop', 'courtyard', 'street', 'office', 'bedroom', 'gala'];

// Draws the auditorium big screen (stock contest board).
export function drawScreen(screen, data, t, school) {
  const c = screen.canvas, g = c.getContext('2d'), W = c.width, H = c.height;
  if (data.footage) { drawFootage(g, W, H, data, t); screen.texture.needsUpdate = true; return; }
  g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(80,90,140,0.25)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = '#e8c25a'; g.font = '44px Cinzel, serif'; g.textAlign = 'center';
  g.fillText(data.title || `${school.name} · INVESTING CHALLENGE`, W / 2, 62, W - 60);
  g.fillStyle = '#ff3b3b'; g.font = 'bold 24px sans-serif'; g.fillText('● LIVE', W - 80, 110);
  const lines = data.lines || [];
  const prog = Math.min(1, 0.35 + t * 0.25);
  lines.forEach((ln, idx) => {
    const pts = 40, y0 = 180 + idx * 30;
    g.strokeStyle = ln.color || (ln.to >= ln.from ? '#2ee86a' : '#ff3b4a'); g.lineWidth = 7; g.shadowColor = g.strokeStyle; g.shadowBlur = 14;
    g.beginPath();
    let lastX = 0, lastY = 0;
    for (let i = 0; i <= pts * prog; i++) {
      const f = i / pts, x = 60 + f * (W - 160);
      const v = ln.from + (ln.to - ln.from) * Math.pow(f, ln.curve || 1.6) + Math.sin(i * 1.7 + idx) * (ln.noise ?? 0.03) * Math.abs(ln.from);
      const span = Math.max(...lines.map(l => Math.max(l.from, l.to))) * 1.1;
      const y = H - 140 - (v / span) * (H - 340);
      i ? g.lineTo(x, y) : g.moveTo(x, y); lastX = x; lastY = y;
    }
    g.stroke(); g.shadowBlur = 0;
    g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(lastX, lastY, 10, 0, Math.PI * 2); g.fill();
    const val = ln.from + (ln.to - ln.from) * Math.pow(prog, ln.curve || 1.6);
    g.font = 'bold 30px sans-serif'; g.textAlign = 'left';
    g.fillText(`${ln.name} $${val.toFixed(2)}`, Math.min(lastX + 16, W - 260), lastY - 14);
  });
  if (data.headline) {
    g.fillStyle = '#c4121f'; g.fillRect(0, H - 190, W, 56);
    g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'left';
    const msg = `BREAKING: ${data.headline}   •   `;
    const off = (t * 160) % (g.measureText(msg).width);
    for (let x = -off; x < W; x += g.measureText(msg).width) g.fillText(msg, x, H - 152);
  }
  g.fillStyle = '#0d0f18'; g.fillRect(0, H - 90, W, 90);
  g.fillStyle = '#cfd6e6'; g.font = 'bold 28px sans-serif';
  const tick = (data.ticker || ['GLDX 1,904.10 ▲', 'ROBO 88.20 ▼', 'SNAX 41.07 ▲', 'TOYZ 12.32 ▲']).join('   ·   ') + '   ·   ';
  const tw = g.measureText(tick).width, off = (t * 120) % tw;
  for (let x = -off; x < W; x += tw) g.fillText(tick, x, H - 35);
  screen.texture.needsUpdate = true;
}

// Grainy security-camera footage with a silhouette.
function drawFootage(g, W, H, data, t) {
  g.fillStyle = '#1c2220'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2b3330'; g.fillRect(0, H * 0.62, W, H * 0.38);
  g.fillStyle = '#39443f'; g.fillRect(W * 0.62, H * 0.2, W * 0.22, H * 0.42);
  g.fillStyle = '#7fe0ff'; g.globalAlpha = 0.25; g.fillRect(W * 0.64, H * 0.24, W * 0.18, H * 0.16); g.globalAlpha = 1;
  const x = W * (0.3 + Math.min(1, t * 0.08) * 0.25);
  g.fillStyle = '#060807';
  g.fillRect(x - 40, H * 0.22, 80, 70);            // head
  g.fillRect(x - 70, H * 0.33, 140, 150);          // torso
  g.fillRect(x - 110, H * 0.34, 40, 140); g.fillRect(x + 70, H * 0.34, 40, 140);
  g.fillRect(x - 70, H * 0.6, 60, 120); g.fillRect(x + 10, H * 0.6, 60, 120);
  if (data.reveal) { g.strokeStyle = '#ff3b3b'; g.lineWidth = 6; g.strokeRect(x - 130, H * 0.18, 260, H * 0.68); }
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 40; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  g.fillStyle = '#e8ffe8'; g.font = 'bold 32px monospace'; g.textAlign = 'left';
  g.fillText(data.camLabel || 'CAM 03  SERVER ROOM', 30, 50);
  g.fillText(data.time || '11:47:' + String(12 + Math.floor(t)).padStart(2, '0') + ' PM', 30, H - 30);
  if (Math.floor(t * 2) % 2 === 0) { g.fillStyle = '#ff2a2a'; g.beginPath(); g.arc(W - 110, 40, 12, 0, Math.PI * 2); g.fill(); g.fillText('REC', W - 90, 52); }
}
