import { P, F, FF, H, PI, S, C, clamp, walk, blend, tweak, box, group, sign, at, room, mesh, THREE, on, close, tight, waist, full, fit, cuts, SIT, sit, crowd, extras, addTears, tears, wear, table, plant, pane, picture, door, clock, setClock, cyl, ball, glow, shelf } from '../stage.js';
const ben = { skin: '#f7d9bf', hair: '#6b3f1d', style: 'short', eyes: '#4a7a4a', brow: '#6b3f1d' };
export const cast = {
  ben: { ...ben, top: '#7fd0c0', shorts: 1, pants: '#3b3f55' }, benT: { ...ben, top: '#ffffff', shorts: 1, pants: '#3b3f55' }, big: { skin: '#8a5636', top: '#e2574c', shorts: 1, pants: '#23222b', beard: 1, hair: '#1d1612' },
  girl: { skin: '#e2ad80', hair: '#1d1612', style: 'pony', top: '#d9658f', pants: '#23222b', lips: '#c23b4e' }, man: { skin: '#f0c8a4', hair: '#c9c4ba', style: 'short', top: '#23407a', long: 1, open: '#ffffff', tie: '#e0a030', pants: '#3b3f55', glasses: 1 },
  press: { skin: '#f3cfae', hair: '#d1542a', style: 'bob', top: '#6b2f8a', long: 1, open: '#f7efe0', skirt: '#23222b', lips: '#c2182e', glasses: 1 }, ...extras('g', 10, { all: { shorts: 1, skirt: undefined, long: 0 } }), fan1: { skin: '#e2ad80', hair: '#e3bd63', style: 'bun', top: '#ffffff', pants: '#4a6fa5', lips: '#c23b4e' }, fan2: { skin: '#5f3a26', hair: '#120d0b', style: 'curly', top: '#ffffff', pants: '#4a4d5c' },
};
const plate = (r, c, x) => { const g = cyl(r, 0.07, c, x, 0, 0), i = cyl(r * 0.35, 0.09, '#c9ced6', x, 0, 0); g.rotation.z = i.rotation.z = PI / 2; return [g, i]; };
const barbell = (c = '#c9253a', c2 = '#23222b') => { const b = cyl(0.022, 1.9, '#c9ced6'); b.rotation.z = PI / 2; return group(b, ...[-1, 1].flatMap(s => [...plate(0.24, c, s * 0.62), ...plate(0.2, c2, s * 0.72)])); };
const bench = (c = '#23222b') => group(box(0.36, 0.12, 1.35, c, 0, 0.42, 0), box(0.08, 0.36, 0.08, '#8d99a6', 0, 0.18, 0.5), box(0.08, 0.36, 0.08, '#8d99a6', 0, 0.18, -0.5), box(0.5, 0.05, 0.08, '#8d99a6', 0, 0.03, 0.5), box(0.5, 0.05, 0.08, '#8d99a6', 0, 0.03, -0.5), box(0.05, 1.05, 0.05, '#8d99a6', 0.42, 0.52, -0.62), box(0.05, 1.05, 0.05, '#8d99a6', -0.42, 0.52, -0.62));
export function build(k) {
  const g = room({ x0: -4.4, x1: 4.4, z0: -4, z1: 4.6, h: 3.4, wall: '#3b4256', stripe: '#e2574c', floor: '#5a6070' });
  g.add(at(sign(['NO PAIN', 'NO GAIN'], 2.1, 1.0, '#e2574c', '#ffffff'), 0, 2.45, -3.95), at(bench(), 0, 0, 0), at(plant(1.3, '#e2574c'), 2.9, 0, -3.4)); for (let i = 0; i < 3; i++) g.add(at(group(box(1.1, 0.06, 0.4, '#23222b', 0, 0.4, 0), box(1.1, 0.06, 0.4, '#23222b', 0, 0.85, 0), ...[0, 1, 2, 3].flatMap(j => [0.5, 0.95].map(y => { const b = cyl(0.07, 0.26, ['#4c9ed9', '#ffd34d', '#3fa07a', '#e2574c'][j], -0.4 + j * 0.27, y, 0); b.rotation.x = PI / 2; return b; }))), -2.6 + i * 2.6, 0, -3.6)); k.addSet('gym', g);
  const z = room({ x0: -4.4, x1: 4.4, z0: -6.5, z1: 5.5, h: 3.6, wall: '#5a4a6a', stripe: '#b08ad0', floor: '#6a6078' }); for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) z.add(at(bench('#4a3a5a'), (q - 1) * 1.55, 0, 1.6 - r * 2.0)); z.add(at(sign(['BREATHE'], 2.2, 0.55, '#8a5fb0', '#ffe9b8'), 0, 2.7, -6.45)); k.addSet('class', z);
  const w = room({ x0: -2.6, x1: 2.6, z0: -2.4, z1: 4.4, h: 3, wall: '#f4e4d0', stripe: '#e2574c', floor: '#c9a87a' }); w.add(at(sign(['STILLNESS', 'WITH BEN', '$80 / MONTH'], 1.7, 1.15, '#23303f', '#ffd34d'), 0, 2.05, -2.36), at(door('#5a7f8f'), 1.7, 0, -2.36), at(plant(1.2), -1.7, 0, -1.9)); k.addSet('front', w);
  k.addProp('bar', barbell()); k.addProp('bar2', barbell('#4c9ed9')); for (let i = 0; i < 11; i++) k.addProp('b' + i, barbell(['#e2574c', '#3fa07a', '#ffd34d', '#4c9ed9'][i % 4])); k.addProp('bn2', bench());
  for (let i = 0; i < 5; i++) k.addProp('cd' + i, group(cyl(0.05, 0.16, '#fff6e0', 0, 0.08, 0), mesh(new THREE.ConeGeometry(0.028, 0.08, 10), '#ffb03a', 0, 0.21, 0, { emissive: '#ffb03a', emissiveIntensity: 1.6 })));
  k.addProp('pad', group(box(0.2, 0.27, 0.02, '#ffe27a', 0, 0, 0), box(0.2, 0.03, 0.03, '#c9253a', 0, 0.13, 0))); k.addProp('pen', box(0.015, 0.16, 0.015, '#23222b', 0, 0, 0)); k.addProp('lbl1', at(sign(['PLEASE', 'HELP ME'], 0.34, 0.24, '#ffffff', '#c9253a'), 0, 0, 0)); k.addProp('lbl2', at(sign(['PLEASE', 'HELP ME'], 0.34, 0.24, '#ffffff', '#c9253a'), 0, 0, 0)); k.addProp('clk', clock(0.3)); addTears(k);
}
// lying on a bench centred at x,z, head at the back. The bar rests on the chest at up=0 and at arm's length at up=1
const BY = 0.6, lieP = (up, o = {}) => tweak(P.stand, { lL: [-0.35, 1.35], lR: [-0.35, 1.35], aL: [0.25 - up * 1.8, 0.62 - up * 0.42, -1.5 + up * 1.35], aR: [0.25 - up * 1.8, -0.62 + up * 0.42, -1.5 + up * 1.35], hL: 0.9, hR: 0.9, ...o });
const lie = (c, id, x, z, face, { up = 0, bar = 'bar', sh = 0, ...o } = {}) => { const q = c.put(id, [x, z + 0.95, 0, BY], lieP(up, o.p), face, { rx: -PI / 2, talk: o.talk }); c.show(bar, x + S(c.t * 40) * sh, BY + 0.2 + up * 0.4, z - 0.17 - up * 0.24, 0, 0, S(c.t * 33) * sh * 2); return q; };
// looking down at the face of someone lying at x,z
const faceCam = (c, x, z, d = [1.25, 1.05], o = {}) => c.push([x + (o.s || 0), BY + d[0], z - 0.72 + d[0] * 0.62], [x + (o.s || 0), BY + d[1], z - 0.72 + d[1] * 0.62], [x, BY + 0.08, z - 0.62 + (o.lz || 0)], undefined, o.fov || 46);
const side = (c, x, z, d = 2.6, o = {}) => c.push([x + d, 1.5, z + 1.5], [x + d * 0.92, 1.45, z + 1.4], [x, 0.85, z - 0.25], undefined, o.fov || 48);
const strain = { ...F.panic, squint: 0.75, tilt: 0.3 };
export const beats = [
  // beat 1
  c => { c.set('gym'); const h = c.at('help') - 0.1; lie(c, 'ben', 0, 0, c.lt < h ? { ...FF.fakeSmile } : { ...F.panic }, { sh: 0.004 }); faceCam(c, 0, 0, [1.5, 1.05]); },
  // beat 2
  c => { c.set('gym'); const b = [-1.4, 1.2, 0.0], q = c.at('look') - 0.2; c.put('ben', b, c.lt < q ? walk(c.t, 0.5) : tweak(P.hips, { twist: S(c.t * 2) * 0.1 }), c.lt < q ? FF.unsure : 'smug'); full(c, b, 1.62, { d: [3.2, 2.5], drop: 0.4 }); },
  // beat 3
  c => { c.set('gym'); c.show('bn2', -1.1, 0, 0); const u = 0.5 + 0.5 * S(c.t * 4), w = c.at('same') - 0.1; lie(c, 'big', 0, 0, { ...F.calm, squint: 0.7 }, { up: u }); if (c.lt < w) { c.put('ben', [-0.75, 0.9, 1.9], tweak(P.stand, { aL: [-1.2, 0.1, -2.1], hL: 0.5, head: [0.15, 0.2, 0] }), { ...FF.unsure, look: [0.6, -0.3] }); c.push([-0.2, 2.1, 4.2], [-0.2, 2.0, 3.8], [-0.35, 1.0, 0.2], undefined, 46); } else { lie(c, 'ben', -1.1, 0, { ...F.smug, look: [0.9, 0] }, { up: u, bar: 'bar2' }); c.push([-0.55, 2.8, 2.9], [-0.55, 2.7, 2.7], [-0.55, 0.65, -0.1], undefined, 48); } },
  // beat 4
  c => { c.set('gym'); const d = c.at('down') + 0.1, n = c.at('does') - 0.1, u = c.lt < d ? 1 - c.ease(c.lt / d) : c.lt > n ? Math.max(0, S((c.lt - n) * 5) * 0.12) : 0; lie(c, 'ben', 0, 0, c.lt < d ? { ...F.smug } : strain, { up: u, sh: c.lt > n ? 0.01 : 0 }); if (c.lt > d && c.lt < d + 0.25) c.shake(0.05); side(c, 0, 0, 2.0, { fov: 46 }); },
  // beat 5
  c => { c.set('gym'); lie(c, 'ben', 0, 0, { ...F.stare, sweat: 1 }); c.push([0, 2.7, 1.0], [0, 2.5, 0.9], [0, 0.6, -0.1], undefined, 44); },
  // beat 6
  c => { c.set('gym'); const o = c.at('are') - 0.1; lie(c, 'ben', 0, 0, { ...F.panic, look: [-0.7, 0.3] }); const x = -1.6 + c.ease(c.lt / 1.1) * 0.95; c.put('girl', [x, -0.35, c.lt < 1.1 ? PI / 2 : 0.9], c.lt < 1.1 ? walk(c.t, 0.6) : tweak(P.hips, { lean: 0.3 }), c.lt < o ? 'calm' : { ...F.sad, eye: 1.1, brow: 0.03 }, { talk: c.lt > o }); c.push([-0.1, 1.95, 3.5], [-0.15, 1.85, 3.1], [-0.3, 1.1, -0.2], undefined, 46); },
  // beat 7
  c => { c.set('gym'); const s = c.at('yeah') - 0.1; lie(c, 'ben', 0, 0, c.lt < s ? { ...F.panic, look: [-0.6, 0] } : { ...FF.fakeSmile, look: [-0.6, 0] }, { talk: c.lt > s, p: { head: [0, -0.2, 0] } }); faceCam(c, 0, 0, [1.12, 0.95], { fov: 42 }); },
  // beat 8
  c => { c.set('gym'); const u = c.at('under') - 0.1; lie(c, 'ben', 0, 0, { ...FF.fakeSmile, wob: 1 }, { sh: 0.012 }); c.lt < u ? faceCam(c, 0, 0, [1.05, 0.98], { fov: 42 }) : c.push([0, 2.35, 1.3], [0, 2.3, 1.2], [0, 0.65, -0.3], undefined, 50); },
  // beat 9
  c => { c.set('gym'); const s = c.at('shuts') - 0.1; lie(c, 'ben', 0, 0, c.lt < s ? { ...F.sad, sweat: 1, eye: 1.1 } : { ...FF.asleep, curve: 0.3, sweat: 1 }); c.show('clk', 0, 1.6, -3.9); setClock(c.o.clk, 9 + c.k * 1.6); c.lt < c.at('he') ? c.push([0, 1.7, 2.2], [0, 1.75, 1.6], [0, 1.6, -3.9], undefined, 44) : faceCam(c, 0, 0, [1.2, 1.0]); },
  // beat 10
  c => { c.set('gym'); const b = c.at('bro') - 0.15, a = [0, -1.0, 0]; lie(c, 'ben', 0, 0, { ...FF.asleep, sweat: 1 }); c.put('big', [-0.05, -1.15, 0], c.lt < b ? tweak(P.crossed, { lean: 0.22, head: [0.2, 0, 0.1] }) : tweak(P.stand, { lean: 0.3, aR: [-1.2, -0.3, -1.0], hR: 0.1, head: [0.15, 0, -0.1] }), c.lt < b ? { ...F.stare, skew: 0.5 } : { ...F.calm, brow: 0.04, eye: 1.1 }, { talk: c.lt > b }); c.lt < b ? c.push([0.1, 1.85, 3.2], [0.1, 1.8, 2.8], [0, 1.1, -0.6], undefined, 46) : on(c, [-0.05, -0.75, 0], { h: 1.5, d: [1.7, 1.45], drop: 0.06 }); },
  // beat 11
  c => { c.set('gym'); const y = c.at('yes') - 0.1; lie(c, 'ben', 0, 0, c.lt < y ? { ...strain, mouth: [0.03, 0] } : { ...F.panic, mouth: [0.03, 0.02], squint: 0.6 }, { talk: c.lt > y, sh: 0.006 }); faceCam(c, 0, 0, [1.15, 0.88], { fov: 42 }); },
  // beat 12
  c => { c.set('gym'); c.show('bn2', 1.05, 0, 0); const p = c.at('chest') - 0.5; lie(c, 'ben', 0, 0, { ...F.stare, look: [0.9, 0], sweat: 1 }); lie(c, 'big', 1.05, 0, { ...FF.asleep, curve: 0.9 }, { up: 1 - c.ease((c.lt - p) / 0.5), bar: 'bar2' }); c.push([0.55, 3.1, 2.6], [0.55, 2.9, 2.35], [0.52, 0.6, -0.15], undefined, 48); },
  // beat 13
  c => { cls(c); c.push([0.2, 2.6, 4.6], [0.1, 3.5, 5.0], [0, 0.6, -1.0], undefined, 52); },
  // beat 14
  c => { cls(c); const n = c.at('somebody') - 0.1; c.light(0.8, 1.3, '#ffcf90'); if (c.lt > n) for (let i = 0; i < 5; i++) c.show('cd' + i, -0.62 + (i % 2) * 0.24, 0.0 + 0, 2.5 + i * 0.12); if (c.lt < n) c.push([-0.7, 2.5, 4.0], [0.7, 2.4, 3.8], [0, 0.6, 0.2], undefined, 50); else { c.put('girl', [-0.45, 2.55, 0.5], tweak(P.stand, { lean: 0.6, aR: [-1.1, 0.1, -0.3], hR: 0.8, head: [-0.2, 0, 0], lL: [-0.4, 0.7], lR: [-0.4, 0.7], hip: -0.1 }), { ...F.smile }); c.show('cd4', -0.4, 0.62, 3.1); c.push([-0.25, 1.35, 4.9], [-0.25, 1.3, 4.5], [-0.35, 0.95, 2.6], undefined, 46); } },
  // beat 15
  c => { cls(c); const w = c.at('what') - 0.1, a = [0, 3.0, PI]; c.put('man', a, tweak(P.hips, c.lt > w ? { aR: [-1.5, -0.7, -0.4], aL: [-1.5, 0.7, -0.4], hL: 0, hR: 0 } : {}), c.lt < w ? 'stare' : 'rage', { talk: c.lt > w }); c.lt < w ? c.push([0.55, 2.3, 5.3], [0.5, 2.25, 5.1], [0, 1.0, 0], undefined, 50) : on(c, a, { d: [1.8, 1.4], drop: 0.12 }); },
  // beat 16
  c => { cls(c); const s = c.at('shh') - 0.1, a = [0.25, 2.8, 0.35]; c.put('man', [-0.45, 2.75, 0.9], P.stand, { ...F.stare, brow: 0.04 }); c.put('girl', a, tweak(P.stand, { aR: [-1.35, 0.14, -1.72], pt: 1, hR: 1, head: [0, -0.3, 0], lean: 0.05 }), { ...F.angry, mouth: [0.025, 0.012], squint: 0.9 }, { talk: c.lt > s }); fit(c, -0.05, 2.8, 0, 1.4); },
  // beat 17
  c => { const l = c.at("there's") - 0.1; c.set('front'); if (c.lt < l) c.push([0, 1.8, 2.4], [0, 1.9, 1.3], [0, 1.95, -2.4], undefined, 46); else { crowd(c, ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6'], [[0.5, -1.3, -0.4], [0.05, -0.7, 0.2], [-0.45, -0.1, 0.1], [0.45, 0.2, -0.2], [-0.6, -1.2, 0.3], [0.0, 0.75, 0], [0.85, -0.6, -0.3]], i => i % 2 ? tweak(P.cheer, { hip: Math.abs(S(c.t * 8 + i)) * 0.07 }) : tweak(P.hold, { hip: Math.abs(S(c.t * 7 + i)) * 0.04 }), i => i % 2 ? 'laugh' : 'happy'); c.push([0.1, 2.1, 4.1], [0.05, 2.0, 3.7], [0, 1.4, -0.4], undefined, 48); } },
  // beat 18
  c => { c.set('gym'); lie(c, 'ben', 0, 0, { ...F.stare, look: [0.7, 0.3] }); c.put('press', [0.62, -0.75, -0.5], tweak(P.book, { lean: 0.42, head: [-0.1, 0, 0] }), { ...F.happy, brow: 0.035 }, { talk: c.lt > c.at('asks') }); c.hold('pad', 'press', 0, [0, -0.04, 0.05], [0.9, 0, 0]); c.push([-0.15, 1.8, 2.7], [-0.1, 1.7, 2.3], [0.2, 1.05, -0.55], undefined, 46); },
  // beat 19
  c => { c.set('gym'); const p = c.at('please') - 0.1; lie(c, 'ben', 0, 0, c.lt < p ? { ...F.sad, mouth: [0.03, 0], eye: 1.1 } : { ...F.sad, eye: 1.2, mouth: [0.04, 0.02], brow: 0.03, sweat: 1 }, { talk: c.lt > p }); tears(c, 0, BY + 0.2, -0.75, 4); faceCam(c, 0, 0, [1.2, 0.85], { fov: 42 }); },
  // beat 20
  c => { c.set('gym'); const a = [0.45, -0.75, 0], w = c.at("she's") - 0.1, t = c.at("that's") - 0.1; c.put('press', a, c.lt < w ? tweak(P.book, { head: [0.3, 0, 0], aR: [-1.0, 0.25 + S(c.t * 16) * 0.05, -1.15], hR: 0.8 }) : tweak(P.stand, { aR: [-1.3, 0.3, -1.7], hR: 0.2, aL: [-0.8, -0.1, -1.2] }), c.lt < w ? 'calm' : { ...FF.cry, mouth: [0.05, 0.02] }, { talk: c.lt > t }); c.hold('pad', 'press', 0, [0, -0.04, 0.05], [0.9, 0, 0]); if (c.lt > w) tears(c, 0.45, 1.62, -0.56, 6); on(c, a, { d: [1.75, 1.35], drop: 0.14 }); },
  // beat 21
  c => { c.set('front'); c.put('fan1', [-0.32, 0.4, 0.1], tweak(P.hips, {}), 'happy'); c.put('fan2', [0.34, 0.4, -0.1], tweak(P.stand, { aL: [-2.7, -0.4, -0.5], pt: 0, hL: 0 }), 'laugh'); c.show('lbl1', -0.305, 1.18, 0.565, 0, 0.1); c.show('lbl2', 0.325, 1.18, 0.565, 0, -0.1); fit(c, 0, 0.4, 0, 1.5); },
  // beat 22
  c => { c.set('gym'); c.light(0.7, 1.1, '#9fb0e0'); lie(c, 'ben', 0, 0, c.k < 0.6 ? { ...F.stare, squint: 0.8 } : { ...F.sad, eye: 1.1 }); for (let i = 0; i < 5; i++) c.show('cd' + i, [-0.55, 0.55, -0.7, 0.7, 0.45][i], 0, [0.75, 0.75, 0.2, 0.2, 1.1][i]); c.push([0, 1.7, 1.6], [0, 2.9, 3.6], [0, 0.7, -0.2], undefined, 46); },
];
function cls(c) { c.set('class'); const ids = ['ben', 'big', 'g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9']; let n = 0; for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { const id = r === 0 ? ['big', 'ben', 'g0'][q] : ids[(r * 3 + q)]; lie(c, id, (q - 1) * 1.55, 1.6 - r * 2.0, id === 'ben' ? { ...F.panic, look: [0, -0.6] } : { ...FF.asleep, curve: 0.8 }, { bar: id === 'ben' ? 'bar' : 'b' + n++ }); } }
