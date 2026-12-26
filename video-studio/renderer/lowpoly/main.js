// Low-poly 3D comedy renderer. Each story has a staging module: stories/<module>.js exporting { cast, build(kit), beats:[fn(c)] }.
import * as THREE from 'three';
import { Person, POSE, FACE, REST } from './people.js';
const st = { }, V = (a) => new THREE.Vector3(...a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); }; export const back = k => { k = clamp(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
function renderAt(t) {
  const B = st.tl.beats; let i = B.findIndex(b => t >= b.start && t < b.end); if (i < 0) i = B.length - 1;
  const tb = B[i], lt = t - tb.start, dur = tb.end - tb.start, words = st.tl.words.filter(w => w.s >= tb.start - 0.01 && w.s < tb.end);
  for (const id in st.people) st.people[id].root.visible = false; for (const o of st.kit.dyn) o.visible = false; for (const n in st.kit.sets) st.kit.sets[n].visible = false;
  const talking = words.some(w => t >= w.s && t < w.e + 0.03); let shake = 0, flash = 0;
  const c = {
    lt, dur, t, k: clamp(lt / dur), sets: st.kit, o: st.kit.o, talking, ease, back,
    at: (n) => { const q = words.filter(w => w.w.toLowerCase().replace(/[^a-z*']/g, '') === n)[0]; if (!q) console.error('no word', n, 'in beat', i + 1); return q ? q.s - tb.start : 0; },
    after: (n, d = 0.25) => clamp((lt - c.at(n)) / d),
    set: n => { st.kit.sets[n].visible = true; },
    put: (id, [x, z, ry = 0, y = 0], pose = POSE.stand, face = 'calm', o = {}) => { const p = st.people[id]; p.root.visible = true; p.root.position.set(x, y, z); p.root.rotation.set(o.rx || 0, ry, o.rz || 0); const f = { ...(typeof face === 'string' ? FACE[face] : face), ...(o.look ? { look: o.look } : {}) }; const q = { ...REST, ...pose }; const br = Math.sin(t * 2.3 + x * 3 + z) * 0.012; p.set({ ...q, lean: q.lean + br, head: [q.head[0] - br + (o.talk && talking ? Math.sin(t * 11) * 0.05 : 0), q.head[1], q.head[2]] }, f, t, !!o.talk && talking); p.root.scale.setScalar(o.s || 1); return p; },
    show: (n, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const o = st.kit.o[n]; if (!o) console.error('no prop', n); o.visible = true; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); return o; },
    hold: (n, id, side = 1, off = [0, -0.05, 0.02], rot = [0, 0, 0], s = 1) => { const o = st.kit.o[n]; o.visible = true; st.people[id].root.updateMatrixWorld(true); const h = st.people[id].arms[side][2]; const v = h.localToWorld(V(off)), q = h.getWorldQuaternion(new THREE.Quaternion()); o.position.copy(v); o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot))); o.scale.setScalar(s); },
    cam: (p, l, fov = 42, roll = 0) => { st.cam.position.set(...p); st.cam.fov = fov; st.cam.up.set(Math.sin(roll), Math.cos(roll), 0); st.cam.lookAt(...l); st.cam.updateProjectionMatrix(); },
    push: (p0, p1, l0, l1 = l0, fov = 42, k = ease(lt / dur), roll = 0) => c.cam(p0.map((v, j) => v + (p1[j] - v) * k), l0.map((v, j) => v + (l1[j] - v) * k), fov, roll),
    shake: a => { shake = Math.max(shake, a); }, flash: a => { flash = Math.max(flash, a); },
    light: (hemi, sun, key = '#fff4e2') => { st.hemi.intensity = hemi; st.sun.intensity = sun; st.sun.color.set(key); },
  };
  c.light(1.9, 2.1); st.story_.beats[i](c);
  if (shake) { st.cam.position.x += Math.sin(t * 73) * shake; st.cam.position.y += Math.sin(t * 91) * shake; }
  const f = st.cam.getWorldDirection(new THREE.Vector3()); st.sun.target.position.copy(st.cam.position).addScaledVector(f, 4).setY(0); const fl = f.clone().setY(0).normalize(); st.sun.position.copy(st.sun.target.position).addScaledVector(fl, -5.5).add(V([-fl.z * 2.2, 6.2, fl.x * 2.2])); st.sun.target.updateMatrixWorld();
  st.r.render(st.scene, st.cam); overlay(t, flash);
}
function overlay(t, flash) {
  const g = st.g, { W, H } = st; g.drawImage(st.r.domElement, 0, 0, W, H); g.drawImage(st.vig, 0, 0, W, H); if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, W, H); }
  const W2 = st.tl.words, i = W2.findIndex((w, j) => t >= w.s && t < Math.min(w.e + 0.35, W2[j + 1] ? W2[j + 1].s : 1e9)); if (i < 0) return;
  const w = W2[i], txt = w.w.replace(/["“”]/g, '').toUpperCase(), k = clamp((t - w.s) / 0.08), s = W / 1080 * (0.8 + 0.2 * back(k)); g.save(); g.translate(W / 2, H * 0.665); g.rotate(((i % 3) - 1) * 0.022); g.scale(s, s); let z = 122; g.font = `${z}px "Lilita One"`; const m = g.measureText(txt).width; if (m > 900) z *= 900 / m; g.font = `${z}px "Lilita One"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#0c0a10'; g.lineWidth = z * 0.3; g.strokeText(txt, 0, 6); g.fillStyle = '#fff'; g.fillText(txt, 0, 0); g.restore();
}
window.API = {
  async load(story, tl, quality) {
    let [W, H] = story.format === 'tiktok' ? [1080, 1920] : [1206, 2622]; if (quality === 'draft') { W = Math.round(W / 4) * 2; H = Math.round(H / 4) * 2; } Object.assign(st, { story, tl, W, H });
    st.story_ = await import(`./stories/${story.module}.js`); await document.fonts.load('64px "Lilita One"');
    const r = st.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); const q = quality === 'draft' ? 1 : 0.8; r.setSize(Math.round(W * q), Math.round(H * q), false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = st.scene = new THREE.Scene(); s.background = new THREE.Color('#2b2a30'); st.cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 80); st.hemi = new THREE.HemisphereLight('#ffffff', '#9a8f86', 1.7); s.add(st.hemi); const d = st.sun = new THREE.DirectionalLight('#fff4e2', 1.9); d.castShadow = true; d.shadow.mapSize.set(1536, 1536); Object.assign(d.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 20 }); d.shadow.bias = -0.0008; d.shadow.normalBias = 0.02; s.add(d, d.target);
    st.people = {}; for (const id in st.story_.cast) { const p = new Person(st.story_.cast[id]); st.people[id] = p; s.add(p.root); }
    st.kit = { sets: {}, o: {}, dyn: [] }; st.story_.build({ addSet: (n, g) => { st.kit.sets[n] = g; s.add(g); }, addProp: (n, o) => { st.kit.o[n] = o; st.kit.dyn.push(o); s.add(o); } });
    const c = st.comp = document.createElement('canvas'); c.width = W; c.height = H; st.g = c.getContext('2d', { willReadFrequently: true });
    const v = st.vig = document.createElement('canvas'); v.width = 200; v.height = Math.round(200 * H / W); const x = v.getContext('2d'), gr = x.createRadialGradient(100, v.height * 0.46, 70, 100, v.height * 0.48, v.height * 0.6); gr.addColorStop(0, 'rgba(10,8,20,0)'); gr.addColorStop(1, 'rgba(10,8,20,.42)'); x.fillStyle = gr; x.fillRect(0, 0, 200, v.height); return true;
  },
  frame(t) { renderAt(t); return st.comp.toDataURL('image/jpeg', 0.92); }, preview(t) { renderAt(t); return st.comp.toDataURL('image/jpeg', 0.85); },
};
