// Cartoon director: story JSON + voice timeline -> frames. Same window.API contract as the 3D renderer.
import { INK, LW, L, rng, shade } from './ink.js';
import { drawPerson, drawAnimal, ANIMALS } from './people.js';
import { PROPS } from './props.js';
import { buildSet, TINT, SKY } from './world.js';

const FORMATS = { tiktok: [1080, 1920], iphone17pro: [1206, 2622] };
const st = { story: null, tl: null, W: 0, H: 0, g: null, comp: null, bg: null, sets: {}, beatIdx: -1, grain: null };
const F = 1.12;                                    // focal length in screen widths
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- projection
function projector(g, cam, W, H) {
  const s1 = F * W, near = cam.z + 0.35;
  const p = (x, y, z) => { const s = s1 / Math.max(0.05, z - cam.z); return [W / 2 + (x - cam.x) * s, H * cam.v - (y - cam.y) * s, s]; };
  const clip = pts => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = a[2] >= near, ib = b[2] >= near; if (ia) o.push(a); if (ia !== ib) { const k = (near - a[2]) / (b[2] - a[2]); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, near]); } } return o; };
  const poly = (pts, fill, lw = 1) => { const c = clip(pts); if (c.length < 3) return; g.beginPath(); let sm = 0; c.forEach((q, i) => { const [x, y, s] = p(...q); sm += s; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = clamp(sm / c.length * 0.042 * lw, 0.6, W * 0.006); g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); } };
  const line = (pts, color, lw = 0.04) => { if (pts.some(q => q[2] < near)) { if (pts.length !== 2) return; let [a, b] = pts; if (a[2] < near && b[2] < near) return; if (a[2] > b[2]) [a, b] = [b, a]; const k = (near - a[2]) / (b[2] - a[2]); pts = [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, near], b]; } g.beginPath(); let s = 1; pts.forEach((q, i) => { const r = p(...q); s = r[2]; i ? g.lineTo(r[0], r[1]) : g.moveTo(r[0], r[1]); }); g.lineWidth = Math.max(0.5, Math.min(s, W * 0.4) * lw); g.strokeStyle = color; g.lineCap = 'round'; g.stroke(); };
  return { p, poly, line, near };
}

function drawGround(g, pj, set, cam, W, H, t) {
  if (set.noGround) return;
  const gr = set.ground, hy = H * cam.v; const c = gr.c;
  const lg = g.createLinearGradient(0, hy, 0, H); lg.addColorStop(0, shade(c, set.indoor ? -0.12 : 0.12)); lg.addColorStop(1, shade(c, -0.06)); g.fillStyle = lg; g.fillRect(0, hy, W, H - hy);
  const ln = 'rgba(25,15,35,.28)';
  if (gr.lines === 'plank') for (let x = -14; x <= 14; x += 0.7) pj.line([[x, 0, -6], [x, 0, 30]], ln, 0.028);
  if (gr.lines === 'tile') { for (let x = -14; x <= 14; x += 1) pj.line([[x, 0, -6], [x, 0, 24]], ln, 0.026); for (let z = -6; z < 24; z += 1) pj.line([[-14, 0, z], [14, 0, z]], ln, 0.026); }
  if (gr.lines === 'cobble') for (let i = 0; i < 26; i++) { const z = -6 + i * 0.75; pj.line([[-12, 0, z], [12, 0, z]], ln, 0.022); for (let x = -5 + (i % 2) * 0.4; x < 5; x += 0.8) pj.line([[x, 0, z], [x, 0, z + 0.75]], ln, 0.022); }
  if (gr.lines === 'crops') for (let x = -14; x <= 14; x += 0.9) pj.line([[x, 0, -6], [x, 0, 30]], 'rgba(90,70,20,.4)', 0.12);
  if (gr.lines === 'road') for (let z = -6; z < 30; z += 2.4) pj.poly([[-0.09, 0.01, z], [0.09, 0.01, z], [0.09, 0.01, z + 1.2], [-0.09, 0.01, z + 1.2]], '#f4d35e', 0);
  if (gr.craters) { const r = rng(4); for (let i = 0; i < 14; i++) { const [x, y, s] = pj.p((r() - 0.5) * 12, 0, r() * 12 - 1); g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.12, 0, 0, 7); g.fillStyle = '#9a9da6'; g.fill(); g.lineWidth = s * 0.02; g.strokeStyle = INK; g.stroke(); } }
  if (!gr.lines && !gr.craters && !set.sea) { const r = rng(9); for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 16, z = r() * 14 - 3; pj.line([[x, 0, z], [x + 0.06, 0.13, z]], 'rgba(25,40,15,.35)', 0.03); pj.line([[x + 0.1, 0, z], [x + 0.18, 0.1, z]], 'rgba(25,40,15,.35)', 0.03); } }
  if (set.path) pj.poly([[-1.9, 0.005, -7], [1.9, 0.005, -7], [1.9, 0.005, 34], [-1.9, 0.005, 34]], set.path, 0.7);
  if (set.carpet) pj.poly([[-1.1, 0.005, -7], [1.1, 0.005, -7], [1.1, 0.005, 5], [-1.1, 0.005, 5]], set.carpet, 0.8);
}

// ---- beats
function parseActor(a) { if (typeof a === 'string') { const [id, face, pose] = a.split(':'); return { id, face: face || 'neutral', pose: pose || 'idle' }; } return { face: 'neutral', pose: 'idle', ...a }; }
const parseProp = p => typeof p === 'string' ? { type: p } : p;
function getSet(b) {
  const o = { time: b.time, seed: (st.story.seed || 1) + (b.setSeed || 0), ...(b.setOpts || {}) };
  const k = JSON.stringify([b.set, o]); return st.sets[k] || (st.sets[k] = buildSet(b.set, o));
}
function applyBeat(i) {
  const b = st.story.beats[i], tb = st.tl.beats[i]; st.beat = b; st.beatIdx = i; st.set = getSet(b);
  const list = (b.actors || []).map(parseActor), n = list.length;
  const lay = { 1: [0], 2: [-0.78, 0.78], 3: [-1.15, 0, 1.15], 4: [-1.5, -0.5, 0.5, 1.5] }[n] || list.map((_, k) => (k - (n - 1) / 2) * 0.85);
  st.actors = list.map((a, k) => {
    const spec = st.story.cast[a.id] || {}, pos = a.pos || [lay[k], n === 3 && k === 1 ? 0.35 : 0];
    let dir = a.dir ?? (n === 2 ? (k ? -0.8 : 0.8) : n > 2 ? -Math.sign(lay[k]) * 0.6 : 0.25);
    if (a.facing) { const j = list.findIndex(q => q.id === a.facing); if (j >= 0) dir = Math.sign(((list[j].pos || [lay[j]])[0]) - pos[0]) || 1; }
    if (a.move) dir = Math.sign(a.move[0] - pos[0]) || dir;
    return { ...a, spec, x: pos[0], z: pos[1] || 0, y: a.y || 0, dir, scale: (a.scale || 1) * (spec.height || 1), seed: k * 1.37 + a.id.length * 0.31 };
  });
  st.props = (b.props || []).map(parseProp).map((p, k, all) => {
    const def = PROPS[p.type] || st.sprites[p.type], q = { ...p, def, z: -0.15, x: 0, y: 0, s: p.scale || 1 };
    const free = all.filter(z => !z.at).length, idx = all.slice(0, k).filter(z => !z.at).length;
    if (typeof p.at === 'string') {
      const [w, id] = p.at.split(':'); q.hand = w === 'hand' && id; q.carry = w === 'carry' && id;
      if (w === 'table') { q.y = 0.99; q.z = -0.62; q.x = p.x || 0; q.table = true; }
      if (w === 'wall') { q.y = p.y ?? 2; q.z = p.z ?? 4.5; q.x = p.x || 0; }
    } else if (Array.isArray(p.at)) [q.x, q.y, q.z] = p.at;
    else { q.x = p.x ?? (n ? 1.15 : (idx - (free - 1) / 2) * 1.3); q.z = p.z ?? (n ? 0.5 : 0); q.y = p.y || 0; }
    return q;
  });
  st.fx = new Set(b.fx || []);
  let cams = b.cam ? (Array.isArray(b.cam) ? b.cam : [b.cam]) : [n === 0 ? (st.props.length ? 'prop:0' : 'wide') : n === 1 ? 'med' : 'two'];
  const dur = tb.end - tb.start;
  if (cams.length === 1 && dur > 3.2 && b.autoCut !== false) { const [k] = cams[0].split('>'); const [kind, a] = k.split(':'); const alt = kind === 'med' || kind === 'low' ? `close${a ? ':' + a : ''}` : kind === 'close' || kind === 'face' ? `med${a ? ':' + a : ''}` : (kind === 'wide' || kind === 'two' || kind === 'prop') && n ? `close:${list[Math.min(1, n - 1)].id}` : null; if (alt) cams = [cams[0], alt]; }
  st.shots = cams.map((c, j) => ({ spec: c, a: j / cams.length * dur, b: (j + 1) / cams.length * dur, idx: j }));
}
const actor = id => st.actors.find(a => a.id === id);
const headY = a => (ANIMALS.includes(a.spec.species) ? ({ elephant: 1.9, horse: 2, camel: 2, bear: 1.3, cow: 1.3, emu: 1.9, rat: 0.25, pigeon: 0.4, chicken: 0.45, duck: 0.4, rabbit: 0.4, cat: 0.6, pig: 0.7 }[a.spec.species] || 0.85) : a.pose === 'lie' ? 0.4 : a.pose === 'sit' || a.pose === 'kneel' ? 1.45 : 1.75) * a.scale + a.y;
const ax = (a, k) => a.move ? a.x + (a.move[0] - a.x) * k : a.x;

const LEN = { elephant: 3.7, whale: 4.2, horse: 2.7, camel: 2.6, donkey: 2.2, cow: 2.4, bear: 2.3, lion: 2.2, shark: 2.3, emu: 2 };   // body lengths
function shotCam(shot, k, t) {
  const [base, mv] = shot.spec.split('>'); const [kind, arg] = base.split(':');
  const A = (arg && actor(arg)) || st.actors[0]; let c;
  const at = (x, y, z, d, v = 0.46) => ({ x, y, z: z - d, v });
  const wide = () => at(0, 1.5, 0, 5.4, 0.52);
  const kk = ease(k), bk = ease(clamp(st.beatK, 0, 1));
  switch (kind) {
    case 'med': c = A ? at(ax(A, bk), headY(A) * 0.72, A.z, Math.max(2.9, 2.6 * A.scale, (LEN[A.spec.species] || 0) * A.scale * F * 1.2), 0.46) : wide(); break;
    case 'close': c = A ? at(ax(A, bk), headY(A) * 0.93, A.z, 2.0 * Math.sqrt(A.scale), 0.44) : wide(); break;
    case 'face': c = A ? at(ax(A, bk), headY(A) * 0.98, A.z, 1.4 * Math.sqrt(A.scale), 0.45) : wide(); break;
    case 'low': c = A ? at(ax(A, bk), 0.35, A.z, 2.9, 0.68) : at(0, 0.4, 0, 5, 0.72); break;
    case 'high': c = at(A ? ax(A, bk) : 0, 3.4, A ? A.z : 0, 5.2, 0.27); break;
    case 'two': case 'group': { const L0 = (arg ? arg.split(',').map(actor).filter(Boolean) : st.actors); if (!L0.length) { c = wide(); break; } const xs = L0.map(a => ax(a, bk)), mn = Math.min(...xs), mx = Math.max(...xs), hy = Math.max(...L0.map(headY)); c = at((mn + mx) / 2, Math.min(1.5, hy * 0.78), 0, Math.max(3.1, (mx - mn + (L0.some(a => ANIMALS.includes(a.spec.species)) ? 2.5 : 2.0)) * F * 1.04), 0.46); break; }
    case 'prop': { const p = st.props[+(arg || 0)]; if (!p) { c = wide(); break; } let x = p.x, y = p.y, z = p.z; const h = (p.def.h || 1) * p.s; if (p.hand || p.carry) { const a = actor(p.hand || p.carry); x = ax(a, bk) + 0.4 * a.scale; y = 1.0 * a.scale; z = a.z; c = at(x, y + 0.2, z, 1.7, 0.45); break; } c = at(x, y + h * 0.55, z, clamp(Math.max(h * 1.9, (p.def.w || h * 1.3) * p.s * F * 1.15), 1.9, 14), h > 4 ? 0.55 : 0.45); break; }
    case 'tilt': c = at(0, 1.3, 0, 5.4, 0.62 + 0.55 * kk); break;       // looks up at tall things
    case 'extreme': c = at(0, 3, 0, 11, 0.6); break;
    default: c = wide();
  }
  // moves
  const m = mv || (st.beat.push ? 'push2' : 'push');
  const D = Math.max(1.2, Math.abs(c.z - (A ? A.z : 0)));
  if (m === 'push') c.z += D * 0.09 * kk; if (m === 'push2') c.z += D * 0.26 * kk; if (m === 'pull') c.z += D * 0.22 * (1 - kk);
  if (m === 'left') c.x += D * 0.12 * (1 - 2 * kk); if (m === 'right') c.x -= D * 0.12 * (1 - 2 * kk);
  if (m === 'up') c.y += D * 0.16 * (kk - 1); if (m === 'down') c.y += D * 0.16 * (1 - kk);
  if (m === 'crash') c.z += D * 0.34 * ease(k * 4);
  if (st.set.indoor) { c.x = clamp(c.x, -2.6, 2.6); c.y = Math.min(c.y, 4.6); }
  c.x += Math.sin(t * 0.9) * 0.012 * D / 2; c.y += Math.sin(t * 1.15 + 1) * 0.01 * D / 2;
  const lt = st.lt; if (st.fx.has('shake') && lt < 0.6) { const a = 0.07 * D * (1 - lt / 0.6); c.x += Math.sin(t * 71) * a; c.y += Math.sin(t * 87) * a; }
  c.D = D; return c;
}

function drawSky(g, set, W, H, t, cam) {
  const [a, b] = set.sky, hy = H * cam.v; const lg = g.createLinearGradient(0, Math.min(0, hy - H), 0, Math.max(10, hy)); lg.addColorStop(0, a); lg.addColorStop(1, b); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  if (set.indoor) return;
  if (set.stars || st.beat.time === 'night') { const r = rng(77); for (let i = 0; i < 110; i++) { const x = r() * W, y = r() * H * (set.noGround ? 1 : 0.6); g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i)); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, W * (0.001 + r() * 0.0022), 0, 7); g.fill(); } g.globalAlpha = 1; }
  const x = W * 0.76 - cam.x * W * 0.01, y = hy - H * 0.33, R0 = W * 0.075;
  if (set.stars || set.noSun) return;
  if (st.beat.time === 'night') { g.fillStyle = '#fdf6d8'; g.beginPath(); g.arc(x, y, R0, 0, 7); g.fill(); g.fillStyle = 'rgba(190,180,140,.45)';[[-0.3, -0.2, 0.22], [0.3, 0.25, 0.16]].forEach(([a, b, c]) => { g.beginPath(); g.arc(x + a * R0, y + b * R0, c * R0, 0, 7); g.fill(); }); }
  else if (st.beat.time !== 'storm') { const gr = g.createRadialGradient(x, y, 0, x, y, R0 * 4); gr.addColorStop(0, 'rgba(255,248,205,.9)'); gr.addColorStop(1, 'rgba(255,248,205,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(x, y, R0, 0, 7); g.fill(); }
}

function drawSprite(g, sp, p, t) {
  for (const s of sp.shapes) {
    if (s.text !== undefined) { textIn(g, p.text && s.dynamic ? p.text : s.text, s); continue; }
    const pa = new Path2D(s.d); if (s.fill) { g.fillStyle = s.fill; g.fill(pa); }
    const lw = s.lw ?? LW; if (lw) { g.lineWidth = lw; g.strokeStyle = s.stroke || INK; g.lineJoin = g.lineCap = 'round'; g.stroke(pa); }
  }
}
function textIn(g, txt, s) { g.save(); g.translate(s.x || 0, s.y || 0); g.scale((s.size || 0.3) / 100, (s.size || 0.3) / 100); g.font = '100px "Lilita One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.color || INK; g.fillText(txt, 0, 0); g.restore(); }
function propDraw(p, t) {
  const lt = Math.max(0, st.lt - (p.delay || 0) * st.dur);
  return g => {
    let k = 1, dy = 0, rot = 0, dx = 0;
    if (p.delay && st.lt < p.delay * st.dur) return;
    switch (p.anim) {
      case 'pop': { const q = clamp(lt / 0.28, 0, 1); k = q < 1 ? q * (1.6 - 0.6 * q) : 1; break; }
      case 'drop': { const q = clamp(lt / 0.32, 0, 1); dy = -6 * (1 - q * q); if (lt > 0.32) dy = -Math.abs(Math.sin((lt - 0.32) * 11)) * 0.25 * Math.exp(-(lt - 0.32) * 5); break; }
      case 'spin': rot = lt * 2.2; break; case 'swing': rot = Math.sin(lt * 3.5) * 0.12; break;
      case 'float': dy = Math.sin(t * 1.8) * 0.12; rot = Math.sin(t * 1.3) * 0.04; break;
      case 'shake': dx = Math.sin(t * 45) * 0.03; break; case 'rise': dy = -lt * (p.speed || 0.6); break;
      case 'drive': dx = (p.speed || 1.6) * (lt - st.dur / 2); break; case 'sink': dy = lt * 0.35; rot = lt * 0.12; break;
      case 'tip': rot = ease(lt / 0.7) * 1.5; break;
    }
    g.save(); g.translate(dx, dy); const h = (p.def.h || 1);
    if (rot && p.anim === 'spin') { g.translate(0, -h / 2); g.rotate(rot); g.translate(0, h / 2); } else if (rot) g.rotate(rot);
    if (p.rot) g.rotate(p.rot * Math.PI / 180);
    g.scale(k * p.s * (p.flip ? -1 : 1), k * p.s);
    p.def.d ? p.def.d(g, p, lt) : drawSprite(g, p.def, p, t); g.restore();
  };
}

// big flat things are held by the middle, tools by the base
function heldDraw(p, t) { const q = { ...p, s: p.s * 0.8 }, f = propDraw(q, t), h = (p.def.h || 1) * q.s, off = ['torch', 'sword', 'candle', 'flag', 'tulip', 'magnifier'].includes(p.type) || h < 0.4 ? 0 : h * 0.22; return g => { g.save(); g.translate(0.06, off); f(g); g.restore(); }; }

function scene(g, W, H, t, cam, pass) {
  const pj = projector(g, cam, W, H), set = st.set, items = [];
  if (pass === 'bg') { drawSky(g, set, W, H, t, cam); drawGround(g, pj, set, cam, W, H, t); }
  const push = (x, y, z, s, d, shadow) => items.push({ x, y, z, s, d, shadow });
  for (const it of set.items) { const far = it.z > 1.9; if ((pass === 'bg') !== far) continue; if (it.raw) items.push(it); else push((it.x || 0) + (it.drift ? ((t * it.drift) % 30) : 0), it.y || 0, it.z, it.s || 1, it.d); }
  // crowd
  const cr = st.beat.crowd; if (cr) { const n = cr.n || (typeof cr === 'number' ? cr : 6), r = rng(st.beatIdx + 3); for (let i = 0; i < n; i++) { const z = 1.4 + (i % 3) * 0.75, inBg = z > 1.9; const x = (i - (n - 1) / 2) * (4.6 / n) + (r() - 0.5) * 0.25; const cs = crowdSpec(i, cr); const face = { laugh: 'laugh', shock: 'shock', happy: 'happy', angry: 'angry', sad: 'sad', cheer: 'excited' }[cr.mood] || 'neutral', pose = { laugh: 'laugh', shock: 'shocked', happy: 'cheer', cheer: 'cheer', angry: 'angry', sad: 'sad' }[cr.mood] || 'idle'; if (inBg !== (pass === 'bg')) continue; push(x, 0, z, 0.93 + r() * 0.12, gg => drawPerson(gg, cs, { t, seed: i * 0.7, face, pose, dir: -Math.sign(x) * 0.5 }), 1); } }
  if (pass === 'fg') {
    const bk = ease(st.beatK);
    for (const a of st.actors) {
      const held = st.props.find(p => p.hand === a.id), carried = st.props.find(p => p.carry === a.id);
      const o = { t, seed: a.seed, face: a.face, pose: a.pose, dir: a.dir, talk: st.beat.speaker === a.id && st.talking, item: held && heldDraw(held, t), carry: carried && propDraw({ ...carried, s: carried.s * 0.8 }, t) };
      let y = a.y; if (a.enter) { const q = ease(st.lt / 0.4); y += a.enter === 'drop' ? 5 * (1 - q) : a.enter === 'rise' ? -2.2 * (1 - q) : 0; }
      const z = a.move ? a.z + ((a.move[1] ?? a.z) - a.z) * bk : a.z;
      push(ax(a, bk), y, z, a.scale, ANIMALS.includes(a.spec.species) ? gg => drawAnimal(gg, a.spec.species, a.spec, { ...o, flip: a.dir < 0, moving: a.move || a.pose === 'walk' || a.pose === 'run' }) : gg => drawPerson(gg, a.spec, { ...o, dir: a.dir < 0 && (held || ['point', 'present', 'run', 'shake'].includes(a.pose)) ? -a.dir : a.dir, flip: a.dir < 0 && (!!held || ['point', 'present', 'run', 'shake'].includes(a.pose)) }), y < 0.3);
    }
    const tb = st.props.find(p => p.table); if (tb) push(0, 0, -0.55, 1, gg => PROPS[st.beat.table === 'round' ? 'roundtable' : 'table'].d(gg, { color: st.beat.tableColor }), 1);
    for (const p of st.props) if (!p.hand && !p.carry) push(p.x, p.y, p.z, 1, propDraw(p, t), p.y < 0.05 && p.type !== 'explosion');
  } 
  items.sort((a, b) => b.z - a.z);
  for (const it of items) {
    if (it.raw) { it.raw(g, pj, t); continue; }
    if (it.z - cam.z < 0.5) continue;
    const [x, y, s] = pj.p(it.x, it.y, it.z); if (x < -W * 1.5 || x > W * 2.5) continue;
    if (it.shadow && !set.noGround && !set.sea) { const [sx, sy] = pj.p(it.x, 0, it.z); g.fillStyle = 'rgba(20,10,35,.25)'; g.beginPath(); g.ellipse(sx, sy, s * 0.55 * it.s, s * 0.11 * it.s, 0, 0, 7); g.fill(); }
    g.save(); g.translate(x, y); g.scale(s * it.s, s * it.s); it.d(g, t); g.restore();
  }
}
const CR = {}; function crowdSpec(i, cr) { const k = i + JSON.stringify(cr.spec || 0); if (CR[k]) return CR[k]; const r = rng(i * 31 + 7), pick = a => a[Math.floor(r() * a.length)]; return CR[k] = { skin: pick(['#fbeacb', '#e8bf94', '#b57d50', '#8a5a38', '#f3d6b0']), outfit: pick(['suit', 'vest', 'coat', 'dress', 'tshirt']), color: pick(['#33415c', '#5a3820', '#2f5d50', '#7a2f3c', '#6a6f7a', '#8a6a3a']), hair: pick(['short', 'side', 'curly', 'bun', 'slick']), hairColor: pick(['#2a1d17', '#5a3a1e', '#a3672e', '#8a8a8a']), hat: pick(['none', 'none', 'cap', 'bowler']), moustache: r() > 0.7 ? 'normal' : null, ...(cr.spec || {}) }; }

// ---- overlays (virtual 1080-wide space)
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function overlay(g, t, OH, TOP) {
  const b = st.beat, lt = st.lt, dur = st.dur, OW = 1080;
  const text = (s, x, y, size, col, ow = 0.2, maxW = 940) => { g.font = `${size}px "Lilita One"`; const w = g.measureText(s).width; if (w > maxW) { size *= maxW / w; g.font = `${size}px "Lilita One"`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (ow) { g.lineWidth = size * ow; g.strokeStyle = INK; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); };
  // money counter
  let prev = null, cur = null, ct = 0; st.story.beats.forEach((q, i) => { const tb = st.tl.beats[i]; if (tb.start <= t && q.money !== undefined && q.money !== cur) { prev = cur; cur = q.money; ct = tb.start + (q.moneyAt || 0.15) * (tb.end - tb.start); } });
  if (cur !== null) { const k = clamp((t - ct) / 0.9, 0, 1), f = prev ?? cur, v = t < ct ? f : f + (cur - f) * (1 - (1 - k) ** 3), s = (st.story.currency || '$') + Math.round(v).toLocaleString('en-US'); g.font = '64px "Lilita One"'; const w = g.measureText(s).width + 60; rr(g, 48, 130 + TOP, w, 96, 24); g.fillStyle = '#fffdf4'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = k < 1 && cur < f ? '#d23a3a' : '#1f8a4a'; g.fillText(s, 78, 180 + TOP); }
  if (b.label) { const k = ease(lt / 0.25), out = lt > 1.9 ? 1 - ease((lt - 1.9) / 0.25) : 1; if (out > 0) { g.save(); g.translate(OW / 2, 330 + TOP); g.rotate(-0.025); g.scale(k * out, k * out); g.font = '72px "Lilita One"'; const w = Math.min(980, g.measureText(b.label).width + 90); rr(g, -w / 2, -62, w, 124, 20); g.fillStyle = '#ffe45c'; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); text(b.label, 0, 4, 72, INK, 0, w - 60); g.restore(); } }
  (b.popups || []).forEach((p, i) => { p = typeof p === 'string' ? { text: p } : p; const t0 = (p.at ?? 0.25) * dur; if (lt < t0) return; const q = clamp((lt - t0) / 0.2, 0, 1), s = q < 1 ? q * (1.7 - 0.7 * q) : 1 + 0.015 * Math.sin(lt * 6); g.save(); g.translate(OW * (p.x ?? 0.5), OH * (p.y ?? 0.2 + i * 0.07)); g.rotate((p.rot ?? -4) * Math.PI / 180); g.scale(s, s); text(p.text, 0, 0, p.size || 128, { gold: '#ffd93b', red: '#ff4a4a', green: '#5de07e', white: '#fff' }[p.color || 'gold'], 0.24); g.restore(); });
  if (b.bubble) { const k = ease((lt - 0.1) / 0.2); const s = typeof b.bubble === 'string' ? b.bubble : b.bubble.text; const words = s.split(' '), lines = ['']; g.font = '58px "Lilita One"'; words.forEach(w => { const q = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(q).width > 640) lines.push(w); else lines[lines.length - 1] = q; }); const h = lines.length * 68 + 60, w = Math.max(...lines.map(l => g.measureText(l).width)) + 90; g.save(); g.translate(OW / 2, OH * 0.17 + h / 2); g.scale(k, k); rr(g, -w / 2, -h / 2, w, h, 40); g.moveTo(30, h / 2); g.lineTo(60, h / 2 + 56); g.lineTo(100, h / 2); g.fillStyle = '#fff'; g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.fill(); lines.forEach((l, i) => text(l, 0, (i - (lines.length - 1) / 2) * 68 + 3, 58, INK, 0)); g.restore(); }
  // hook title
  if (st.story.hook && t < 2.6) { const o = t > 2.3 ? 1 - (t - 2.3) / 0.3 : 1; g.save(); g.globalAlpha = clamp(o, 0, 1); g.font = '74px "Lilita One"'; const lines = ['']; st.story.hook.split(' ').forEach(w => { const q = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(q).width > 820) lines.push(w); else lines[lines.length - 1] = q; }); const h = lines.length * 86 + 56, w = Math.max(...lines.map(l => g.measureText(l).width)) + 90, k = 0.9 + 0.1 * ease(t / 0.2); g.translate(OW / 2, 290 + TOP + h / 2 - 40); g.scale(k, k); rr(g, -w / 2, -h / 2, w, h, 26); g.fillStyle = '#fffdf4'; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); lines.forEach((l, i) => text(l, 0, (i - (lines.length - 1) / 2) * 86 + 4, 74, INK, 0)); g.restore(); }
  // captions: short phrase, active word highlighted
  const ph = st.phrases.find(p => t >= p.s && t < p.e);
  if (ph) { const one = st.story.captions === 'word'; let size = one ? 138 : 104; const ws = ph.w.map(w => w.w.replace(/["“”]/g, '')); g.font = `${size}px "Lilita One"`; const sp = size * 0.27; let tot = ws.reduce((a, w) => a + g.measureText(w).width, 0) + sp * (ws.length - 1); if (tot > 960) { size *= 960 / tot; g.font = `${size}px "Lilita One"`; tot = 960; } const k = clamp((t - ph.s) / 0.1, 0, 1), s = 0.86 + 0.14 * k; g.save(); g.translate(OW / 2, OH * 0.7); g.scale(s, s); let x = -tot / 2; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const pos = ws.map(w => { const q = x; x += g.measureText(w).width + size * 0.27; return q; }); g.lineWidth = size * 0.26; g.strokeStyle = INK; ws.forEach((w, i) => g.strokeText(w, pos[i], 0)); ws.forEach((w, i) => { g.fillStyle = t >= ph.w[i].s && (i === ws.length - 1 || t < ph.w[i + 1].s) && !one ? '#ffd93b' : '#fff'; g.fillText(w, pos[i], 0); }); g.restore(); }
}
function buildPhrases(words) {
  const out = []; let cur = [];
  const flush = () => { if (cur.length) { out.push({ w: cur, s: cur[0].s, e: cur[cur.length - 1].e + 0.3 }); cur = []; } };
  for (const w of words) { const len = cur.reduce((a, q) => a + q.w.length + 1, 0) + w.w.length; if (cur.length >= (st.story.captions === 'word' ? 1 : 3) || len > 16) flush(); cur.push(st.story.captions === 'word' ? { ...w, w: w.w.toUpperCase() } : w); if (/[.,!?;:…]$/.test(w.w)) flush(); }
  flush(); out.forEach((p, i) => { if (out[i + 1]) p.e = Math.min(p.e, out[i + 1].s); }); return out;
}

function weather(g, W, H, t) {
  const fx = st.fx;
  if (fx.has('rain')) { g.strokeStyle = 'rgba(200,220,255,.5)'; g.lineWidth = W * 0.0028; g.beginPath(); const r = rng(3); for (let i = 0; i < 170; i++) { const x = r() * W * 1.1, y = ((r() * H + t * H * 1.5 * (0.8 + r() * 0.4)) % (H * 1.1)) - H * 0.05; g.moveTo(x, y); g.lineTo(x - W * 0.012, y + H * 0.03); } g.stroke(); }
  if (fx.has('snow')) { g.fillStyle = '#fff'; const r = rng(4); for (let i = 0; i < 130; i++) { const x = r() * W + Math.sin(t + i) * W * 0.03, y = (r() * H + t * H * 0.12 * (0.6 + r())) % H; g.beginPath(); g.arc(x, y, W * (0.003 + r() * 0.006), 0, 7); g.fill(); } }
  if (fx.has('confetti') || fx.has('coins') || fx.has('cash')) { const r = rng(6); for (let i = 0; i < 80; i++) { const x = r() * W + Math.sin(t * 2 + i) * W * 0.03, y = ((r() * H + st.lt * H * (0.35 + r() * 0.35)) % (H * 1.1)) - H * 0.05, a = t * 4 * (r() - 0.3) + i, w = W * 0.022; g.save(); g.translate(x, y); g.rotate(a); if (fx.has('coins')) { g.scale(Math.abs(Math.cos(t * 5 + i)) * 0.9 + 0.1, 1); g.beginPath(); g.arc(0, 0, w * 0.8, 0, 7); g.fillStyle = '#f4c430'; } else { g.beginPath(); g.rect(-w * (fx.has('cash') ? 1.3 : 0.6), -w * 0.5, w * (fx.has('cash') ? 2.6 : 1.2), w); g.fillStyle = fx.has('cash') ? '#7ccb80' : ['#e2324a', '#ffd34d', '#3a7ed2', '#4fa85c'][i % 4]; } g.fill(); g.lineWidth = W * 0.0022; g.strokeStyle = INK; g.stroke(); g.restore(); } }
  if (fx.has('speed')) { const r = rng(Math.floor(t * 12)); g.strokeStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = W * (0.62 + r() * 0.2); g.lineWidth = W * 0.004 * (0.5 + r()); g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * d, H * 0.45 + Math.sin(a) * d * 1.5); g.lineTo(W / 2 + Math.cos(a) * d * 2, H * 0.45 + Math.sin(a) * d * 3); g.stroke(); } }
}

function renderAt(t) {
  const { W, H, g } = st, B = st.tl.beats; let i = B.findIndex(b => t >= b.start && t < b.end); if (i < 0) i = t < B[0].start ? 0 : B.length - 1;
  if (i !== st.beatIdx) applyBeat(i);
  st.lt = t - B[i].start; st.dur = B[i].end - B[i].start; st.beatK = clamp(st.lt / st.dur, 0, 1);
  st.talking = st.tl.words.some(w => t >= w.s && t < w.e + 0.04);
  const shot = st.shots.find(s => st.lt >= s.a && st.lt < s.b) || st.shots[st.shots.length - 1];
  const cam = shotCam(shot, (st.lt - shot.a) / Math.max(0.1, shot.b - shot.a), t);
  // background at reduced size when the subject is close = cheap soft depth of field
  const q = cam.D < 2.3 ? 0.16 : cam.D < 3.3 ? 0.42 : 1;
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  if (q < 1) { const bw = Math.round(W * q), bh = Math.round(H * q); if (st.bg.width !== bw) { st.bg.width = bw; st.bg.height = bh; } scene(st.bgx, bw, bh, t, cam, 'bg'); g.drawImage(st.bg, 0, 0, W, H); } else scene(g, W, H, t, cam, 'bg');
  scene(g, W, H, t, cam, 'fg');
  const tint = TINT[st.beat.time]; if (tint) { g.fillStyle = tint; g.fillRect(0, 0, W, H); }
  if (st.fx.has('dark')) { g.fillStyle = 'rgba(8,6,24,.45)'; g.fillRect(0, 0, W, H); }
  weather(g, W, H, t);
  if (st.fx.has('sepia')) { g.globalCompositeOperation = 'color'; g.fillStyle = 'rgba(150,105,50,.7)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  g.drawImage(st.vig, 0, 0, W, H);
  if (st.fx.has('flash') && st.lt < 0.3) { g.fillStyle = `rgba(255,255,255,${0.9 * (1 - st.lt / 0.3)})`; g.fillRect(0, 0, W, H); }
  if (st.fx.has('redflash') && st.lt < 0.5) { g.fillStyle = `rgba(230,20,30,${0.55 * (1 - st.lt / 0.5)})`; g.fillRect(0, 0, W, H); }
  const s = W / 1080, OH = H / s; g.setTransform(s, 0, 0, s, 0, 0); overlay(g, t, OH, Math.round((OH - 1920) / 2)); g.setTransform(1, 0, 0, 1, 0, 0);
}

window.API = {
  async load(story, tl, quality) {
    Object.assign(st, { story, tl, sprites: story.sprites || {} }); let [W, H] = FORMATS[story.format] || FORMATS.iphone17pro; if (quality === 'draft') { W = Math.round(W / 4) * 2; H = Math.round(H / 4) * 2; }
    st.W = W; st.H = H; const c = document.createElement('canvas'); c.width = W; c.height = H; st.comp = c; st.g = c.getContext('2d', { willReadFrequently: true }); st.bg = document.createElement('canvas'); st.bgx = st.bg.getContext('2d', { willReadFrequently: true });
    await document.fonts.load('64px "Lilita One"'); await document.fonts.load('40px Cinzel');
    st.phrases = buildPhrases(tl.words);
    const v = document.createElement('canvas'); v.width = 300; v.height = Math.round(300 * H / W); const x = v.getContext('2d'); const gr = x.createRadialGradient(150, v.height * 0.45, 120, 150, v.height * 0.5, v.height * 0.62); gr.addColorStop(0, 'rgba(20,8,35,0)'); gr.addColorStop(1, 'rgba(20,8,35,.42)'); x.fillStyle = gr; x.fillRect(0, 0, 300, v.height); st.vig = v; return true;
  },
  frame(t) { renderAt(t); return st.comp.toDataURL('image/jpeg', 0.92); },
  preview(t) { renderAt(t); return st.comp.toDataURL('image/jpeg', 0.85); },
};
