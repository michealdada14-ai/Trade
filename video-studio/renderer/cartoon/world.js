// Scenery. World: x right, y up, z away from camera; characters stand at z=0. 1 unit ≈ half a person.
import { INK, R, C, E, P, D, L, Q, T, shade, rng } from './ink.js';
import { PROPS } from './props.js';

export const SKY = { day: ['#4aa3e0', '#cfeefa'], sunset: ['#e8794a', '#ffe0a3'], night: ['#10163a', '#3a4a80'], dawn: ['#8a86c8', '#ffd9c0'], storm: ['#39424f', '#8a96a3'], space: ['#05060f', '#0c1024'] };
export const TINT = { sunset: 'rgba(255,150,60,.17)', night: 'rgba(24,32,110,.42)', dawn: 'rgba(255,170,170,.12)', storm: 'rgba(40,52,80,.34)' };
export const SETS = ['street', 'city', 'oldwest', 'village', 'field', 'battlefield', 'forest', 'desert', 'beach', 'sea', 'shipdeck', 'harbour', 'snow', 'moon', 'space', 'sky', 'garden', 'farm', 'graveyard', 'road',
  'room', 'office', 'bank', 'palace', 'dining', 'bedroom', 'kitchen', 'prison', 'courtroom', 'police', 'museum', 'lab', 'classroom', 'stage', 'tavern', 'shop', 'hospital', 'cabin', 'train', 'warehouse', 'newsroom', 'cave', 'studio', 'underwater'];
const prop = (name, p = {}) => (g, t) => PROPS[name].d(g, p, t);

// ---- interiors: wall colour, lower panel, floor, plus wall/floor items
const ROOMS = {
  room: { wall: '#d9b98a', panel: '#9a6234', floor: '#a0672f', win: 1, items: [['shelf', -2.4], ['painting', 1.9, 2.6, { kind: 'landscape' }]] },
  office: { wall: '#5f8276', panel: '#7d4c28', floor: '#8a5530', win: 1, items: [['shelf', -2.5], ['clock', 2.3, 3.4, {}], ['painting', 2.3, 1.9]] },
  bank: { wall: '#e6d6ad', panel: '#7d4c28', floor: '#c9c3b4', tile: 1, pillars: '#f3ecd8', items: [['safe', 2.0], ['board', 0, 3.9, { text: 'BANK', color: '#23422f', ink: '#f4c430' }]] },
  palace: { wall: '#a3243b', panel: '#f3e3b5', floor: '#e6dcc3', tile: 1, pillars: '#f7f0da', pattern: '#c9485c', chandelier: 1, carpet: '#b8283f', items: [] },
  dining: { wall: '#b3202c', panel: '#6e3420', floor: '#7a3b22', pattern: '#e0902c', win: 2, chandelier: 1, items: [] },
  bedroom: { wall: '#7f9cc0', panel: '#e8e0cc', floor: '#a0672f', win: 1, items: [['bed', 1.6, 0, {}], ['lampS', -2.2]] },
  kitchen: { wall: '#f3d9a2', panel: '#5aa08c', floor: '#d9c9ae', tile: 1, win: 1, items: [['shelfK', -1.9, 2.4], ['stove', 1.9]] },
  prison: { wall: '#7d828c', panel: null, floor: '#666a73', brick: 1, barsWin: 1, items: [['bench', 1.7]] },
  courtroom: { wall: '#b98d5c', panel: '#6e3a20', floor: '#8a5530', pillars: '#d9b98a', items: [['judge', 0]] },
  police: { wall: '#8fa3b8', panel: '#4a5a75', floor: '#8b8f99', tile: 1, items: [['poster', -2.0, 1.6, {}], ['board', 0.8, 3.7, { text: 'POLICE', color: '#1f2f5c' }], ['clock', 2.4, 2.2]] },
  museum: { wall: '#ece4d0', panel: '#cbbf9f', floor: '#b98d5c', items: [['painting', -2.2, 1.6, {}], ['painting', 0, 1.6, { kind: 'landscape', color: '#a9c7d9' }], ['painting', 2.2, 1.6, { color: '#c98a6a' }]] },
  lab: { wall: '#b9d6d6', panel: '#7fa9ab', floor: '#dfe5e5', tile: 1, items: [['shelfK', -2, 2.5], ['shelfK', 2, 2.5], ['bench', 0]] },
  classroom: { wall: '#e9d9a8', panel: '#8fae7a', floor: '#b98d5c', items: [['chalk', 0]] },
  stage: { wall: '#5a1020', panel: null, floor: '#a0672f', curtains: 1, items: [] },
  tavern: { wall: '#a87a4a', panel: '#5a3820', floor: '#6e4527', beams: 1, win: 1, items: [['barrel', -2.4], ['barrel', 2.3], ['shelfK', 1.8, 2.5]] },
  shop: { wall: '#d6c08a', panel: '#7d4c28', floor: '#a0672f', items: [['shelf', -2.3], ['shelf', 2.3], ['counter', 0]] },
  hospital: { wall: '#d5ebe6', panel: '#9ccac0', floor: '#e6eeec', tile: 1, win: 1, items: [['bed', 1.5, 0, { color: '#bfe0ee' }]] },
  cabin: { wall: '#c98f55', panel: '#8a5530', floor: '#7a4a24', porthole: 1, beams: 1, items: [] },
  train: { wall: '#3f5f56', panel: '#7d4c28', floor: '#6b2f35', winRow: 1, items: [] },
  warehouse: { wall: '#8a7a6a', panel: null, floor: '#8b8f99', brick: 1, items: [['crate', -2.2], ['crate', -1.2], ['barrel', 2.2]] },
  newsroom: { wall: '#c7cfd6', panel: '#5a6a7a', floor: '#77808a', items: [['clock', -1.7, 2.7], ['clock', 0, 2.7, { speed: 4 }], ['clock', 1.7, 2.7, { speed: 5 }], ['board', 0, 3.9, { text: 'BREAKING NEWS' }]] },
  studio: { wall: '#f2b84b', panel: null, floor: '#e09c2c', items: [] },
};
const EXTRA = {
  lampS: (g) => { R(g, -0.4, -0.8, 0.8, 0.8, '#7d4c28', 0.03); R(g, -0.05, -1.25, 0.1, 0.45, '#f4c430', 0); P(g, [[-0.3, -1.2], [-0.18, -1.7], [0.18, -1.7], [0.3, -1.2]], '#ffe99a'); },
  shelfK: (g) => { R(g, -0.9, -0.08, 1.8, 0.1, '#7d4c28', 0); const c = ['#b8424f', '#3f8f5a', '#e0902c', '#f3ecd8', '#4c79a8']; for (let i = 0; i < 6; i++) { const h = 0.28 + (i * 7 % 3) * 0.1; R(g, -0.8 + i * 0.28, -0.08 - h, 0.2, h, c[i % 5], 0.05, 0.034); } },
  stove: (g, t) => { R(g, -0.7, -1.2, 1.4, 1.2, '#3b3a44', 0.04); R(g, -0.45, -0.75, 0.9, 0.5, '#ff8a2a', 0.04); R(g, 0.25, -4.5, 0.24, 3.3, '#3b3a44', 0); R(g, -0.4, -1.5, 0.5, 0.3, '#c0693a', 0.05); },
  bench: (g) => { R(g, -1, -0.65, 2, 0.16, '#9a6234', 0.02); [-0.8, 0.7].forEach(x => R(g, x, -0.5, 0.12, 0.5, '#7d4c28', 0)); },
  judge: (g) => { R(g, -2, -2.1, 4, 2.1, '#7a4224', 0.02); [-1.3, 0, 1.3].forEach(x => R(g, x - 0.5, -1.7, 1, 1.4, null, 0.02, 0.034)); R(g, -2.15, -2.3, 4.3, 0.22, '#9a5a30', 0.03); C(g, 0, -3.6, 0.6, '#f4c430'); T(g, '⚖', 0, -3.58, 0.8, INK); },
  counter: (g) => { R(g, -1.3, -1.05, 2.6, 1.05, '#8a5530', 0.02); R(g, -1.4, -1.18, 2.8, 0.16, '#c08a52', 0.03); },
  chalk: (g) => { R(g, -2, -3.9, 4, 2.2, '#8a5530', 0.04); R(g, -1.86, -3.76, 3.72, 1.92, '#2f5d4a', 0.02, 0.034); T(g, 'A B C   1+1=2', 0, -2.9, 0.42, '#e6f2ea', { maxW: 3.2 }); },
};

function interior(name, S) {
  const r = ROOMS[name] || ROOMS.room, items = [], W = 3.6, Z = 5, H = 6.2;
  const backWall = (g, pj) => {
    const q = (pts, fill, lw = 1) => pj.poly(pts, fill, lw);
    const wd = shade(r.wall, -0.2);
    q([[-W, 0, Z], [W, 0, Z], [W, H, Z], [-W, H, Z]], r.wall); q([[-W, 0, -6], [-W, 0, Z], [-W, H, Z], [-W, H, -6]], wd); q([[W, 0, -6], [W, 0, Z], [W, H, Z], [W, H, -6]], shade(r.wall, -0.12));
    q([[-W, H, -6], [W, H, -6], [W, H, Z], [-W, H, Z]], shade(r.wall, -0.45));
    if (r.brick) { for (let i = 1; i < 12; i++) { const y = i * 0.52; pj.line([[-W, y, Z], [W, y, Z]], 'rgba(20,14,30,.3)', 0.03); pj.line([[-W, y, -3], [-W, y, Z]], 'rgba(20,14,30,.3)', 0.03); pj.line([[W, y, -3], [W, y, Z]], 'rgba(20,14,30,.3)', 0.03); for (let x = -W + (i % 2) * 0.55; x < W; x += 1.1) pj.line([[x, y, Z], [x, y - 0.52, Z]], 'rgba(20,14,30,.3)', 0.03); } }
    if (r.pattern) for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const x = -3.2 + i * 1.07, y = 1.9 + j * 0.95; q([[x, y - 0.22, Z], [x + 0.13, y, Z], [x, y + 0.22, Z], [x - 0.13, y, Z]], r.pattern, 0); }
    if (r.panel) { q([[-W, 0, Z], [W, 0, Z], [W, 1.35, Z], [-W, 1.35, Z]], r.panel); q([[-W, 0, -6], [-W, 0, Z], [-W, 1.35, Z], [-W, 1.35, -6]], shade(r.panel, -0.2)); q([[W, 0, -6], [W, 0, Z], [W, 1.35, Z], [W, 1.35, -6]], shade(r.panel, -0.12)); for (let x = -W + 0.6; x < W; x += 0.9) pj.line([[x, 0, Z], [x, 1.35, Z]], 'rgba(20,14,30,.45)', 0.03); }
    const win = (x, y, w, h) => { const s = SKY[S.time] || SKY.day; q([[x, y, Z], [x + w, y, Z], [x + w, y + h, Z], [x, y + h, Z]], s[1]); pj.line([[x + w / 2, y, Z], [x + w / 2, y + h, Z]], '#fff', 0.09); pj.line([[x, y + h / 2, Z], [x + w, y + h / 2, Z]], '#fff', 0.09); q([[x, y, Z], [x + w, y, Z], [x + w, y + h, Z], [x, y + h, Z]], null, 1.6); };
    if (r.win === 1) win(-0.75, 1.9, 1.5, 2.1); if (r.win === 2) { win(-2.6, 1.7, 1.2, 2.9); win(1.4, 1.7, 1.2, 2.9); }
    if (r.winRow) for (let x = -3.2; x < 3; x += 2.2) win(x, 1.7, 1.7, 1.5);
    if (r.barsWin) { win(-0.9, 3, 1.5, 1.2); for (let i = 0; i < 5; i++) pj.line([[-0.78 + i * 0.32, 3, Z], [-0.78 + i * 0.32, 4.2, Z]], INK, 0.1); }
    if (r.beams) for (let z = -2; z < Z; z += 1.7) q([[-W, H - 0.4, z], [W, H - 0.4, z], [W, H, z], [-W, H, z]], '#5a3820');
  };
  items.push({ z: 5.05, raw: backWall });
  if (r.porthole) [-1.7, 1.7].forEach(x => items.push({ x, y: 2.4, z: 5, d: (g) => { C(g, 0, 0, 0.62, '#f4c430'); C(g, 0, 0, 0.47, (SKY[S.time] || SKY.day)[1]); D(g, 'M-0.45 0.1 q0.2 -0.12 0.45 0 t0.45 0 C0.4 0.6 -0.4 0.6 -0.45 0.1Z', '#3b82b6', 0.03); } }));
  if (r.pillars) for (const x of [-3.1, 3.1]) for (const z of [4.4, 1.6]) items.push({ x, z, d: g => { R(g, -0.32, -6.2, 0.64, 6.2, r.pillars, 0); R(g, -0.46, -0.35, 0.92, 0.35, r.pillars, 0); R(g, -0.46, -5.9, 0.92, 0.35, r.pillars, 0); [-0.12, 0.12].forEach(k => L(g, [[k, -5.5], [k, -0.4]], 'rgba(20,14,30,.35)', 0.03)); } });
  if (r.chandelier) items.push({ x: 0, y: 4.6, z: 2.6, d: (g, t) => { L(g, [[0, -1.8], [0, 0]], INK, 0.05); D(g, 'M-0.9 -0.1 Q0 0.55 0.9 -0.1', null, 0.09); [-0.9, -0.45, 0, 0.45, 0.9].forEach((x, i) => { const y = -0.1 + (0.9 - Math.abs(x)) * 0.3; C(g, x, y - 0.26, 0.24, 'rgba(255,233,150,.35)', 0); R(g, x - 0.05, y - 0.2, 0.1, 0.22, '#fff', 0, 0.026); C(g, x, y - 0.27, 0.06, '#ffd34d', 0.02); }); } });
  if (r.curtains) { for (const k of [-1, 1]) items.push({ x: k * 2.9, z: 1.5, d: (g, t) => { for (let i = 0; i < 5; i++) R(g, -1 + i * 0.4, -7, 0.44, 7, i % 2 ? '#a3182e' : '#c4283f', 0.08); } }); items.push({ x: 0, y: 5.2, z: 1.4, d: g => { for (let i = 0; i < 8; i++) D(g, `M${-4 + i} -1.4 v1.2 q0.5 0.8 1 0 v-1.2Z`, i % 2 ? '#a3182e' : '#c4283f'); } }); items.push({ z: 4.9, raw: (g, pj) => { const [x, y, s] = pj.p(0, 2, 4.9); const gr = g.createRadialGradient(x, y, 0, x, y, 4 * s); gr.addColorStop(0, 'rgba(255,240,180,.55)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.fillRect(-1e4, -1e4, 2e4, 2e4); } }); }
  for (const [n, x, y = 0, p = {}] of r.items) items.push({ x, y: y || 0, z: 4.7 - (n === 'judge' || n === 'chalk' ? 0 : 0.2), d: EXTRA[n] ? (g, t) => EXTRA[n](g, t) : prop(n, p) });
  return { sky: ['#1a1420', '#1a1420'], ground: { c: r.floor, lines: r.tile ? 'tile' : 'plank' }, carpet: r.carpet, items, indoor: true };
}

const facade = (seed, pal) => {
  const r = rng(seed), c = pal[Math.floor(r() * pal.length)], fl = 3 + Math.floor(r() * 2);
  return { c, fl, r1: r(), awn: ['#c9253a', '#2f7d6b', '#e0902c', '#3a62b5'][Math.floor(r() * 4)] };
};
function streetWalls(seed, pal, o = {}) {
  // receding facades on both sides, built from projected quads
  return [{ z: 30, raw: (g, pj) => {
    const X = o.x || 3.7, D0 = 4.2;
    for (let i = 7; i >= -2; i--) for (const k of [-1, 1]) {
      const f = facade(seed + i * 7 + (k > 0 ? 100 : 0), pal), z0 = i * D0, z1 = z0 + D0, h = f.fl * 1.75 + 1.4 + (o.tall ? f.r1 * 9 + 4 : f.r1), x = k * X, dark = k < 0 ? -0.16 : -0.04;
      pj.poly([[x, 0, z0], [x, 0, z1], [x, h, z1], [x, h, z0]], shade(f.c, dark));
      if (!o.tall) pj.poly([[x, h, z0], [x, h, z1], [x + k * 1.4, h + 1.3, z1], [x + k * 1.4, h + 1.3, z0]], '#4a5672');
      const rows = Math.floor((h - 1.9) / 1.6);
      for (let a = 0; a < rows; a++) for (let b = 0; b < 3; b++) {
        const zz = z0 + 0.5 + b * 1.25, y = 2.3 + a * 1.6; const lit = o.night && ((a * 3 + b * 5 + i + 20) % 3 === 0);
        pj.poly([[x, y, zz], [x, y, zz + 0.7], [x, y + 1.05, zz + 0.7], [x, y + 1.05, zz]], o.night ? (lit ? '#ffe08a' : '#27304f') : '#7fb0cc', 0.8);
        if (!o.tall) for (const s of [-0.2, 0.72]) pj.poly([[x, y, zz + s], [x, y, zz + s + 0.18], [x, y + 1.05, zz + s + 0.18], [x, y + 1.05, zz + s]], '#3f7a74', 0.5);
      }
      pj.poly([[x, 0, z0 + 0.5], [x, 0, z1 - 0.5], [x, 1.5, z1 - 0.5], [x, 1.5, z0 + 0.5]], '#463a4a', 0.8);
      pj.poly([[x, 1.75, z0 + 0.3], [x, 1.75, z1 - 0.3], [x - k * 0.6, 1.35, z1 - 0.3], [x - k * 0.6, 1.35, z0 + 0.3]], f.awn);
    }
    // pavements
    for (const k of [-1, 1]) pj.poly([[k * 2.3, 0.01, -7], [k * 2.3, 0.01, 34], [k * X, 0.01, 34], [k * X, 0.01, -7]], '#b9b2a6', 0.8);
  } }];
}
const clouds = (seed, y = 7) => Array.from({ length: 5 }, (_, i) => { const r = rng(seed + i * 3); const x0 = -11 + i * 5 + r() * 3, yy = y + r() * 7, s = 1 + r() * 1.3; return { x: x0, y: yy, z: 34, drift: 0.12 + r() * 0.1, d: g => { g.beginPath(); [[-1, 0, 0.5], [-0.4, -0.35, 0.65], [0.35, -0.25, 0.6], [0.95, 0, 0.45], [0, 0.1, 0.6]].forEach(([x, q, w]) => { g.moveTo(x * s + w * s, q * s); g.arc(x * s, q * s, w * s, 0, 7); }); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill(); } }; });
const hills = (cols, z = 26, h = 3) => cols.map((c, i) => ({ z: z - i * 5, raw: (g, pj) => { const pts = []; for (let k = 0; k <= 24; k++) { const x = -26 + k * 2.2; pts.push([x, Math.max(0.1, (h - i * 0.8) * (0.6 + 0.4 * Math.sin(k * 0.55 + i * 2)) + 0.3 * Math.sin(k * 1.3)), z - i * 5]); } pj.poly([...pts, [28, 0, z - i * 5], [-26, 0, z - i * 5]], c, 0.9); } }));
const scatter = (seed, n, name, o = {}) => { const r = rng(seed); return Array.from({ length: n }, (_, i) => { const k = i % 2 ? 1 : -1, z = (o.z0 ?? 2) + r() * (o.dz ?? 16); return { x: k * ((o.x ?? 2.6) + r() * (o.dx ?? 5)), y: 0, z, s: (o.s ?? 1) * (0.8 + r() * 0.5), d: prop(name, o.p) }; }); };
const water = (c1, z0, y = 0) => ({ z: 24, raw: (g, pj, t) => { pj.poly([[-40, y, z0], [40, y, z0], [40, y, 60], [-40, y, 60]], c1, 0); for (let i = 0; i < 46; i++) { const r = rng(i + 5), z = z0 + 0.3 + r() * r() * 30, x = (r() - 0.5) * z * 2.2 + Math.sin(t * 0.8 + i) * 0.4, w = 0.3 + r() * 0.6; pj.line([[x, y, z], [x + w, y + 0.05, z], [x + w * 2, y, z]], 'rgba(255,255,255,.65)', 0.05); } } });
const EURO = ['#efe3c4', '#e6cfa0', '#e9d8c8', '#d9c7a2', '#f1ead8', '#d8b59a'];

export function buildSet(name, S) {
  const night = S.time === 'night', sky = SKY[S.time] || SKY.day, sd = S.seed || 1, out = (o) => ({ sky, items: [], ground: { c: '#7cb35c' }, ...o });
  if (ROOMS[name]) return interior(name, S);
  switch (name) {
    case 'street': return out({ ground: { c: '#9a9390', lines: 'cobble' }, items: [...clouds(sd), ...streetWalls(sd, S.palette || EURO, { night }), ...[2, 8, 14, 20].flatMap(z => [{ x: -2.7, z, d: prop('lamp') }, { x: 2.7, z: z + 3, s: 0.75, d: prop('tree') }])] });
    case 'city': return out({ ground: { c: '#5a5d68', lines: 'road' }, items: [...clouds(sd, 12), ...streetWalls(sd, S.palette || ['#8fa3b8', '#6f8296', '#b0a08f', '#a8695a', '#9fb3bd'], { night, tall: 1, x: 4 }), { x: -2.8, z: 3, d: prop('lamp') }, { x: 2.8, z: 9, d: prop('lamp') }] });
    case 'oldwest': return out({ ground: { c: '#d9b277' }, items: [...clouds(sd), ...hills(['#c9825a', '#b86c48'], 30, 5), ...[[-3.6, 9, 'SALOON'], [3.7, 8, 'BANK'], [-3.9, 14, 'HOTEL'], [4, 14, 'SHERIFF']].map(([x, z, txt], i) => ({ x, z, d: g => { R(g, -1.8, -4.4, 3.6, 4.4, ['#b8794a', '#a5694a', '#c99a62', '#9c7a5a'][i], 0); for (let y = -4; y < 0; y += 0.4) L(g, [[-1.8, y], [1.8, y]], 'rgba(30,15,5,.3)', 0.03); R(g, -1.5, -4, 3, 0.8, '#6e3a20', 0.03); T(g, txt, 0, -3.6, 0.6, '#ffe99a', { maxW: 2.7 }); R(g, -2, -2.4, 4, 0.2, '#7d4c28', 0); R(g, -0.45, -1.7, 0.9, 1.7, '#4f2f18', 0); [-1.2, 1.2].forEach(x => R(g, x - 0.3, -1.7, 0.6, 0.8, '#ffe08a', 0)); } })), { x: 2.6, z: 3, d: prop('barrel') }] });
    case 'village': return out({ ground: { c: '#8fbd62' }, path: '#d6b983', items: [...clouds(sd), ...hills(['#8cc0a0', '#76b06a']), ...[[-3.4, 6], [3.5, 7], [-4.2, 12], [4.4, 13], [-1.9, 18]].map(([x, z], i) => ({ x, z, s: 1.35, d: prop('house', { color: EURO[i % 6], roof: ['#b0483b', '#8a5530', '#4a5672'][i % 3] }) })), ...scatter(sd, 6, 'tree', { x: 5, z0: 7 }), { x: 2.6, z: 3.4, d: prop('well') }] });
    case 'farm': return out({ ground: { c: '#a9c25a', lines: 'crops' }, items: [...clouds(sd), ...hills(['#8cc0a0', '#8fbf5a']), { x: 3.1, z: 9, s: 1.6, d: prop('house', { color: '#b3382c', roof: '#5a3820' }) }, { x: -3.4, z: 11, d: prop('tree') }, ...[-3, -1.5, 0, 1.5, 3].map(x => ({ x, z: 5, d: g => { [-0.6, 0.6].forEach(k => R(g, k - 0.06, -0.8, 0.12, 0.8, '#f3ecd8', 0)); [-0.65, -0.35].forEach(y => R(g, -0.78, y, 1.56, 0.12, '#f3ecd8', 0)); } }))] });
    case 'field': return out({ items: [...clouds(sd), ...hills(['#8cc0a0', '#76b06a', '#69a552']), ...scatter(sd, 7, 'tree', { x: 3.2, z0: 6 })] });
    case 'garden': return out({ path: '#e3d3ae', items: [...clouds(sd), ...hills(['#76b06a']), ...scatter(sd, 8, 'tree', { x: 2.8, z0: 3 }), ...scatter(sd + 4, 16, 'tulip', { x: 1.5, dx: 2.4, z0: 0.6, dz: 5, s: 0.8 })] });
    case 'battlefield': return out({ sky: S.time ? sky : SKY.storm, ground: { c: '#7d6a4a' }, items: [...clouds(sd), ...hills(['#6f6a58', '#6a5c44']), ...scatter(sd, 5, 'smoke', { x: 2, z0: 6, p: { color: '#6d6870' }, s: 1.6 }), ...scatter(sd + 3, 6, 'rock', { x: 1.9, z0: 2, dz: 6 }), ...[-3, 0.4, 3].map(x => ({ x, z: 7, d: g => { for (let i = -1; i < 2; i++) { L(g, [[i - 0.35, 0], [i + 0.35, -0.9]], INK, 0.1); L(g, [[i + 0.35, 0], [i - 0.35, -0.9]], INK, 0.1); } L(g, [[-1.6, -0.5], [1.6, -0.48]], INK, 0.03); } }))] });
    case 'forest': return out({ sky: S.time ? sky : ['#5a9c7a', '#cfe8b0'], ground: { c: '#5d8a48' }, path: '#a98a5a', items: [...hills(['#4f8a60', '#3f7a4c']), ...scatter(sd, 16, 'pine', { x: 1.9, z0: 3, s: 1.5 }), ...scatter(sd + 9, 6, 'tree', { x: 2.4, z0: 2, s: 1.3 })] });
    case 'desert': return out({ sky: S.time ? sky : ['#4aa3e0', '#e4f3ee'], ground: { c: '#e8c47c' }, items: [...hills(['#e0b46a', '#d9a85a']), ...(S.cactus === false ? [] : scatter(sd, 5, 'cactus', { x: 2.2, z0: 4, dz: 9 })), ...scatter(sd + 2, 4, 'rock', { x: 2, z0: 3 })] });
    case 'beach': return out({ ground: { c: '#f0d79a' }, items: [...clouds(sd), water('#3fa9c9', 6), { x: -2.7, z: 3, s: 1.4, d: prop('palm') }, { x: 3.3, z: 5, s: 1.2, d: prop('palm') }] });
    case 'sea': return out({ ground: { c: '#2f7fb0' }, sea: true, items: [...clouds(sd), water(night ? '#1c3a66' : S.time === 'storm' ? '#3c5a70' : '#2f86b8', -6)] });
    case 'harbour': return out({ ground: { c: '#a98a66', lines: 'plank' }, items: [...clouds(sd), water('#3b8fb8', 3.4), { x: -3, y: 0, z: 14, d: prop('ship') }, { x: 3.6, z: 8, d: prop('boat') }, { x: 2.4, z: 2.6, d: prop('crate') }, { x: -2.4, z: 2.4, d: prop('barrel') }] });
    case 'shipdeck': return out({ ground: { c: '#b98045', lines: 'plank' }, items: [...clouds(sd), { z: 22, raw: (g, pj, t) => { const y = -0.6 + Math.sin(t * 0.8) * 0.25; pj.poly([[-60, y, 40], [60, y, 40], [60, -6, 40], [-60, -6, 40]], night ? '#1c3a66' : S.time === 'storm' ? '#3c5a70' : '#2f86b8', 1); pj.poly([[-60, y - 0.2, 5.5], [60, y - 0.2, 5.5], [60, y, 40], [-60, y, 40]], night ? '#1c3a66' : S.time === 'storm' ? '#3c5a70' : '#2f86b8', 0); } }, { x: 0, z: 5, d: g => { for (let x = -5; x <= 5; x += 0.7) R(g, x - 0.07, -1, 0.14, 1, '#f3ecd8', 0); R(g, -5.5, -1.15, 11, 0.18, '#8a5530', 0); } }, { x: 0, z: 4.6, d: g => { R(g, -0.17, -9, 0.34, 9, '#7d4c28', 0); L(g, [[0, -6], [-3.4, -0.9]], INK, 0.05); L(g, [[0, -6], [3.4, -0.9]], INK, 0.05); D(g, 'M-2.4 -7.6 Q0 -6.8 2.4 -7.6 L2.2 -4.2 Q0 -3.4 -2.2 -4.2Z', '#f8f2df'); } }] });
    case 'snow': return out({ ground: { c: '#eef5fa' }, items: [...clouds(sd), { z: 30, raw: (g, pj) => { [[-9, 9], [0, 12], [9, 8.5]].forEach(([x, h]) => { pj.poly([[x - 8, 0, 30], [x, h, 30], [x + 8, 0, 30]], '#8fa6bd'); pj.poly([[x - 2, h * 0.75, 30], [x, h, 30], [x + 2, h * 0.75, 30], [x + 0.8, h * 0.68, 30], [x, h * 0.77, 30], [x - 0.9, h * 0.66, 30]], '#fff'); }); } }, ...scatter(sd, 9, 'pine', { x: 2.6, z0: 4, s: 1.2, p: { snow: 1, color: '#3f7a68' } })] });
    case 'moon': return out({ sky: SKY.space, stars: true, ground: { c: '#b9bcc4', craters: 1 }, items: [{ x: 3, y: 8.5, z: 30, d: g => { C(g, 0, 0, 2.2, '#3b82c9'); D(g, 'M-1.4 -0.9 q0.9 -0.8 1.5 0 q0.2 0.9 -0.7 1.2 q-1.1 0 -0.8 -1.2Z M0.4 0.6 q0.8 -0.4 1.2 0.1 q-0.1 0.8 -0.8 1 q-0.6 -0.4 -0.4 -1.1Z', '#5fb36a', 0.04); } }, ...scatter(sd, 7, 'rock', { x: 2, z0: 3, p: { color: '#9a9da6' } })] });
    case 'space': return out({ sky: SKY.space, stars: true, noGround: true, items: [{ x: -4, y: -7, z: 26, d: g => { C(g, 0, 0, 7, '#3b82c9'); D(g, 'M-4 -4 q3 -3 5 -1 q1 3 -2 4 q-4 1 -3 -3Z M2 1 q3 -2 4 0 q0 3 -3 4 q-2 -2 -1 -4Z', '#5fb36a', 0.08); } }] });
    case 'sky': return out({ noGround: true, items: [...clouds(sd, -6), ...clouds(sd + 20, 0), ...clouds(sd + 40, 7)] });
    case 'graveyard': return out({ sky: S.time ? sky : SKY.storm, ground: { c: '#6f8a5c' }, items: [...clouds(sd), ...hills(['#5f7a66']), ...scatter(sd, 12, 'gravestone', { x: 1.6, dx: 3, z0: 2, dz: 9 }), { x: -3.6, z: 9, s: 1.3, d: g => { L(g, [[0, 0], [0, -2.6]], INK, 0.32); [[-1, -3.4], [0.9, -3.6], [-0.7, -2.4], [1.1, -2.6]].forEach(q => L(g, [[0, -1.8], q], INK, 0.13)); } }] });
    case 'road': return out({ ground: { c: '#8fbd62' }, path: '#63656f', items: [...clouds(sd), ...hills(['#8cc0a0', '#76b06a']), ...scatter(sd, 10, 'tree', { x: 3.2, z0: 3 })] });
    case 'underwater': return out({ sky: ['#2f9fc4', '#0f4a78'], noSun: true, ground: { c: '#c9b98a' }, items: [
      { z: 30, raw: (g, pj, t) => { for (let i = 0; i < 5; i++) { const x = -9 + i * 4.5 + Math.sin(t * 0.5 + i) * 0.5; pj.poly([[x - 9, 60, 29], [x - 7.4, 60, 29], [x + 4.6, 0, 29], [x + 1.2, 0, 29]], 'rgba(255,255,255,.10)', 0); } } },
      ...hills(['#1c6088', '#24709a'], 26, 4), ...scatter(sd + 2, 5, 'rock', { x: 2.2, z0: 3, p: { color: '#6f8a94' } }),
      ...[-2.3, -1.9, 1.9, 2.4, -3.1, 3.2].map((x, i) => ({ x, z: 2.4 + (i % 3), d: (g, t) => { const h = 1.3 + (i % 3) * 0.5, w = Math.sin(t * 1.4 + i) * 0.22; D(g, `M-0.1 0 C-0.35 ${-h * 0.4} ${0.2 + w} ${-h * 0.6} ${w} ${-h} C${0.4 + w} ${-h * 0.6} ${-0.05} ${-h * 0.35} 0.14 0Z`, i % 2 ? '#3f9a5a' : '#2f7d4a'); } }))] });
    case 'cave': return out({ sky: ['#1d1822', '#2c2530'], ground: { c: '#5a4d4a' }, items: [{ z: 10, raw: (g, pj) => { pj.poly([[-6, 0, 9], [-3.4, 3.5, 9], [-1.2, 5.2, 9], [1.4, 5, 9], [3.6, 3.2, 9], [6, 0, 9], [12, 0, 9], [12, 14, 9], [-12, 14, 9], [-12, 0, 9]], '#4a3f44'); } }, ...scatter(sd, 8, 'rock', { x: 1.8, z0: 2, dz: 6, p: { color: '#6f6260' } }), ...[-2.6, -1.1, 1.4, 2.8].map((x, i) => ({ x, y: 7, z: 4 + i, d: g => P(g, [[-0.5, -1], [0.5, -1], [0, 1.4 + i * 0.3]], '#4a3f44') }))] });
  }
  return buildSet('field', S);
}
