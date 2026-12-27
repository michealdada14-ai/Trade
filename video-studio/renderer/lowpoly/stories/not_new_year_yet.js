// You said you'd write the report "in the new year", so you stop the new year from starting. It isn't, till somebody says it to you.
import { P, PI, S, C, clamp, walk, tweak, box, group, sign, at, mesh, cyl, ball, THREE, WAVE2, close, tight, waist, full, cuts, SIT, sit, wear, counter, car, clock, setClock, phone, mic, flakes, snowfall } from '../stage.js';
import { pick, extra, LEADS } from '../cast.js';
import { home, street, skyDome, PANE, folks, rnd } from '../places.js';
import { office, officeSet, SEAT } from './first_to_leave.js';
import { beachSet, beach } from './seagull_fry.js';

const choir = Object.fromEntries([0, 1, 2, 3, 4].map(i => ['x' + i, extra(i, { top: '#b3263a', long: 1, skirt: '#b3263a', pants: '#b3263a' })]));
export const cast = pick('you', 'mom', 'dad', 'suit', {
  rec: { dot: 1, skin: '#e2ad80', hair: '#c9552e', style: 'bob', lips: '#c0394a', top: '#3fa0a0', long: 1, pants: '#3a3550', shoe: '#2a2a33', glasses: 1 },
  gran: { dot: 1, skin: LEADS.black.skin, hair: '#c9c6d0', brow: '#8a8690', style: 'bun', lips: '#a83a4a', glasses: 1, top: '#8a6fc0', long: 1, skirt: '#8a6fc0', shoe: '#f29ab0' },
}, { ...choir });

const FLAT = { nb: 1, mouth: [0.034, 0], curve: -0.12 }, SQ = { ...FLAT, squint: 0.55, tilt: 0.12 }, SMILE = { mouth: [0.05, 0], curve: 0.8 }, OPEN = { mouth: [0.05, 0.06], curve: 0.6, brow: 0.02 }, WIDE = { nb: 1, mouth: [0.034, 0.075], curve: -0.1, brow: 0.045, eye: 1.22, pupil: 0.6 }, DEAD = { nb: 1, mouth: [0.036, 0], curve: -0.2, squint: 0.6 };
const HOLD = P.hold, HI = tweak(P.stand, { aR: [-1.3, -0.1, -0.5], hR: 0.3 }), READ = tweak(P.book, { head: [0.25, 0, 0] });
const STAR = '#ffd34d';

const bubble = (t, w = 0.9) => group(at(sign(t, w, 0.32, '#ffffff', '#23222b'), 0, 0, 0.012), box(w + 0.06, 0.38, 0.015, '#23222b', 0, 0, 0));
const paperP = () => group(box(0.26, 0.34, 0.008, '#ffffff', 0, 0, 0), ...[0, 1, 2, 3].map(i => box(0.19, 0.016, 0.01, '#3a3f4e', 0, 0.1 - i * 0.06, 0.002)));
const xtree = () => group(cyl(0.05, 0.25, '#7a4a2a', 0, 0.12, 0), ...[0, 1, 2].map(i => mesh(new THREE.ConeGeometry(0.42 - i * 0.1, 0.5, 9), '#2f7a45', 0, 0.45 + i * 0.3, 0)), ball(0.06, STAR, 0, 1.33, 0), ...Array.from({ length: 12 }, (_, i) => ball(0.035, ['#e2574c', STAR, '#4c9ed9'][i % 3], C(i * 2.4) * (0.34 - i * 0.022), 0.3 + i * 0.075, S(i * 2.4) * (0.34 - i * 0.022))));
const turkey = () => group(cyl(0.17, 0.02, '#f7f3ea', 0, 0.01, 0), ball(0.12, '#c2762e', 0, 0.09, 0, 1.15, 0.75, 0.9), ...[1, -1].map(s => group(at(cyl(0.028, 0.11, '#a85f22', 0, 0, 0), s * 0.1, 0.13, 0.08, 0, 0.7), ball(0.026, '#f4ead8', s * 0.1, 0.17, 0.12))));
const scarf = () => group(at(mesh(new THREE.TorusGeometry(0.105, 0.045, 10, 24), '#d13a2e'), 0, -0.19, 0, 0, PI / 2), box(0.09, 0.26, 0.035, '#d13a2e', 0.07, -0.32, 0.12), box(0.092, 0.04, 0.037, '#f4ead8', 0.07, -0.38, 0.12));
const muffs = () => group(at(mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 28, PI), '#23222b'), 0, 0.02, 0), ...[1, -1].map(s => ball(0.085, '#ff6fa8', s * 0.18, -0.01, 0, 0.7, 1, 1)));
const parrot = () => group(ball(0.085, '#2fae5a', 0, 0.1, 0, 0.95, 1.25, 0.95), ball(0.066, '#2fae5a', 0, 0.23, 0.02), ball(0.035, '#e2574c', 0, 0.28, 0.02, 1, 0.8, 1), at(mesh(new THREE.ConeGeometry(0.028, 0.07, 10), '#f2a02e'), 0, 0.215, 0.095, 0, 2.2), ball(0.014, '#17131a', 0.034, 0.245, 0.07), ball(0.014, '#17131a', -0.034, 0.245, 0.07), box(0.04, 0.17, 0.02, '#3f7fd9', 0, -0.02, -0.07), ...[1, -1].map(s => ball(0.055, '#3f7fd9', s * 0.078, 0.09, -0.01, 0.35, 1.2, 0.9)));

function square() {
  const g = group(box(40, 0.1, 40, '#8b86a0', 0, -0.05, 0), box(4.4, 0.8, 1.8, '#7a3f5a', 0, 0.4, -3), box(4.5, 0.06, 1.9, '#d9a866', 0, 0.82, -3), box(1.7, 5.6, 1.2, '#c98d6e', 0, 2.8, -5), at(mesh(new THREE.ConeGeometry(1.35, 1.2, 4), '#4a3a6a'), 0, 6.2, -5, PI / 4));
  const ck = clock(0.68); g.add(at(ck, 0, 3.85, -4.34)); g.userData.clock = ck;
  for (let i = 0; i < 25; i++) { const x = -3.6 + i * 0.3; if (Math.abs(x) > 0.85) g.add(ball(0.05, new THREE.MeshBasicMaterial({ color: ['#ffd34d', '#ff7ac0', '#6fc8ff'][i % 3] }), x, 2.9 - 0.45 * Math.sin(i / 24 * PI), -2.4)); }
  for (const x of [-3.6, 3.6]) g.add(cyl(0.06, 3, '#3a3550', x, 1.5, -2.4));
  [['#9fc3d6', -6], ['#e8b7a0', 6], ['#b9cfa8', -9.5], ['#d9b3c4', 9.5]].forEach(([c, x]) => { g.add(box(3.2, 4, 1, c, x, 2, -6)); for (let i = 0; i < 6; i++) g.add(box(0.5, 0.6, 0.05, new THREE.MeshBasicMaterial({ color: '#ffd98a' }), x - 0.9 + (i % 3) * 0.9, 1.3 + Math.floor(i / 3) * 1.3, -5.48)); });
  return g;
}

export function build(k) {
  k.addSet('office', office(k)); k.addSet('home', home()); k.addSet('out', street()); k.addSet('beach', beachSet()); k.addSet('sq', square());
  k.addProp('skyD', skyDome('#6fa3d6', '#c4e0f0', '#eef6fb')); k.addProp('skyN', skyDome('#0c1433', '#25356e', '#4a5a96', 1));
  k.addProp('snow', group(box(15.4, 0.1, 5.7, '#f2f6fb', 3.4, 0.05, -0.65), box(40, 0.02, 1.5, '#e4ecf5', 0, 0.05, 2.95))); flakes(k, 50);
  k.addProp('b_rep', bubble(['IN THE', 'NEW YEAR'], 0.62)); k.addProp('b_hny', bubble('HAPPY NEW...', 0.8)); k.addProp('b_hny2', bubble('HAPPY NEW YE', 0.85)); k.addProp('b_sh', bubble('SH*T.', 0.6)); k.addProp('b_great', bubble(['IN THE', 'NEW YEAR'], 0.7));
  k.addProp('cal1', bubble('DEC 31', 0.6)); k.addProp('cal', bubble('JANUARY', 0.8)); k.addProp('cal32', bubble('DEC 32', 0.7)); k.addProp('march', bubble('MARCH', 0.6)); k.addProp('july', bubble('JULY', 0.5)); k.addProp('dec', bubble('DECEMBER', 0.8)); k.addProp('n200', bubble('TURKEY #200', 0.85)); k.addProp('gcall', bubble('GRANDMA', 0.7));
  k.addProp('honk', bubble('HONK!!', 0.8)); k.addProp('five', bubble('5', 0.34)); k.addProp('four', bubble('4', 0.34));
  k.addProp('desk2', counter(1.5, '#d9d2c4', '#8a5a34', 1.0, 0.45));
  k.addProp('donut', group(mesh(new THREE.TorusGeometry(0.075, 0.042, 12, 24), '#c98540'), at(mesh(new THREE.TorusGeometry(0.075, 0.036, 10, 24), '#ff7ac0'), 0, 0, 0.016), ...Array.from({ length: 9 }, (_, i) => box(0.022, 0.007, 0.007, ['#ffffff', STAR, '#4c9ed9'][i % 3], C(i * 0.7) * 0.075, S(i * 0.7) * 0.075, 0.053))));
  k.addProp('car', car('#4c9ed9')); k.addProp('phone', phone()); k.addProp('phone2', phone('#e2574c'));
  k.addProp('card', group(box(0.28, 0.2, 0.012, '#c9253a', 0, 0, 0), at(sign(['HAPPY', 'NEW YEAR'], 0.25, 0.17, '#fff4d0', '#c9253a'), 0, 0, 0.008)));
  for (let i = 0; i < 6; i++) k.addProp('crumb' + i, box(0.035, 0.03, 0.008, i % 2 ? '#fff4d0' : '#c9253a', 0, 0, 0));
  k.addProp('mower', group(box(0.55, 0.22, 0.65, '#d9372c', 0, 0.22, 0), box(0.3, 0.16, 0.3, '#3a3f4e', 0, 0.41, 0.05), ...[[0.3, 0.24], [-0.3, 0.24], [0.3, -0.24], [-0.3, -0.24]].map(([x, z]) => at(cyl(0.11, 0.07, '#23222b'), x, 0.11, z, 0, 0).rotateZ(PI / 2)), ...[0.22, -0.22].map(x => at(cyl(0.018, 0.85, '#8d99a6'), x, 0.6, -0.5, 0, 0.75)), at(cyl(0.022, 0.52, '#23222b'), 0, 0.91, -0.79).rotateZ(PI / 2)));
  k.addProp('parrot', parrot());
  k.addProp('plane', group(ball(0.2, '#e2574c', 0, 0, 0, 2.2, 0.8, 0.8), box(0.22, 0.04, 1.2, '#f4ead8', 0.05, 0, 0), box(0.14, 0.3, 0.04, '#f4ead8', -0.4, 0.16, 0), ball(0.04, '#23222b', 0.45, 0, 0, 1, 4.5, 0.6)));
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const q = cv.getContext('2d'); q.font = '190px "Lilita One"'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 34; q.lineJoin = 'round'; q.strokeStyle = '#3f7fc0'; q.fillStyle = '#ffffff'; ['HAPPY', 'NEW YEAR'].forEach((t, i) => { q.strokeText(t, 512, 140 + i * 230); q.fillText(t, 512, 140 + i * 230); }); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const sky = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.1), new THREE.MeshBasicMaterial({ map: tx, transparent: true })); k.addProp('writ', group(sky));
  for (let i = 0; i < 3; i++) k.addProp('tree' + i, xtree());
  for (let i = 0; i < 16; i++) k.addProp('tk' + i, turkey());
  k.addProp('mic', mic()); k.addProp('paper', paperP()); k.addProp('pen', cyl(0.014, 0.2, '#2f3b8a', 0, 0, 0));
  k.addProp('four_s', group(box(1.0, 1.3, 0.02, '#ffffff', 0, 0, 0), at(sign(['REPORT', 'It was fine.', 'Numbers: yes.', 'No fires.', 'The end.'], 0.94, 1.2, '#ffffff', '#23222b'), 0, 0, 0.014)));
  const spots = []; for (let i = 0; i < 90; i++) { const x = -4 + (i % 10) * 0.85 + rnd(i) * 0.25, z = -1.5 + Math.floor(i / 10) * 0.75 + rnd(i + 3) * 0.2; if (Math.abs(x) > 1.05) spots.push([x, z, PI]); } k.addProp('crowd', folks(spots, 7));
  const low = []; for (let i = 0; i < 6; i++) low.push([-0.75 + (i % 3) * 0.75, -0.6 - Math.floor(i / 3) * 0.8, PI]); k.addProp('crowd2', folks(low, 19));
}

// ---- places
const off = c => { officeSet(c, { season: 'snow', gone: 'all' }); };
const den = c => { c.set('home'); PANE.color.set('#bfe0ee'); c.light(1.4, 1.8, '#fff0d8', '#fff6ea', '#c99a74', 1.0, 0.8); };
const lawn = (c, snow = 1) => { c.set('out'); PANE.color.set('#bfe0ee'); c.show('skyD', 0, 0, 0); c.light(1.35, 2.2, '#fff6e4', '#e6f3ff', '#aab8cc', 1.2, 0.7); if (snow) { c.show('snow', 0, 0, 0); snowfall(c, 0.5, 0.5, 50, 3.5); } };
const town = (c, h = 11.98) => { c.set('sq'); c.show('skyN', 0, 0, 0); c.light(1.25, 1.9, '#ffd9b0', '#b9c2ff', '#6a5a7a', 1.3, 0.8); setClock(c.sets.sets.sq.userData.clock, h); };
const mob = c => { c.show('crowd', 0, 0, 0); };
const Y = 0.1;   // standing on the snow
const lipsAt = p => { p.root.updateMatrixWorld(true); return p.hh.localToWorld(new THREE.Vector3(0, -0.085, 0.19)); };
const pop = (c, n, x, y, z, t, s = 1, ry = 0) => { if (c.lt < t) return; const u = clamp((c.lt - t) / 0.18); c.show(n, x, y, z, 0, ry, 0, s * (0.6 + 0.4 * u + 0.12 * Math.sin(u * PI))); };
const withPaper = (c, id = 'you', s = 1) => c.hold('paper', id, 1, [0, -0.08, 0.06], [-0.5, 0, 0], s);
const Me = (c, a, pose = P.stand, face = FLAT, o) => c.put('you', a, pose, face, o);
const boss = (c, a, pose = P.stand, face = FLAT, o) => c.put('suit', a, pose, face, o);
const LY = [-0.38, 1.3, 0.35], LB = [0.42, 1.3, -0.35];
const STG = [0, -2.6, 0, 0.85], onStage = (c, pose = HOLD, face = FLAT, o) => { const p = boss(c, STG, pose, face, o); c.hold('mic', 'suit', 0, [0, -0.04, 0.05]); return p; };

export const beats = [
  // 1 You told your boss, "I'll write that report in the new year." And now it's f*cking January.
  c => { off(c); const w = c.at("i'll") - 0.05, a = c.at('and') - 0.05, j = c.at('january');
    cuts(c, 0, () => { Me(c, LY, P.stand, FLAT); boss(c, LB, P.hips, FLAT); c.push([0, 1.65, 5.2], [0, 1.6, 4.7], [0, 1.15, 1.3], undefined, 42); },
      w, () => { Me(c, LY, HI, SMILE, { talk: 1 }); boss(c, LB, P.stand, FLAT); c.show('b_rep', -0.2, 2.12, 1.3, 0, 0, 0, 0.9); c.push([0, 1.7, 4.3], [-0.1, 1.68, 3.9], [-0.15, 1.5, 1.3], undefined, 42); },
      a, () => { Me(c, LY, P.stand, c.lt < j ? FLAT : WIDE); boss(c, [0.4, 1.35, -0.25], P.pointF, SQ); pop(c, 'cal', 0, 2.15, 1.35, j); c.push([0, 1.6, 4.9], [0, 1.6, 4.3], [0, 1.45, 1.3], undefined, 44); }); },
  // 2 But it's not the new year till somebody says "Happy New Year" to you.
  c => { off(c); const t = c.at('till') - 0.05, h = c.at('happy') - 0.05, A = [0, 1.3, 0];
    if (c.lt < t) { Me(c, A, P.crossed, DEAD); c.show('cal32', 0.0, 2.05, 1.3); if (c.lt < c.at('not')) c.o.cal32.visible = false, c.show('cal1', 0, 2.05, 1.3); waist(c, A, 1.62, { d: [2.6, 2.3] }); }
    else if (c.lt < h) { Me(c, A, P.crossed, { ...SQ, look: [0.8, 0] }); const u = clamp((c.lt - t) / (h - t)); c.put('rec', [1.6 - u * 1.0, 1.35, -PI / 2], walk(c.t, 0.55), SMILE); c.push([0.3, 1.65, 4.4], [0.3, 1.6, 4.0], [0.4, 1.2, 1.3], undefined, 42); }
    else { Me(c, [-0.3, 1.3, 0.3], P.guard, WIDE); c.put('rec', [0.45, 1.35, -0.35], HI, OPEN, { talk: 1 }); c.show('b_hny2', 0.1, 2.12, 1.35, 0, 0, 0, 0.82); c.push([0.1, 1.65, 4.1], [0.1, 1.6, 3.6], [0.1, 1.5, 1.3], undefined, 42); } },
  // 3 So the receptionist goes, "Happy New..." And you put a doughnut in her mouth.
  c => { off(c); const g = c.at('happy') - 0.05, a = c.at('and') - 0.05, d = c.at('doughnut'), R = [0.35, 1.1, -0.15];
    c.show('desk2', 0.35, 0, 1.55);
    if (c.lt < a) { const p = c.put('rec', R, c.lt < g ? P.stand : HI, c.lt < g ? SMILE : OPEN, { talk: c.lt > g }); if (c.lt > g) c.show('b_hny', 0.38, 1.95, 1.15, 0, 0, 0, 0.8); close(c, R, 1.62, { d: [2.0, 1.6], side: 0.1 }); }
    else { const u = clamp((c.lt - a) / Math.max(0.1, d - a)), hit = c.lt >= d; const p = c.put('rec', R, P.stand, hit ? { ...WIDE, mouth: [0.05, 0.07], look: [-0.3, -0.6] } : OPEN); const m = lipsAt(p);
      const y = Me(c, [-0.45, 1.85, 1.95], hit && c.lt > d + 0.35 ? P.stand : P.pointF, DEAD);
      c.show('donut', -0.2 + (m.x + 0.2) * u, 1.35 + (m.y - 1.35) * u, 1.8 + (m.z - 1.8) * u, 0, hit ? 0 : c.t * 3, 0, 1.15); if (hit && c.lt < d + 0.15) c.shake(0.015);
      c.push([1.3, 1.7, 3.9], [1.1, 1.65, 3.5], [0.05, 1.4, 1.35], undefined, 40); } },
  // 4 Your boss tries it in the parking lot. You lean on your horn.
  c => { lawn(c); const y = c.at('you') - 0.05, h = c.at('horn') - 0.25;
    c.show('car', 0, 0.02, 6.4);
    if (c.lt < y) { const u = clamp(c.lt / y); boss(c, [2.45 - u * 0.25, 6.3, -0.5, 0.02], c.lt < c.at('it') ? walk(c.t, 0.5) : WAVE2(c), OPEN, { talk: 1 }); Me(c, [1.2, 5.55, 0.4, 0.02], P.stand, DEAD); if (c.lt > c.at('tries')) c.show('b_hny', 1.75, 2.15, 6.2); c.push([1.7, 2.1, 10.7], [1.7, 2.0, 10.3], [1.65, 1.15, 6], undefined, 56); }
    else { const honk = c.lt > h; boss(c, [2.4, 6.3, -0.7, 0.02], honk ? P.shock : WAVE2(c), honk ? WIDE : OPEN); Me(c, [1.15, 5.55, 0.15, 0.02], tweak(P.stand, { lean: honk ? 0.5 : 0.1, aL: [-0.9, 0.1, -0.3], aR: [-0.9, -0.1, -0.3] }), DEAD);
      if (honk) { c.shake(0.02); c.show('honk', 1.4, 2.25 + S(c.t * 30) * 0.03, 6.3, 0, 0, S(c.t * 25) * 0.05); }
      c.push([1.7, 2.1, 10.6], [1.7, 2.0, 10.2], [1.65, 1.3, 6], undefined, 54); } },
  // 5 Your grandma calls. You hang up on your grandma.
  c => { den(c); const y = c.at('you') - 0.05, h = c.at('up'), G = [0.9, 0.6, -0.35], A = [-0.5, 0.9, 0.15];
    if (c.lt < y) { c.put('gran', G, P.ear, SMILE, { talk: 1 }); c.hold('phone2', 'gran', 0, [0, 0, 0.02]); c.show('gcall', 0.9, 2.02, 0.65, 0, 0, 0, 0.85); close(c, G, 1.62, { d: [2.1, 1.8] }); }
    else if (c.lt < h) { Me(c, A, HOLD, DEAD); c.hold('phone', 'you', 1, [0.04, 0.03, 0.06], [-0.4, 0, 0], 1.3); c.show('gcall', -0.5, 2.03, 0.95, 0, 0, 0, 0.85); waist(c, A, 1.62, { d: [2.2, 1.9] }); }
    else if (c.lt < h + 0.8) { Me(c, A, HI, DEAD); c.hold('phone', 'you', 1, [0, 0, 0.05], [0, 0, 0], 1.3); tight(c, A, 1.62, { d: [1.7, 1.55] }); }
    else { c.put('gran', G, P.ear, { ...WIDE, curve: -0.6 }); c.hold('phone2', 'gran', 0, [0, 0, 0.02]); close(c, G, 1.62, { d: [1.5, 1.25] }); } },
  // 6 So she sends a card. You eat the card.
  c => { den(c); const y = c.at('you') - 0.05, e = c.at('eat') + 0.1, A = [-0.2, 0.9, 0];
    const p = Me(c, A, c.lt < y ? HOLD : c.lt < e ? READ : tweak(P.stand, { aR: [-1.15, 0.3, -2.0], aL: [-0.1, 0.1, -0.1] }), c.lt > e ? { ...FLAT, mouth: [0.05, 0.02 + 0.035 * Math.abs(S(c.t * 13))] } : DEAD);
    const m = lipsAt(p);
    if (c.lt < e) c.show('card', -0.2, 1.3, 1.3, -0.15, 0, c.lt < y ? S(c.t * 4) * 0.08 : 0, 1.15); else { const s = 1 - clamp((c.lt - e) / 0.8); if (s > 0.05) c.show('card', m.x, m.y - 0.03, m.z + 0.02, 0, 0, 0.3, s); for (let i = 0; i < 6; i++) { const f = (c.t * 1.6 + i / 6) % 1; c.show('crumb' + i, m.x + (rnd(i) - 0.5) * 0.3, m.y - f * 0.8, m.z + 0.05, f * 5, 0, f * 7); } }
    if (c.lt < y) c.push([-0.2, 1.6, 3.6], [-0.2, 1.55, 3.0], [-0.2, 1.4, 0.9], undefined, 40); else tight(c, A, 1.62, { d: [1.7, 1.4] }); },
  // 7 Your boss puts a whole f*cking choir on your lawn.
  c => { lawn(c); const w = c.at('choir') - 0.1;
    boss(c, [-2.0, 0.9, 0.35, Y], c.lt < w ? P.pointF : P.cheer, SMILE);
    if (c.lt > w) for (let i = 0; i < 5; i++) { const u = clamp((c.lt - w - i * 0.07) / 0.2); c.put('x' + i, [-1.1 + i * 0.6, 0.35 + (i % 2) * 0.35, 0, Y - (1 - u) * 1.6], HOLD, { ...OPEN, mouth: [0.042, 0.03 + 0.04 * Math.abs(S(c.t * 6 + i))] }); c.hold('crumb' + i, 'x' + i, 1, [-0.1, 0, 0.08], [0, 0, 0], 5); }
    c.push([-0.4, 2.3, 8.6], [-0.3, 2.1, 7.4], [-0.3, 1.15, 0.4], undefined, 46); },
  // 8 They breathe in. You start mowing. In the snow.
  c => { lawn(c); const y = c.at('you') - 0.05, s = c.at('in', 1) - 0.05, br = clamp((c.lt - c.at('breathe')) / 0.5);
    if (c.lt < y) { for (let i = 0; i < 5; i++) c.put('x' + i, [-1.1 + i * 0.6, 0.35 + (i % 2) * 0.35, 0, Y + br * 0.05], tweak(HOLD, { lean: -0.25 * br, head: [-0.3 * br, 0, 0] }), { ...OPEN, mouth: [0.035, 0.02 + br * 0.075], brow: 0.04 }); c.push([0.1, 1.8, 6.6], [0.1, 1.75, 5.4], [0.1, 1.4, 0.5], undefined, 46); }
    else { const u = c.lt - y, x = -1.4 + u * 0.75; for (let i = 0; i < 5; i++) c.put('x' + i, [-1.1 + i * 0.6, -0.3 + (i % 2) * 0.3, 0, Y], HOLD, { ...WIDE, look: [clamp(x, -1, 1), -0.3] });
      Me(c, [x, 1.4, PI / 2, Y], tweak(walk(c.t, 0.5), { aL: [-0.9, 0.1, -0.4], aR: [-0.9, -0.1, -0.4], lean: 0.15 }), DEAD); c.show('mower', x + 0.85, Y + Math.abs(S(c.t * 40)) * 0.015, 1.4, 0, PI / 2);
      for (let i = 0; i < 24; i++) { const f = (c.t * 2.2 + i / 24) % 1; c.show('flake' + i, x + 1.1 + f * 0.9, Y + 0.2 + S(f * PI) * (0.4 + rnd(i) * 0.5), 1.4 + (rnd(i + 8) - 0.5) * 0.8, 0, 0, 0, 1.8); }
      c.lt < s ? c.push([-0.1, 2.2, 6.6], [0.2, 2.1, 6.2], [-0.2, 0.95, 0.9], undefined, 46) : c.push([0.8, 3.0, 6.8], [1.0, 3.3, 7.4], [0.2, 0.7, 0.6], undefined, 46); } },
  // 9 He sends a parrot. You teach it to say "sh*t."
  c => { lawn(c); const y = c.at('you') - 0.05, sh = c.at('sh*t') - 0.05, A = [-0.35, 1.1, 0.25, Y];
    if (c.lt < y) { const u = clamp(c.lt / (c.at('parrot') + 0.1)); boss(c, [0.9, 1.1, -0.3, Y], HI, SMILE); c.show('parrot', 0.6 - (1 - u) * 1.8, 1.45 + (1 - u) * 1.2 + S(c.t * 18) * 0.07 * (1 - u), 1.6, 0, -0.2 + (1 - u), S(c.t * 20) * 0.25 * (1 - u), 1.2); c.push([0.2, 1.7, 4.4], [0.3, 1.65, 3.8], [0.3, 1.4, 1.1], undefined, 44); }
    else { const say = c.lt > sh; Me(c, A, HOLD, c.lt < sh ? { ...FLAT, mouth: [0.04, 0.025 * Math.abs(S(c.t * 8))], look: [0.9, 0] } : { ...SMILE, look: [0.9, 0] }); c.show('parrot', 0.15, 1.38, 1.35, say ? Math.abs(S(c.t * 14)) * 0.2 : 0, -0.5, S(c.t * 5) * 0.08, 1.25); if (say) c.show('b_sh', 0.05, 1.98, 1.35); c.push([0.05, 1.65, 3.7], [0.05, 1.62, 3.2], [-0.05, 1.5, 1.2], undefined, 42); } },
  // 10 He writes it in the sky, with a plane. You look at your shoes till March.
  c => { lawn(c, 1); const y = c.at('you') - 0.05, s = c.at('sky') - 0.1, m = c.at('march') - 0.1, A = [-0.3, 1.0, 0, Y];
    if (c.lt < y) { boss(c, [-0.75, 1.0, 0.2, Y], P.pointUp, SMILE); const u = clamp((c.lt - 0.1) / (y - 0.3)); c.show('plane', -2.4 + u * 5.0, 4.6 + S(c.t * 3) * 0.1, -2.5, 0, 0, 0, 1); if (c.lt > s) { const v = clamp((c.lt - s) / 0.7); const w = c.show('writ', 0.1 - (1 - v) * 1.6, 3.7, -3, 0, 0, 0, 1); w.scale.set(0.75 * v, 0.75, 1); } c.push([-0.1, 1.2, 7.8], [-0.1, 1.3, 7.4], [0, 2.7, -1], undefined, 46); }
    else { const late = c.lt > m; Me(c, A, tweak(P.stand, { head: [0.65, 0, 0], lean: 0.18 }), { ...DEAD, look: [0, -0.9] }); const w = c.show('writ', -0.55, 3.3, -3); w.scale.set(0.75, 0.75, 1);
      if (late) { c.o.snow.visible = false; pop(c, 'march', -0.3, 2.2, 1.0, m); } const u = clamp((c.lt - y) / (c.dur - y));
      c.push([0.7, 1.35, 4.4 - u * 0.4], [0.6, 1.3, 4.0 - u * 0.3], [-0.3, 1.25, 1.0], undefined, 46); } },
  // 11 In July you're on the beach, in a scarf, dragging a Christmas tree.
  c => { beach(c, { chairs: 0 }); const sc = c.at('scarf') - 0.1, d = c.at('dragging') - 0.05, x = -1.3 + c.lt * 0.45, A = [x, 0.2, PI / 2 - 0.55];
    const p = Me(c, A, c.lt < d - 0.0 ? tweak(walk(c.t, 0.45), { aL: [0.6, 0.2, -0.2] }) : tweak(walk(c.t, 0.55), { aL: [0.7, 0.25, -0.2], lean: 0.25 }), { ...DEAD, sweat: 1 }); wear(p, 'scarf', scarf);
    c.show('tree0', x - 0.55, 0.3, -0.02, 0, 0, 1.2 + S(c.t * 9) * 0.03, 1);
    if (c.lt < sc) c.show('july', x, 2.15, 0.2);
    if (c.lt < sc) c.push([x + 0.8, 2.0, 6.0], [x + 0.7, 1.9, 5.6], [x - 0.45, 1.1, 0.1], undefined, 46); else if (c.lt < d) c.push([x + 1.0, 1.65, 2.3], [x + 0.95, 1.6, 2.1], [x, 1.4, 0.2], undefined, 40); else c.push([x + 0.1, 1.8, 5.8], [x + 0.3, 1.85, 6.2], [x - 0.6, 0.95, 0.1], undefined, 46); },
  // 12 Your mom's on her two hundredth turkey. Your dad's stuck in the damn door.
  c => { den(c); const d = c.at("dad's") - 0.2, A = [-0.4, 0.55, 0.15];
    if (c.lt < d) { c.put('mom', [-0.4, 0.4, 0.1], HOLD, DEAD); c.show('desk2', -0.35, 0, 0.95); c.show('tk0', -0.45, 1.04 + Math.abs(S(c.t * 5)) * 0.03, 0.95);
      for (let i = 1; i < 16; i++) { const L = i < 9, n = L ? i - 1 : i - 9; c.show('tk' + i, -0.4 + (L ? -0.46 : 0.46) + (rnd(i) - 0.5) * 0.07, 0.7 + n * 0.19, 1.15, 0, rnd(i) * 2); }
      pop(c, 'n200', -0.4, 2.2, 0.7, c.at('two')); c.push([-0.2, 1.8, 4.2], [-0.25, 1.75, 3.6], [-0.3, 1.35, 0.6], undefined, 46); }
    else { const u = S(c.t * 9) * 0.04; const p = c.put('dad', [2.25 + u, -1.95, 0], tweak(P.stand, { aL: [-1.3, 0.5, -0.5], aR: [-1.3, -0.5, -0.5] }), { nb: 1, mouth: [0.045, 0.02], curve: -0.5, squint: 0.5, tilt: -0.3, sweat: 1 }); p.root.scale.set(1.9, 1, 1.4); c.push([1.9, 1.6, 2.1], [2.05, 1.55, 1.5], [2.25, 1.15, -2], undefined, 46); } },
  // 13 Then it's December. For one beautiful month, you look completely f*cking normal.
  c => { lawn(c); const f = c.at('for') - 0.05, A = [0, 1.1, 0.1, Y];
    const p = Me(c, A, tweak(P.stand, { aL: [0.3, 0.35, -0.2] }), c.lt > c.at('normal') - 0.1 ? SMILE : FLAT); wear(p, 'scarf', scarf); c.show('tree0', -0.75, Y, 1.0);
    const q = c.put('mom', [1.15 + S(c.t) * 0.05, 0.6, -0.15, Y], tweak(P.stand, { aR: [0.3, -0.35, -0.2] }), SMILE); wear(q, 'scarf', scarf); c.show('tree1', 1.85, Y, 0.5);
    const r = boss(c, [-1.75, 0.2, 0.3, Y], WAVE2(c, 5), SMILE); wear(r, 'scarf', scarf); c.show('tree2', 0.55, Y, -0.6);
    if (c.lt < f) { c.show('dec', 0, 2.3, 1.1); c.push([0, 2.0, 6.4], [0, 1.9, 5.8], [0, 1.25, 0.6], undefined, 46); } else c.push([0.1, 1.75, 4.9], [0, 1.65, 3.5], [0, 1.3, 1.0], undefined, 44); },
  // 14 New Year's Eve. The whole town's under the clock.
  c => { town(c, 11.9); mob(c); c.show('crowd2', 0, 0, 0); const t = c.at('the') - 0.05; Me(c, [0, 1.4, PI], P.stand, FLAT);
    c.lt < t ? c.push([0, 2.6, 8.5], [0, 2.8, 7.6], [0, 3.0, -3], undefined, 48) : c.push([2.6, 5.0, 8.0], [1.8, 4.4, 7.0], [0, 1.6, -2], undefined, 50); },
  // 15 And your boss is on stage, with a microphone, looking at you.
  c => { town(c, 11.95); mob(c); const l = c.at('looking') - 0.05, m = c.at('microphone');
    onStage(c, c.lt < m ? P.stand : HOLD, c.lt < l ? SMILE : { ...SQ, curve: 0.5 });
    if (c.lt < l) { Me(c, [0, 1.4, PI], P.stand, FLAT); c.push([0.9, 1.9, 2.0], [0.6, 2.0, 0.8], [0, 2.3, -2.7], undefined, 44); }
    else if (c.lt < c.at('you')) { tight(c, STG, 1.62, { d: [1.9, 1.3] }); }
    else { Me(c, [0, 1.4, 0], P.stand, WIDE); c.push([0, 1.65, 3.6], [0, 1.6, 3.0], [0, 1.45, 1.4], undefined, 40); } },
  // 16 One minute left. You sit down, and write the report.
  c => { town(c, 11.983 + (c.lt > 0.4 ? 0.0005 : 0)); const y = c.at('you') - 0.05, w = c.at('write') - 0.1;
    if (c.lt < y) { mob(c); c.push([0, 3.4, 0.5], [0, 3.8, -1.2], [0, 3.85, -4.4], undefined, 44); }
    else { c.show('crowd2', 0, 0, 0); const wr = c.lt > w; const down = clamp((c.lt - y) / 0.35);
      Me(c, [0, 1.4, 0], down < 1 ? P.stand : tweak(P.sit, { hip: -0.75, lL: [-1.5, 0], lR: [-1.5, 0], head: [0.3, 0, 0], lean: 0.15, aL: [-0.9, -0.1, -0.9], aR: [-0.9 + (wr ? S(c.t * 26) * 0.06 : 0), 0.1 + (wr ? S(c.t * 19) * 0.12 : 0), -0.9] }), wr ? SQ : FLAT);
      if (down >= 1) { c.hold('paper', 'you', 0, [0.04, -0.05, 0.08], [-0.9, 0, 0]); if (wr) c.hold('pen', 'you', 1, [0, -0.03, 0.08], [0.6, 0, 0.5]); }
      c.push([1.9, 1.7, 3.8], [1.6, 1.5, 3.3], [0, 0.75, 1.55], undefined, 44); } },
  // 17 A whole f*cking year, and it's four sentences.
  c => { town(c, 11.988); mob(c); const f = c.at('and') - 0.05, A = [0, 1.4, 0];
    if (c.lt < f) { Me(c, A, READ, DEAD); c.hold('paper', 'you', 1, [-0.12, -0.02, 0.1], [-0.3, 0, 0], 1.2); close(c, A, 1.62, { d: [2.2, 1.7] }); }
    else { Me(c, [0, 1.4, 0], READ, DEAD); c.show('four_s', 0, 1.5, 3.0, 0, 0, S(c.t * 2) * 0.03, 0.75); c.push([0, 1.35, 5.5], [0, 1.3, 5.0], [0, 1.2, 2.5], undefined, 42); } },
  // 18 You climb over the crowd, and slam it in his hand. Five. Four.
  c => { town(c, 11.995); mob(c); c.show('crowd2', 0, 0, 0); const a = c.at('and') - 0.05, s = c.at('slam') + 0.1, v = c.at('five') - 0.05, f = c.at('four') - 0.05;
    const hit = c.lt > s; onStage(c, tweak(P.stand, { aR: [-1.3, -0.1, -0.3], aL: HOLD.aL }), hit ? WIDE : FLAT);
    if (c.lt < a) { const u = clamp(c.lt / a); const z = 2.0 - u * 2.6; Me(c, [0, z, PI, 1.35 + Math.abs(S(u * PI * 3)) * 0.25], tweak(walk(c.t, 0.9, 12), { lean: 0.55, aL: [-1.8, 0.3, -0.4], aR: [-1.8, -0.3, -0.4] }), SQ); withPaper(c); c.push([4.2, 2.6, 2.6], [3.8, 2.6, 1.2], [0, 1.9, z - 0.8], undefined, 48); }
    else { Me(c, [0.05, -1.75, PI, 0.85], hit ? P.pointF : tweak(P.stand, { aR: [-2.8, 0.2, -0.3] }), SQ); if (!hit) withPaper(c); else c.hold('paper', 'suit', 1, [0, 0, 0.06], [-1.2, 0, 0], 1.1); if (hit && c.lt < s + 0.2) c.shake(0.04);
      c.lt < v ? c.push([2.7, 2.4, -0.6], [2.4, 2.35, -0.9], [0, 2.1, -2.2], undefined, 44) : (() => { c.show(c.lt < f ? 'five' : 'four', 0.0, 3.05, -2.2, 0, 0.7, 0, 1.2); c.push([2.8, 2.5, 0.0], [2.4, 2.4, -0.5], [0, 2.35, -2.3], undefined, 46); })(); } },
  // 19 Everybody shuts up. The parrot goes, "Sh*t."
  c => { town(c, 11.998); mob(c); const t = c.at('the') - 0.05, sh = c.at('sh*t') - 0.05;
    if (c.lt < t) { onStage(c, HOLD, { ...FLAT, look: [0.8, 0] }); Me(c, [0.9, -2.5, -0.2, 0.85], P.stand, FLAT); c.push([0.4, 2.6, 2.4], [0.4, 2.55, 2.0], [0.3, 2.1, -2.6], undefined, 44); }
    else { const say = c.lt > sh; c.show('parrot', 0, 1.16, -2.2, say ? Math.abs(S(c.t * 14)) * 0.2 : 0, -0.15, 0, 1.6); c.show('desk2', 0, 0.15, -2.25); if (say) c.show('b_sh', 0, 1.95, -2.1); c.push([0, 1.75, 0.9], [0, 1.65, 0.3], [0, 1.55, -2.2], undefined, 42); } },
  // 20 Your boss reads it. He puts on earmuffs.
  c => { town(c, 11.999); mob(c); const h = c.at('he') - 0.05, e = c.at('earmuffs') - 0.15;
    const p = boss(c, STG, c.lt < h ? READ : c.lt < e ? HOLD : tweak(P.stand, { aL: [-2.2, 0.5, -1.9], aR: [-2.2, -0.5, -1.9] }), { ...DEAD, look: c.lt < h ? [0, -0.5] : [0, 0] });
    if (c.lt < h) c.hold('paper', 'suit', 1, [-0.12, 0, 0.1], [-0.4, 0, 0], 1.1);
    if (c.lt >= e) wear(p, 'muffs', muffs);
    close(c, STG, 1.62, { d: c.lt < h ? [2.0, 1.6] : [1.7, 1.4] }); },
  // 21 And he goes, "Great. Let's do this in the new year."
  c => { town(c, 11.9995); mob(c); const y = c.at('year') + 0.45, l = c.at('great') - 0.05;
    if (c.lt < y) { const p = boss(c, STG, P.stand, c.lt < l ? DEAD : SMILE, { talk: c.lt > l }); wear(p, 'muffs', muffs); if (c.lt > c.at('in') - 0.05) c.show('b_great', 0, 2.92, -2.4, 0, 0, 0, 0.8); c.push([0, 2.55, 0.0], [0, 2.52, -0.5], [0, 2.4, -2.6], undefined, 44); }
    else { Me(c, [0, 1.4, 0], P.stand, { ...DEAD, mouth: [0.03, 0] }); tight(c, [0, 1.4, 0], 1.62, { d: [1.6, 1.35] }); } },
];
