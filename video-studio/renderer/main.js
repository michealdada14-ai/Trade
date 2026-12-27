// Director: turns story JSON + voice timeline into frames.
import * as THREE from 'three';
import { Character, resolveSpec } from './characters.js';
import { buildSet, drawScreen } from './sets.js';
import { makeProp } from './props.js';
import { rng } from './textures.js';

// OUT_W/OUT_H = virtual overlay space (1080 wide); REAL_* = pixels of the output video.
let OUT_W = 1080, OUT_H = 1920, REAL_W = 1080, REAL_H = 1920, SCALE = 1, TOP = 0;
let GL_W = 720, GL_H = 1280;
const FORMATS = { tiktok: [1080, 1920], iphone17pro: [1206, 2622] };

const state = {
  story: null, tl: null, school: null,
  renderer: null, scene: null, camera: null,
  sets: {}, chars: {}, extras: [], beatIdx: -1, beat: null,
  propObjs: [], tableObj: null, fx: null,
  comp: null, ctx: null, moneyHistory: [],
};

function setupRenderer(quality, format) {
  [REAL_W, REAL_H] = FORMATS[format] || FORMATS.iphone17pro;
  SCALE = REAL_W / 1080; OUT_H = Math.round(REAL_H / SCALE); TOP = Math.round((OUT_H - 1920) / 2);
  GL_W = quality === 'draft' ? 405 : 720; GL_H = Math.round(GL_W * REAL_H / REAL_W / 2) * 2;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.setSize(GL_W, GL_H, false);
  r.setPixelRatio(1);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(r.domElement);
  state.renderer = r;
  state.scene = new THREE.Scene();
  state.camera = new THREE.PerspectiveCamera(42, GL_W / GL_H, 0.1, 200);
  state.fill = new THREE.PointLight('#fff2e0', 14, 30, 1.2); state.scene.add(state.fill);
  const comp = document.createElement('canvas'); comp.width = REAL_W; comp.height = REAL_H;
  document.body.appendChild(comp);
  state.comp = comp; state.ctx = comp.getContext('2d');
}

function getSet(name, beat) {
  const night = beat.night ?? (name === 'street' || name === 'bedroom');
  const key = `${name}|${night ? 'n' : 'd'}`;
  if (!state.sets[key]) {
    const s = buildSet(name, { night, school: state.school, doorNumber: beat.doorNumber });
    s.group.visible = false; state.scene.add(s.group); state.sets[key] = s;
  }
  return state.sets[key];
}

function getChar(id) {
  if (!state.chars[id]) {
    const spec = state.story.cast[id] || {};
    const c = new Character(resolveSpec(id, spec, { color: state.school.color, crestLetter: state.school.letter, trim: state.school.trim }));
    c.root.visible = false; state.scene.add(c.root); state.chars[id] = c;
  }
  return state.chars[id];
}

const CROWD_FACES = { laugh: ['laugh', 'happy', 'smirk'], shock: ['shock', 'shock', 'worried'], happy: ['happy', 'smile', 'excited'], neutral: ['neutral', 'smile', 'neutral'], angry: ['angry', 'smirk'], sad: ['sad', 'worried'] };
const CROWD_POSE = { laugh: 'laugh', shock: 'shocked', happy: 'cheer', neutral: 'idle', angry: 'crossed', sad: 'sad' };

function parseActor(a) {
  if (typeof a === 'string') { const [id, face, pose] = a.split(':'); return { id, face: face || 'neutral', pose: pose || 'idle' }; }
  return { face: 'neutral', pose: 'idle', ...a };
}

function applyBeat(i) {
  const beat = state.story.beats[i];
  state.beat = beat; state.beatIdx = i;
  const tb = state.tl.beats[i];
  // hide everything
  Object.values(state.sets).forEach(s => s.group.visible = false);
  Object.values(state.chars).forEach(c => { c.root.visible = false; c.hold(null); });
  state.extras.forEach(c => c.root.visible = false);
  state.propObjs.forEach(p => p.parent && p.parent.remove(p)); state.propObjs = [];
  if (state.tableObj) { state.scene.remove(state.tableObj); state.tableObj = null; }

  const set = getSet(beat.set, beat); set.group.visible = true; state.set = set;
  state.scene.background = new THREE.Color(set.bg);
  state.scene.fog = new THREE.Fog(set.bg, 30, 70);
  const st = set.stage;
  const r = rng(i * 977 + 13);

  // actors
  const actors = (beat.actors || []).map(parseActor);
  const n = actors.length;
  const layout = { 1: [[0, 0]], 2: [[-1.7, 0], [1.7, 0]], 3: [[-3.1, 0.3], [0, 0], [3.1, 0.3]], 4: [[-4.2, 0.4], [-1.4, 0], [1.4, 0], [4.2, 0.4]] }[n] || actors.map((_, k) => [(k - (n - 1) / 2) * 2.6, 0]);
  state.actors = actors.map((a, k) => {
    const c = getChar(a.id);
    let p = a.pos ? (typeof a.pos === 'string' ? set.slots[a.pos] : a.pos) : layout[k];
    c.root.visible = true;
    c.root.position.set(st.x + p[0], 0, st.z + p[1]);
    let rot = a.rot !== undefined ? a.rot * Math.PI / 180 : (n === 2 ? (k === 0 ? 0.55 : -0.55) : n > 2 ? -p[0] * 0.06 : 0);
    if (a.facing) { // face another actor
      rot = null; a._faceTarget = a.facing;
    }
    c.root.rotation.y = rot ?? 0;
    c.setFace(a.face, false);
    const move = a.move ? new THREE.Vector3(st.x + a.move[0], 0, st.z + a.move[1]) : null;
    return { ...a, c, from: c.root.position.clone(), move };
  });
  state.actors.forEach(a => {
    if (a._faceTarget) {
      const o = state.actors.find(b => b.id === a._faceTarget);
      if (o) { const d = o.c.root.position.clone().sub(a.c.root.position); a.c.root.rotation.y = Math.atan2(d.x, d.z); }
    }
    if (a.move) { const d = a.move.clone().sub(a.from); if (d.length() > 0.01) a.c.root.rotation.y = Math.atan2(d.x, d.z); }
  });

  // crowd extras
  const crowdN = beat.crowd ? (typeof beat.crowd === 'number' ? beat.crowd : beat.crowd.n || 8) : 0;
  const mood = (beat.crowd && beat.crowd.mood) || beat.crowdMood || 'neutral';
  state.crowd = [];
  for (let k = 0; k < crowdN; k++) {
    if (!state.extras[k]) {
      const ex = state.story.extras || {};
      const c = new Character(resolveSpec('extra' + k, { skirt: k % 3 === 1, hair: undefined }, { color: state.school.color, crestLetter: state.school.letter, outfit: ex.outfit || 'uniform', trim: state.school.trim }));
      c.root.visible = false; state.scene.add(c.root); state.extras[k] = c;
    }
    const c = state.extras[k];
    const cz = set.crowd;
    const x = cz.x[0] + ((k + r() * 0.6) / crowdN) * (cz.x[1] - cz.x[0]);
    const z = cz.z[0] + r() * (cz.z[1] - cz.z[0]);
    c.root.position.set(st.x + x, 0, st.z + z);
    c.root.rotation.y = Math.atan2(-x * 0.4, 6) + (r() - 0.5) * 0.4;
    c.root.visible = true;
    const faces = CROWD_FACES[mood] || CROWD_FACES.neutral;
    c.setFace(faces[k % faces.length], false);
    state.crowd.push({ c, pose: CROWD_POSE[mood] || 'idle', phase: r() * 10 });
  }

  // props
  const props = beat.props || [];
  const needTable = props.some(p => p.at === 'table');
  if (needTable) { state.tableObj = makeProp('table'); state.tableObj.position.set(st.x, 0, st.z + 1.9); state.scene.add(state.tableObj); }
  props.forEach((p, k) => {
    const o = makeProp(p);
    o.userData.spec = p;
    if (p.at && p.at.startsWith && p.at.startsWith('hand:')) {
      const a = state.actors.find(x => x.id === p.at.slice(5));
      if (a) { a.c.hold(o); o.rotation.set(Math.PI / 2, 0, 0); o.scale.multiplyScalar(0.8); }
    } else if (p.at === 'table') {
      o.position.set(st.x + (p.x || 0), 2.48, st.z + 1.9); state.scene.add(o);
    } else if (Array.isArray(p.at)) {
      o.position.set(st.x + p.at[0], p.at[1], st.z + p.at[2]); state.scene.add(o);
    } else { // floor, in front of first actor
      o.position.set(st.x + (p.x ?? (k - (props.length - 1) / 2) * 1.6), 0, st.z + (p.z ?? 1.6)); state.scene.add(o);
    }
    if (p.rot) o.rotation.y = p.rot * Math.PI / 180;
    o.userData.base = o.position.clone();
    state.propObjs.push(o);
  });

  // fx
  state.fx = new Set(beat.fx || []);
  if (set.rain && beat.rain !== false) state.fx.add('rain');
  buildParticles();
  // camera plan
  state.shots = planShots(beat, tb);
}

// ---------------------------------------------------------------- particles
let rainMesh = null, confettiMesh = null;
function buildParticles() {
  if (!rainMesh) {
    const n = 1400, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6);
    const r = rng(99);
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 30, y = r() * 16, z = (r() - 0.3) * 24; pos.set([x, y, z, x + 0.05, y - 0.7, z], i * 6); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rainMesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#9fb4d8', transparent: true, opacity: 0.45 }));
    rainMesh.userData.base = pos.slice();
    state.scene.add(rainMesh);
  }
  if (!confettiMesh) {
    const n = 260; const geo = new THREE.PlaneGeometry(0.22, 0.14);
    confettiMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n);
    const r = rng(5); const col = new THREE.Color();
    confettiMesh.userData.seeds = [];
    for (let i = 0; i < n; i++) {
      col.set(['#f2c14e', '#ffe28a', '#ffffff', '#d9a630'][i % 4]); confettiMesh.setColorAt(i, col);
      confettiMesh.userData.seeds.push([(r() - 0.5) * 14, r() * 12, (r() - 0.5) * 8, r() * 6, 0.6 + r()]);
    }
    state.scene.add(confettiMesh);
  }
  rainMesh.visible = state.fx.has('rain');
  confettiMesh.visible = state.fx.has('confetti') || state.fx.has('coins');
}

function updateParticles(lt) {
  if (rainMesh.visible) {
    const p = rainMesh.geometry.attributes.position, b = rainMesh.userData.base;
    const cam = state.camera.position;
    for (let i = 0; i < p.count; i += 2) {
      let y = ((b[i * 3 + 1] - lt * 22) % 16 + 16) % 16;
      p.setXYZ(i, b[i * 3] + cam.x, y, b[i * 3 + 2] + cam.z - 12);
      p.setXYZ(i + 1, b[i * 3] + cam.x + 0.05, y - 0.7, b[i * 3 + 2] + cam.z - 12);
    }
    p.needsUpdate = true;
  }
  if (confettiMesh.visible) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1);
    const cam = state.camera.position, look = state.lookAt;
    state.fx.has('coins') ? confettiMesh.material.color.set('#ffd34d') : confettiMesh.material.color.set('#ffffff');
    confettiMesh.userData.seeds.forEach((sd, i) => {
      const y = 12 - ((sd[1] + lt * 3 * sd[4]) % 13);
      e.set(lt * 3 + sd[3], lt * 2 + sd[3], 0); q.setFromEuler(e);
      const v = new THREE.Vector3(look.x + sd[0], y, look.z + sd[2] + 2);
      m.compose(v, q, state.fx.has('coins') ? s.set(1.3, 1.3, 1.3) : s.set(1, 1, 1)); confettiMesh.setMatrixAt(i, m);
    });
    confettiMesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- camera
function actorById(id) { return state.actors.find(a => a.id === id); }
function headPos(a, y = 4.4) { const p = a.c.root.position.clone(); p.y = y * a.c.spec.height; return p; }
function fwd(a) { const r = a.c.root.rotation.y; return new THREE.Vector3(Math.sin(r), 0, Math.cos(r)); }

function shotFor(spec) {
  const [kind, arg] = spec.split(':');
  const set = state.set;
  const A = state.actors;
  const viewDir = (a, wFwd = 0.55) => fwd(a).multiplyScalar(wFwd).add(new THREE.Vector3(0, 0, 1 - wFwd)).normalize();
  const target = (arg && actorById(arg)) || A[0];
  switch (kind) {
    case 'wide': return { pos: new THREE.Vector3(...set.wide.pos).add(set.stage), look: new THREE.Vector3(...set.wide.look).add(set.stage), fov: 46 };
    case 'face': case 'close': case 'med': case 'low': case 'high': {
      if (!target) return shotFor('wide');
      const cfg = { face: [4.75, 5.0, 0.1, 40], close: [4.45, 6.4, 0.2, 42], med: [4.0, 9.8, 0.5, 42], low: [4.5, 7.2, -2.4, 44], high: [3.6, 7.5, 4.5, 44] }[kind];
      const look = headPos(target, cfg[0]);
      const d = viewDir(target);
      const pos = look.clone().add(d.multiplyScalar(cfg[1])); pos.y += cfg[2];
      const side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.35); pos.add(side);
      return { pos, look, fov: cfg[3] };
    }
    case 'two': case 'group': {
      const ids = arg ? arg.split(',') : A.map(a => a.id);
      const list = ids.map(actorById).filter(Boolean);
      if (!list.length) return shotFor('wide');
      const c = new THREE.Vector3(); list.forEach(a => c.add(a.c.root.position)); c.divideScalar(list.length);
      let spread = 0; list.forEach(a => spread = Math.max(spread, a.c.root.position.distanceTo(c)));
      const look = c.clone(); look.y = 3.6;
      const pos = look.clone().add(new THREE.Vector3(0, 0.5, 7 + spread * 2.1));
      return { pos, look, fov: 44 };
    }
    case 'ots': {
      const [a1, a2] = arg.split('>').map(actorById);
      if (!a1 || !a2) return shotFor('wide');
      const look = headPos(a2, 4.4);
      const from = headPos(a1, 4.6);
      const dir = look.clone().sub(from).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      const pos = from.clone().sub(dir.clone().multiplyScalar(4.0)).add(side.multiplyScalar(2.6)); pos.y += 0.7;
      return { pos, look, fov: 44 };
    }
    case 'prop': {
      const o = state.propObjs[+(arg || 0)];
      if (!o) return shotFor('wide');
      const p = new THREE.Vector3(); o.getWorldPosition(p);
      const sz = o.userData.top || 1;
      const look = p.clone(); look.y += sz * 0.45;
      const pos = look.clone().add(new THREE.Vector3(0.5, 1.4 + sz * 0.7, 3.6 + sz * 2.2));
      return { pos, look, fov: 40 };
    }
    case 'screen': {
      const s = set.screen ? set.screen.mesh.position : new THREE.Vector3(0, 8, -11);
      return { pos: new THREE.Vector3(s.x + 1, s.y - 1.5, s.z + 15), look: s.clone(), fov: 46 };
    }
    default: return shotFor('wide');
  }
}

function planShots(beat, tb) {
  const dur = tb.end - tb.start;
  let cams = beat.cam ? (Array.isArray(beat.cam) ? beat.cam : [beat.cam]) : null;
  if (!cams) {
    const A = state.actors;
    cams = A.length === 0 ? ['wide'] : A.length === 1 ? ['close:' + A[0].id] : ['two'];
  }
  // auto add a cut on long lines for pacing
  if (cams.length === 1 && dur > 3.4 && beat.autoCut !== false) {
    const c = cams[0]; const [k, a] = c.split(':');
    const alt = k === 'close' ? `med:${a}` : k === 'two' && state.actors[1] ? `close:${state.actors[1].id}` : k === 'wide' && state.actors[0] ? `close:${state.actors[0].id}` : k === 'prop' && state.actors[0] ? `close:${state.actors[0].id}` : k === 'med' ? `close:${a}` : null;
    if (alt) cams = [c, alt];
  }
  const shots = cams.map((c, i) => ({ spec: c, start: (i / cams.length) * dur, end: ((i + 1) / cams.length) * dur }));
  return shots;
}

function updateCamera(lt, T) {
  const shot = state.shots.find(s => lt >= s.start && lt < s.end) || state.shots[state.shots.length - 1];
  const s = shotFor(shot.spec);
  const k = (lt - shot.start) / Math.max(0.1, shot.end - shot.start);
  const push = state.beat.push ? 0.22 : 0.07;
  const dir = s.look.clone().sub(s.pos);
  const pos = s.pos.clone().add(dir.multiplyScalar(push * easeInOut(k)));
  // handheld
  const amp = state.fx.has('shake') && lt < 0.6 ? 0.25 * (1 - lt / 0.6) : 0.025;
  const fq = state.fx.has('shake') && lt < 0.6 ? 40 : 1.3;
  pos.x += Math.sin(T * fq) * amp; pos.y += Math.sin(T * fq * 1.3 + 1) * amp;
  state.camera.position.copy(pos);
  state.fill.position.copy(pos).add(new THREE.Vector3(0.5, 1.5, 0));
  state.fill.intensity = state.set.fill ?? 14;
  const hf = Math.atan(Math.tan(s.fov * Math.PI / 360) * 0.5625);
  state.camera.fov = 2 * Math.atan(Math.tan(hf) / state.camera.aspect) * 180 / Math.PI; state.camera.updateProjectionMatrix();
  state.camera.lookAt(s.look);
  state.lookAt = s.look;
}
const easeInOut = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

// ---------------------------------------------------------------- overlays
function fmtMoney(v) { return '$' + Math.round(v).toLocaleString('en-US'); }

function moneyAt(t) {
  let prev = null, cur = null, changeT = 0;
  for (let i = 0; i < state.story.beats.length; i++) {
    const b = state.story.beats[i], tb = state.tl.beats[i];
    if (tb.start > t) break;
    if (b.money !== undefined && b.money !== cur) { prev = cur; cur = b.money; changeT = tb.start + (b.moneyAt || 0.15) * (tb.end - tb.start); }
  }
  if (cur === null) return null;
  if (t < changeT) return { v: prev ?? cur, dir: 0, k: 0 };
  const k = Math.min(1, (t - changeT) / 0.9);
  const from = prev ?? cur;
  const v = from + (cur - from) * (1 - Math.pow(1 - k, 3));
  return { v, dir: Math.sign(cur - from), k };
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawMoney(g, t) {
  const m = moneyAt(t); if (!m) return;
  const txt = fmtMoney(m.v);
  g.font = '64px "Lilita One"';
  const w = g.measureText(txt).width + 56, x = 48, y = 130 + TOP, h = 92;
  const pulse = m.k < 1 && m.dir ? 1 + 0.08 * Math.sin(m.k * Math.PI) : 1;
  g.save(); g.translate(x, y); g.scale(pulse, pulse);
  roundRect(g, 0, 0, w, h, 22);
  g.fillStyle = 'rgba(20,14,8,0.78)'; g.fill();
  g.lineWidth = 5; g.strokeStyle = m.k < 1 && m.dir < 0 ? '#ff4a4a' : '#e8c25a'; g.stroke();
  g.fillStyle = m.k < 1 && m.dir < 0 ? '#ff6a6a' : m.k < 1 && m.dir > 0 ? '#7dff9a' : '#ffe08a';
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(txt, 28, h / 2 + 4);
  g.restore();
}

function project(v) {
  const p = v.clone().project(state.camera);
  return { x: (p.x * 0.5 + 0.5) * OUT_W, y: (-p.y * 0.5 + 0.5) * OUT_H, behind: p.z > 1 };
}

function drawPopups(g, lt, dur) {
  for (const pu of (state.beat.popups || [])) {
    const t0 = (pu.at ?? 0.2) * dur;
    if (lt < t0) continue;
    const k = Math.min(1, (lt - t0) / 0.18);
    let anchor = null;
    if (pu.target && pu.target.startsWith('prop')) {
      const o = state.propObjs[+(pu.target.slice(4) || 0)];
      if (o) { const p = new THREE.Vector3(); o.getWorldPosition(p); p.y += (o.userData.top || 1) * 0.6; anchor = project(p); }
    } else if (pu.target && actorById(pu.target)) {
      anchor = project(headPos(actorById(pu.target), 5.6));
    }
    const size0 = pu.size || 96; g.font = `${size0}px "Lilita One"`; const half = g.measureText(pu.text).width / 2 + 40;
    const x = anchor && !anchor.behind ? Math.max(half, Math.min(OUT_W - half, anchor.x)) : OUT_W / 2;
    const y = anchor && !anchor.behind ? Math.max(340 + TOP, anchor.y - 170) : OUT_H * 0.3;
    const col = { gold: ['#ffe08a', '#7a4a00'], red: ['#ff4d4d', '#4a0000'], green: ['#6dff8e', '#003a12'], white: ['#ffffff', '#222'] }[pu.color || 'gold'];
    const size = pu.size || 96;
    g.save();
    if (anchor && !anchor.behind && pu.line !== false) {
      g.strokeStyle = col[0]; g.globalAlpha = 0.85 * k; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, y + size * 0.35); g.lineTo(anchor.x, anchor.y); g.stroke();
      g.fillStyle = col[0]; g.beginPath(); g.arc(anchor.x, anchor.y, 9, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    const s = k < 1 ? 0.4 + 0.75 * k - 0.15 * Math.sin(k * Math.PI) : 1 + 0.03 * Math.sin(lt * 6);
    g.translate(x, y); g.scale(s, s);
    g.font = `${size}px "Lilita One"`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = size * 0.16; g.strokeStyle = col[1]; g.strokeText(pu.text, 0, 0);
    const grd = g.createLinearGradient(0, -size / 2, 0, size / 2); grd.addColorStop(0, '#fff'); grd.addColorStop(0.35, col[0]); grd.addColorStop(1, col[0]);
    g.fillStyle = grd; g.fillText(pu.text, 0, 0);
    g.restore();
  }
}

function currentWord(t) {
  const W = state.tl.words;
  let lo = 0, hi = W.length - 1, found = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (W[mid].s <= t) { found = mid; lo = mid + 1; } else hi = mid - 1; }
  if (found < 0) return null;
  const w = W[found];
  if (t > w.e + 0.35) return null;
  return w;
}

function drawCaption(g, t) {
  const w = currentWord(t); if (!w) return;
  const txt = w.w.toUpperCase().replace(/[.,!?;:"“”]/g, '');
  if (!txt) return;
  const k = Math.min(1, (t - w.s) / 0.09);
  const s = 0.75 + 0.25 * k + 0.08 * Math.sin(k * Math.PI);
  let size = 132;
  g.font = `${size}px "Lilita One"`;
  const mw = g.measureText(txt).width;
  if (mw > OUT_W - 120) { size *= (OUT_W - 120) / mw; g.font = `${size}px "Lilita One"`; }
  g.save(); g.translate(OUT_W / 2, OUT_H * 0.6); g.scale(s, s);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
  g.lineWidth = size * 0.2; g.strokeStyle = '#2b0f4a'; g.strokeText(txt, 0, 0);
  g.shadowColor = 'transparent';
  const isMoney = /\$|\d|thousand|million|billion|hundred|dollar/i.test(w.w);
  const grd = g.createLinearGradient(0, -size / 2, 0, size / 2);
  grd.addColorStop(0, isMoney ? '#d8ffe0' : '#fff7c2'); grd.addColorStop(0.45, isMoney ? '#5dff86' : '#ffd93b'); grd.addColorStop(1, isMoney ? '#22c25a' : '#ffb800');
  g.fillStyle = grd; g.fillText(txt, 0, 0);
  g.restore();
}

function drawLabel(g, lt) {
  const lab = state.beat.label; if (!lab) return;
  const a = Math.min(1, lt / 0.2);
  g.save(); g.globalAlpha = a;
  g.font = '72px "Lilita One"'; const w = g.measureText(lab).width + 80;
  roundRect(g, (OUT_W - w) / 2, 260 + TOP, w, 112, 56); g.fillStyle = 'rgba(10,6,20,0.82)'; g.fill();
  g.lineWidth = 5; g.strokeStyle = '#ffd93b'; g.stroke();
  g.fillStyle = '#ffd93b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, OUT_W / 2, 320 + TOP);
  g.restore();
}

function drawBubble(g, lt) {
  const b = state.beat.bubble; if (!b) return;
  const k = Math.min(1, lt / 0.2), s = 0.85 + 0.15 * k;
  g.save(); g.globalAlpha = k; g.translate(OUT_W / 2, 560 + TOP); g.scale(s, s);
  g.font = 'bold 68px sans-serif';
  const words = b.text.split(' '), lines = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > 800) { lines.push(line); line = w; } else line = test; }
  lines.push(line);
  const w = 940, h = lines.length * 82 + 165;
  roundRect(g, -w / 2, -h / 2, w, h, 40); g.fillStyle = 'rgba(18,20,26,0.95)'; g.fill();
  g.fillStyle = '#9aa3b5'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center';
  g.fillText(b.from || 'Unknown Number', 0, -h / 2 + 62);
  roundRect(g, -w / 2 + 35, -h / 2 + 95, w - 70, lines.length * 82 + 40, 34); g.fillStyle = '#2b6cf6'; g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 68px sans-serif'; g.textAlign = 'left';
  lines.forEach((l, i) => g.fillText(l, -w / 2 + 70, -h / 2 + 170 + i * 82));
  g.restore();
}

function drawHook(g, t) {
  const hook = state.story.hook; if (!hook) return;
  const until = state.story.hookSeconds || 4.5;
  if (t > until) return;
  const a = Math.min(1, t / 0.25, (until - t) / 0.4);
  g.save(); g.globalAlpha = Math.max(0, a);
  g.font = '68px "Lilita One"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = hook.split(' '), lines = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > OUT_W - 140) { lines.push(line); line = w; } else line = test; }
  lines.push(line);
  const lh = 80, h = lines.length * lh + 50, y0 = 270 + TOP;
  roundRect(g, 50, y0, OUT_W - 100, h, 28); g.fillStyle = 'rgba(255,255,255,0.94)'; g.fill();
  g.fillStyle = '#111';
  lines.forEach((l, i) => g.fillText(l, OUT_W / 2, y0 + 25 + lh / 2 + i * lh));
  g.restore();
}

function composite(t, lt, dur) {
  const g = state.ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(state.renderer.domElement, 0, 0, REAL_W, REAL_H);
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  // vignette
  const dark = state.fx.has('dark');
  const vg = g.createRadialGradient(OUT_W / 2, OUT_H / 2, OUT_H * 0.3, OUT_W / 2, OUT_H / 2, OUT_H * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, dark ? 'rgba(0,0,0,0.75)' : 'rgba(0,0,0,0.38)');
  g.fillStyle = vg; g.fillRect(0, 0, OUT_W, OUT_H);
  if (state.fx.has('redflash') && lt < 0.5) { g.fillStyle = `rgba(255,30,30,${0.35 * (1 - lt / 0.5)})`; g.fillRect(0, 0, OUT_W, OUT_H); }
  drawPopups(g, lt, dur);
  drawMoney(g, t);
  drawLabel(g, lt);
  drawHook(g, t);
  drawBubble(g, lt);
  drawCaption(g, t);
  if (state.fx.has('flash') && lt < 0.25) { g.fillStyle = `rgba(255,255,255,${1 - lt / 0.25})`; g.fillRect(0, 0, OUT_W, OUT_H); }
  // fade in/out of whole video
  const total = state.tl.duration;
  const fade = t < 0.3 ? 1 - t / 0.3 : t > total - 0.5 ? (t - (total - 0.5)) / 0.5 : 0;
  if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, OUT_W, OUT_H); }
}

// ---------------------------------------------------------------- frame
function renderAt(t) {
  const B = state.tl.beats;
  let i = B.findIndex(b => t >= b.start && t < b.end);
  if (i < 0) i = t < B[0].start ? 0 : B.length - 1;
  if (i !== state.beatIdx) applyBeat(i);
  const tb = B[i], lt = t - tb.start, dur = tb.end - tb.start;
  const beat = state.beat;
  const speakingWord = currentWord(t);
  for (const a of state.actors) {
    if (a.move) { const k = easeInOut(Math.min(1, lt / dur)); a.c.root.position.lerpVectors(a.from, a.move, k); }
    const talking = beat.speaker === a.id && speakingWord && t < speakingWord.e;
    a.c.setFace(a.face, talking && Math.sin(t * 26) > 0);
    a.c.pose(a.move ? (a.pose === 'run' ? 'run' : 'walk') : a.pose, lt, t);
  }
  for (const cr of state.crowd) cr.c.pose(cr.pose, lt + 1, t + cr.phase);
  state.propObjs.forEach((o, k) => {
    const sp = o.userData.spec;
    if (sp.spin) o.rotation.y = lt * sp.spin;
    if (sp.float && o.userData.base) o.position.y = o.userData.base.y + 1.2 + Math.sin(lt * 2) * 0.15;
  });
  if (state.set.screen && beat.screen) drawScreen(state.set.screen, beat.screen, lt, state.school);
  updateCamera(lt, t);
  updateParticles(lt);
  state.renderer.render(state.scene, state.camera);
  composite(t, lt, dur);
}

window.API = {
  async load(story, timeline, quality) {
    state.story = story; state.tl = timeline;
    state.school = { letter: 'W', color: '#14523f', name: 'WESTBROOK ACADEMY', trim: '#e8c25a', ...(story.school || {}) };
    setupRenderer(quality, story.format);
    await document.fonts.load('64px "Lilita One"'); await document.fonts.load('40px Cinzel');
    // prebuild all sets & cast so frame timing is stable
    for (const b of story.beats) getSet(b.set, b);
    for (const id of Object.keys(story.cast)) getChar(id);
    return true;
  },
  frame(t, type = 'image/jpeg', q = 0.9) { renderAt(t); return state.comp.toDataURL(type, q); },
  preview(t) { renderAt(t); return state.comp.toDataURL('image/jpeg', 0.85); },
};
window.API.debug = (t) => { renderAt(t); const c = state.camera; const top = new THREE.Vector3(0,5.9,0); const a = state.actors[0]; if (a) top.add(a.c.root.position).setY(5.9);
  return { pos: c.position.toArray().map(v=>+v.toFixed(2)), fov: c.fov, aspect: c.aspect, shots: state.shots.map(s=>s.spec), actor: a && a.c.root.position.toArray(), scale: a && a.c.root.scale.x, hairTopScreenY: top.clone().project(c).y, feet: a && a.c.root.position.clone().project(c).y }; };
