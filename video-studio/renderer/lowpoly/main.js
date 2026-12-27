// Low-poly 3D comedy renderer. Each story has a staging module: stories/<module>.js exporting { cast, build(kit), beats:[fn(c)] }.
import * as THREE from 'three';
import { Person, POSE, FACE, FACE0, REST } from './people.js';
import { recast } from './cast.js';
const st = { }, V = (a) => new THREE.Vector3(...a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); }; export const back = k => { k = clamp(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
// ---- springs: every joint and face value chases its target with a little overshoot, so nothing snaps or stops dead
const SPR = { lean: [3.6, 0.55], twist: [3.4, 0.55], side: [3.4, 0.5], head: [3.8, 0.5], aL: [4.2, 0.48], aR: [4.2, 0.48], lL: [6, 0.75], lR: [6, 0.75], hip: [5.5, 0.6], hL: [6, 0.8], hR: [6, 0.8], pt: [7, 0.9] };
const FSP = { mouth: [7, 0.6], curve: [6, 0.6], eye: [6, 0.42], squint: [7, 0.7], pupil: [6, 0.6], brow: [6, 0.42], tilt: [6, 0.5], low: [6, 0.8], skew: [5, 0.7], look: [9, 0.8], sweat: [30, 1], wob: [30, 1], nb: [30, 1], one: [5, 0.45] };
const flat = o => { const v = []; for (const k in o) Array.isArray(o[k]) ? v.push(...o[k]) : v.push(o[k]); return v; };
const chase = (S, key, target, T, dt, init) => { let s = S[key]; if (!s) { s = S[key] = {}; for (const k in T) { const a = [].concat(init && init[k] !== undefined ? init[k] : target[k]); s[k] = { x: a.slice(), v: a.map(() => 0), arr: Array.isArray(target[k]) }; } } const out = {}; for (const k in T) { const q = s[k], tg = [].concat(target[k]), [f, z] = T[k], w = 6.2832 * f; for (let i = 0; i < tg.length; i++) { if (q.x[i] === undefined) { q.x[i] = tg[i]; q.v[i] = 0; } if (dt) for (let n = 0; n < 2; n++) { const h = dt / 2; q.v[i] += (w * w * (tg[i] - q.x[i]) - 2 * z * w * q.v[i]) * h; q.x[i] += q.v[i] * h; } } out[k] = q.arr ? q.x.slice(0, tg.length) : q.x[0]; } return out; };
const VOW = { a: [1, 0.55], e: [0.7, 0.9], i: [0.6, 0.95], o: [0.95, 0.15], u: [0.6, 0.0], y: [0.6, 0.8] };
function speech(t) { // mouth shape from the letters being spoken, opened by how loud the voice is right now
  const tl = st.tl, w = tl.words.find(w => t >= w.s - 0.02 && t < w.e + 0.04), env = tl.env ? tl.env[Math.min(tl.env.length - 1, Math.round(t * 50))] : 0.7; if (!w) return { open: 0, wide: 0.5 };
  const L = w.w.toLowerCase().replace(/[^a-z]/g, '') || 'aa', c = L[Math.min(L.length - 1, Math.floor(clamp((t - w.s) / (w.e - w.s)) * L.length))]; if ('mbp'.includes(c)) return { open: 0, wide: 0.5 }; const v = VOW[c] || [0.35, 0.55]; return { open: v[0] * (0.35 + 0.75 * env), wide: v[1] };
}
function renderAt(t) {
  const B = st.tl.beats; let i = B.findIndex(b => t >= b.start && t < b.end); if (i < 0) i = B.length - 1;
  const tb = B[i], lt = t - tb.start, dur = tb.end - tb.start, words = st.tl.words.filter(w => w.s >= tb.start - 0.01 && w.s < tb.end);
  for (const id in st.people) st.people[id].root.visible = false; for (const o of st.kit.dyn) o.visible = false; for (const q of Object.values(st.people)) for (const g of Object.values(q.hh.userData)) g.visible = false;   // hats go on again each frame, see wear()
  for (const n in st.kit.sets) st.kit.sets[n].visible = false;
  const talking = words.some(w => t >= w.s && t < w.e + 0.03); let shake = 0, flash = 0;
  const DT = 1 / 45, back_ = Math.min(24, Math.floor(lt / DT)), S = {}; let cp = null, dry = true; // replay the last half second so springs carry the right momentum
  const c = {
    lt, dur, t, k: clamp(lt / dur), sets: st.kit, o: st.kit.o, talking, ease, back,
    at: (n, k = 0) => { const q = words.filter(w => w.w.toLowerCase().replace(/[^a-z*']/g, '') === n)[k]; if (!q) console.error('no word', n, k, 'in beat', i + 1); return q ? q.s - tb.start : 0; },
    after: (n, d = 0.25) => clamp((lt - c.at(n)) / d),
    set: n => { st.kit.sets[n].visible = true; },
    put: (id, [x, z, ry = 0, y = 0], pose = POSE.stand, face = 'calm', o = {}) => {
      const p = st.people[id], f = { ...FACE0, ...(typeof face === 'string' ? FACE[face] : face), ...(o.look ? { look: o.look } : {}) }, q = { ...REST, ...pose }, T = c.t, sd = x * 3.1 + z * 1.7, tk = o.talk && talkAt(T), env = tk && st.tl.env ? st.tl.env[Math.min(st.tl.env.length - 1, Math.round(T * 50))] : 0;
      // life: breathing, weight shift, small glances; talking adds nods and a hand beat on loud syllables
      const br = Math.sin(T * 2.1 + sd) * 0.014, sh = Math.sin(T * 0.9 + sd * 2) * 0.02, gl = Math.sin(Math.floor(T * 0.8 + sd) * 12.9) * 0.18, lk = f.look[0] || f.look[1] ? f.look : [gl * 0.7, gl * 0.25];
      const tg = { ...q, aL: [...q.aL, 0].slice(0, 4), aR: [...q.aR, 0].slice(0, 4), lean: q.lean + br + env * 0.05, side: q.side + sh, head: [q.head[0] - br + env * 0.14 - 0.03, q.head[1] + sh, q.head[2] + sh * 0.8 + (tk ? Math.sin(T * 5.3) * 0.05 : 0)] };
      const init = { ...tg, lean: tg.lean - 0.16, side: tg.side + 0.05, head: [tg.head[0] + 0.2, tg.head[1] * 0.75, tg.head[2]], aL: tg.aL.map((v, i) => v * 0.72 + REST.aL[i] * 0.28), aR: tg.aR.map((v, i) => v * 0.72 + REST.aR[i] * 0.28) };
      const P_ = chase(S, id, tg, SPR, S[id] ? DT : 0, init), F_ = chase(S, 'f' + id, { ...f, look: lk }, FSP, S['f' + id] ? DT : 0, { ...f, eye: f.eye * 0.86, brow: f.brow - 0.02 });
      const m = chase(S, 'l' + id, { a: [P_.head[0] + P_.lean, P_.head[2] + P_.side + ry] }, { a: [2.6, 0.28] }, S['l' + id] ? DT : 0), lag = [clamp((m.a[0] - P_.head[0] - P_.lean) * 1.3, -0.6, 0.6), clamp((m.a[1] - P_.head[2] - P_.side - ry) * 1.3, -0.6, 0.6)];
      if (dry) return p; p.root.visible = true; p.root.position.set(x, y, z); p.root.rotation.set(o.rx || 0, ry, o.rz || 0); p.root.scale.setScalar(o.s || 1); p.set(P_, F_, T, tk ? speech(T) : null, lag); return p; },
    show: (n, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const o = st.kit.o[n]; if (!o) console.error('no prop', n); o.visible = true; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); return o; },
    hold: (n, id, side = 1, off = [0, -0.05, 0.02], rot = [0, 0, 0], s = 1) => { if (dry) return; const o = st.kit.o[n]; o.visible = true; st.people[id].root.updateMatrixWorld(true); const h = st.people[id].arms[side][2]; const v = h.localToWorld(V(off)), q = h.getWorldQuaternion(new THREE.Quaternion()); o.position.copy(v); o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))); o.scale.setScalar(s); },
    cam: (p, l, fov = 42, roll = 0) => { if (dry) { cp_ = p; return; } st.cam.position.set(...p); c.focus = Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]); st.cam.fov = fov; st.cam.up.set(Math.sin(roll), Math.cos(roll), 0); st.cam.lookAt(...l); st.cam.updateProjectionMatrix(); },
    push: (p0, p1, l0, l1 = l0, fov = 42, k = ease(lt / dur), roll = 0) => c.cam(p0.map((v, j) => v + (p1[j] - v) * k), l0.map((v, j) => v + (l1[j] - v) * k), fov, roll),
    shake: a => { shake = Math.max(shake, a); }, flash: a => { flash = Math.max(flash, a); },
    light: (hemi, sun, key = '#fff4e2', sky = '#dfeaff', ground = '#b08a6a', rim = 1.5, fill = 0) => { st.fill.intensity = fill; st.hemi.intensity = hemi; st.sun.intensity = sun; st.sun.color.set(key); st.hemi.color.set(sky); st.hemi.groundColor.set(ground); st.rim.intensity = rim; },
  };
  const talkAt = T => words.some(w => T >= w.s && T < w.e + 0.03); let cp_ = null;
  for (let n = back_; n > 0; n--) { c.lt = lt - n * DT; c.t = t - n * DT; c.k = clamp(c.lt / dur); c.talking = talkAt(c.t); cp_ = null; st.scenes[i](c); if (cp && cp_ && Math.hypot(cp[0] - cp_[0], cp[1] - cp_[1], cp[2] - cp_[2]) > 0.5) for (const k in S) delete S[k]; cp = cp_; } // a cut restarts the motion
  for (const id in st.people) st.people[id].root.visible = false; for (const o of st.kit.dyn) o.visible = false; for (const n in st.kit.sets) st.kit.sets[n].visible = false;
  c.lt = lt; c.t = t; c.k = clamp(lt / dur); c.talking = talking; shake = flash = 0;
  dry = 'probe'; cp_ = null; const Sv = structuredClone(S); st.scenes[i](c); if (cp && cp_ && Math.hypot(cp[0] - cp_[0], cp[1] - cp_[1], cp[2] - cp_[2]) > 0.5) for (const k in S) delete S[k]; else { for (const k in S) delete S[k]; Object.assign(S, Sv); }
  for (const o of st.kit.dyn) o.visible = false; dry = false; shake = flash = 0; c.light(1.25, 2.5); st.scenes[i](c);
  st.cam.position.x += Math.sin(t * 0.83) * 0.006 + Math.sin(t * 2.1) * 0.003; st.cam.position.y += Math.sin(t * 1.07 + 1) * 0.006; st.cam.rotation.z += Math.sin(t * 0.7) * 0.0035;
  if (shake) { st.cam.position.x += Math.sin(t * 73) * shake; st.cam.position.y += Math.sin(t * 91) * shake; }
  const f = st.cam.getWorldDirection(new THREE.Vector3()); st.sun.target.position.copy(st.cam.position).addScaledVector(f, 4).setY(0); const fl = f.clone().setY(0).normalize(); st.sun.position.copy(st.sun.target.position).addScaledVector(fl, -5.5).add(V([-fl.z * 2.2, 6.2, fl.x * 2.2])); st.sun.target.updateMatrixWorld(); st.rim.position.copy(st.sun.target.position).addScaledVector(fl, 5).add(V([fl.z * 3.5, 4.5, -fl.x * 3.5])); st.rim.target.position.copy(st.sun.target.position); st.rim.target.updateMatrixWorld();
  st.fill.position.copy(st.cam.position).y += 0.4; st.fill.target.position.copy(st.cam.position).addScaledVector(f, 4); st.fill.target.updateMatrixWorld();
  if (st.story.look === 'dusk') { // the background out of focus: drawn small and blurred, then the people sharp on top
    const r = st.r, cv = r.domElement, s = 0.36, w = Math.round(cv.width * s), h = Math.round(cv.height * s), far = st.cam.far, foc = (c.focus || 3) + 1.15;
    r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); r.render(st.scene, st.cam); const b = st.soft; b.width = w; b.height = h; const bg = b.getContext('2d'); bg.filter = `blur(${(w / 150).toFixed(1)}px)`; bg.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h);
    r.setViewport(0, 0, cv.width, cv.height); r.setScissorTest(false); const bk = st.scene.background; st.scene.background = null; r.setClearColor(0, 0); st.cam.far = foc; st.cam.updateProjectionMatrix(); r.shadowMap.autoUpdate = false; r.render(st.scene, st.cam); r.shadowMap.autoUpdate = true; st.scene.background = bk; st.cam.far = far; st.cam.updateProjectionMatrix();
    st.g.drawImage(b, 0, 0, st.W, st.H);
  } else st.r.render(st.scene, st.cam);
  overlay(t, flash);
}
function overlay(t, flash) {
  const g = st.g, { W, H } = st; g.drawImage(st.r.domElement, 0, 0, W, H); g.drawImage(st.vig, 0, 0, W, H); { g.globalCompositeOperation = 'soft-light'; g.fillStyle = st.story.look === 'dusk' ? 'rgba(150,90,170,.12)' : 'rgba(255,190,120,.10)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; } if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, W, H); }
  if (t > st.tl.words[st.tl.words.length - 1].e + 0.2) return followCard(g);   // ask for the follow once the story is over
  const W2 = st.tl.words, i = W2.findIndex((w, j) => t >= w.s && t < Math.min(w.e + 0.35, W2[j + 1] ? W2[j + 1].s : 1e9)); if (i < 0) return;
  if (st.story.look === 'dusk') return phrase(g, t);
  const w = W2[i], txt = w.w.replace(/["“”]/g, '').toUpperCase(), k = clamp((t - w.s) / 0.08), s = W / 1080 * (0.8 + 0.2 * back(k)); const hot = st.story.hot && st.story.hot.includes(w.w.toLowerCase().replace(/[^a-z*']/g, '')); g.save(); g.translate(W / 2, H * (st.story.hot ? 0.615 : 0.665)); if (!st.story.hot) g.rotate(((i % 3) - 1) * 0.022); g.scale(s, s); let z = 122; g.font = `${z}px "Lilita One"`; const m = g.measureText(txt).width; if (m > 900) z *= 900 / m; g.font = `${z}px "Lilita One"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#0c0a10'; g.lineWidth = z * 0.3; g.strokeText(txt, 0, 6); g.fillStyle = hot ? '#d8ff3e' : '#fff'; g.fillText(txt, 0, 0); g.restore();
}
function followCard(g) {
  const { W, H } = st, s = W / 1080; g.save(); g.translate(W / 2, H * 0.64); g.scale(s, s); g.font = '74px "Lilita One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#0c0a10'; g.lineWidth = 22; g.strokeText('FOLLOW FOR THE NEXT ONE', 0, 5); g.fillStyle = '#d8ff3e'; g.fillText('FOLLOW FOR THE NEXT ONE', 0, 0); g.restore();
}
// two or three words at a time, as they are said: white, yellow for the punch words, red when swearing
function phrase(g, t) {
  const L = st.tl.words, { W, H } = st, key = w => w.w.toLowerCase().replace(/[^a-z*']/g, '');
  if (!st.ph) { st.ph = []; let p = []; const B = st.tl.beats.map(b => b.start); L.forEach((w, i) => { p.push(w); const n = L[i + 1], len = p.reduce((a, q) => a + q.w.length + 1, 0); if (!n || /[.,!?:;…"”]$/.test(w.w) || n.s - w.e > 0.25 || p.length > 2 || len + n.w.length > 17 || B.some(b => b > w.s && b <= n.s + 0.01)) { st.ph.push({ s: p[0].s, e: n ? Math.min(n.s, w.e + 0.5) : w.e + 0.5, txt: p.map(q => q.w).join(' ').replace(/["“”]/g, ''), c: p.some(q => q.w.includes('*')) ? '#ff5470' : p.some(q => (st.story.hot || []).includes(key(q))) ? '#ffcf3f' : '#ffffff' }); p = []; } }); }
  const q = st.ph.find(p => t >= p.s && t < p.e); if (!q) return; const k = clamp((t - q.s) / 0.1), s = W / 1080 * (0.88 + 0.12 * back(k)), txt = q.txt.replace(/\b[A-Z*]{2,}\b/g, m => m.includes('*') ? m.toLowerCase() : m);
  g.save(); g.translate(W / 2, H * 0.655); g.scale(s, s); let z = 78; g.font = `${z}px "Poppins"`; const m = g.measureText(txt).width; if (m > 930) { z *= 930 / m; g.font = `${z}px "Poppins"`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#120d1e'; g.lineWidth = z * 0.28; g.strokeText(txt, 0, 4); g.fillStyle = q.c; g.fillText(txt, 0, 0); g.restore();
}
window.API = {
  async load(story, tl, quality) {
    let [W, H] = story.format === 'tiktok' ? [1080, 1920] : [1206, 2622]; if (quality === 'draft') { W = Math.round(W / 4) * 2; H = Math.round(H / 4) * 2; } Object.assign(st, { story, tl, W, H });
    st.story_ = await import(`./stories/${story.module}.js`); st.scenes = story.stills ? st.story_.stills.map(x => x[1]) : st.story_.beats;   /* stills: one test picture of every place and new thing */ await document.fonts.load('64px "Lilita One"'); await document.fonts.load('64px "Poppins"'); st.soft = document.createElement('canvas'); st.ph = null;
    const r = st.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: story.look === 'dusk' }); const q = quality === 'draft' ? 1 : 0.8; r.setSize(Math.round(W * q), Math.round(H * q), false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = st.scene = new THREE.Scene(); s.background = new THREE.Color('#2b2a30'); st.cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 80); st.hemi = new THREE.HemisphereLight('#dfeaff', '#b08a6a', 1.25); s.add(st.hemi); st.fill = new THREE.DirectionalLight('#fff0dc', 0); s.add(st.fill, st.fill.target);   /* soft light from the camera, so faces keep their colour in shadow */ const d = st.sun = new THREE.DirectionalLight('#fff4e2', 1.9); d.castShadow = true; d.shadow.mapSize.set(1536, 1536); Object.assign(d.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 20 }); d.shadow.bias = -0.0008; d.shadow.normalBias = 0.02; s.add(d, d.target); const rm = st.rim = new THREE.DirectionalLight('#bfe0ff', 1.5); s.add(rm, rm.target); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.06;
    st.people = {}; for (const id in st.story_.cast) { const p = new Person(recast(id, st.story_.cast[id], story.lead)); st.people[id] = p; s.add(p.root); }
    st.kit = { sets: {}, o: {}, dyn: [] }; st.story_.build({ addSet: (n, g) => { st.kit.sets[n] = g; s.add(g); }, addProp: (n, o) => { st.kit.o[n] = o; st.kit.dyn.push(o); s.add(o); } });
    const c = st.comp = document.createElement('canvas'); c.width = W; c.height = H; st.g = c.getContext('2d', { willReadFrequently: true });
    const v = st.vig = document.createElement('canvas'); v.width = 200; v.height = Math.round(200 * H / W); const x = v.getContext('2d'), gr = x.createRadialGradient(100, v.height * 0.46, 70, 100, v.height * 0.48, v.height * 0.6); gr.addColorStop(0, 'rgba(10,8,20,0)'); gr.addColorStop(1, 'rgba(24,10,40,.36)'); x.fillStyle = gr; x.fillRect(0, 0, 200, v.height); return true;
  },
  frame(t) { renderAt(t); return st.comp.toDataURL('image/jpeg', 0.92); }, preview(t) { renderAt(t); return st.comp.toDataURL('image/jpeg', 0.85); },
};
