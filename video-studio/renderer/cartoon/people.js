// Bean-shaped ink characters and animals.
import { INK, LW, ink, R, C, E, P, D, L, Q, T, shade, cel } from './ink.js';

export const OUTFITS = ['suit', 'vest', 'coat', 'tshirt', 'uniform', 'dress', 'gown', 'robe', 'prisoner', 'labcoat', 'apron', 'armor', 'toga', 'spacesuit', 'overalls', 'sweater', 'plain'];
export const HATS = ['none', 'tophat', 'bowler', 'cap', 'beret', 'crown', 'helmet', 'cowboy', 'police', 'sailor', 'captain', 'chef', 'hardhat', 'pirate', 'bicorne', 'pilot', 'space', 'fez', 'headscarf', 'straw', 'knight', 'fedora', 'laurel', 'turban', 'party'];
export const HAIR = ['bald', 'short', 'slick', 'side', 'long', 'bun', 'curly', 'afro', 'ponytail', 'wig', 'spiky', 'bob'];
export const HEADS = ['human', 'bear', 'dog', 'cat', 'pig', 'monkey', 'rabbit', 'robot'];
export const FACES = ['neutral', 'smile', 'happy', 'laugh', 'shock', 'sad', 'cry', 'angry', 'smirk', 'worried', 'determined', 'excited', 'sleepy', 'shy', 'dead', 'love', 'greedy'];
export const POSES = ['idle', 'hold', 'present', 'point', 'cheer', 'wave', 'crossed', 'shrug', 'facepalm', 'think', 'shocked', 'sad', 'angry', 'laugh', 'phone', 'walk', 'run', 'celebrate', 'counting', 'kneel', 'salute', 'pray', 'handsup', 'write', 'whisper', 'sit', 'lie', 'fall', 'carry', 'bow', 'dance', 'hips', 'shake', 'drive'];
export const ANIMALS = ['bear', 'dog', 'cat', 'horse', 'cow', 'pig', 'goat', 'lion', 'elephant', 'camel', 'pigeon', 'chicken', 'duck', 'rat', 'emu', 'donkey', 'sheep', 'monkeyq', 'rabbit', 'fish', 'whale', 'shark'];

const S = Math.sin, abs = Math.abs;
// [leftHand, rightHand, elbowBendL, elbowBendR]  hands relative to body centre (0,-1.0)
function armPose(pose, t) {
  const b = S(t * 2.2) * 0.015;
  switch (pose) {
    case 'hold': return [[-0.44, 0.3 + b], [0.44, -0.02 + b], -0.1, 0.16];
    case 'present': return [[-0.44, 0.3], [0.78, -0.2 + b * 2], -0.1, 0.12];
    case 'point': return [[-0.44, 0.3], [0.88, -0.3 + S(t * 9) * 0.012], -0.1, 0.02];
    case 'cheer': case 'celebrate': return [[-0.62, -0.95 + S(t * 11) * 0.08], [0.62, -0.95 + S(t * 11 + 1) * 0.08], -0.16, 0.16];
    case 'handsup': return [[-0.6, -0.8 + b], [0.6, -0.8 - b], -0.2, 0.2];
    case 'wave': return [[-0.44, 0.3], [0.68 + S(t * 10) * 0.12, -0.8], -0.1, 0.2];
    case 'crossed': return [[0.16, -0.02], [-0.16, 0.06], -0.3, 0.3];
    case 'shrug': return [[-0.72, -0.18 + b * 2], [0.72, -0.18 + b * 2], -0.02, 0.02];
    case 'facepalm': return [[-0.44, 0.3], [0.08, -0.68], -0.1, 0.42];
    case 'think': return [[0.12, 0.05], [0.14, -0.42 + b], -0.22, 0.4];
    case 'shocked': return [[-0.36, -0.55 + S(t * 24) * 0.012], [0.36, -0.55 + S(t * 24 + 1) * 0.012], -0.34, 0.34];
    case 'angry': return [[-0.52, 0.12 + S(t * 20) * 0.015], [0.52, 0.12 - S(t * 20) * 0.015], -0.22, 0.22];
    case 'laugh': return [[-0.12, 0.12 + S(t * 14) * 0.03], [0.14, 0.12 + S(t * 14) * 0.03], -0.36, 0.36];
    case 'phone': return [[-0.44, 0.3], [0.38, -0.62], -0.1, 0.36];
    case 'walk': return [[-0.4 + S(t * 8) * 0.12, 0.26], [0.4 + S(t * 8) * 0.12, 0.26], -0.08, 0.08];
    case 'run': return [[-0.4 + S(t * 15) * 0.3, 0.02], [0.4 + S(t * 15) * 0.3, 0.02], -0.18, 0.18];
    case 'counting': return [[-0.16, 0.0], [0.2 + abs(S(t * 9)) * 0.1, -0.04], -0.28, 0.28];
    case 'salute': return [[-0.42, 0.34], [0.3, -0.88], -0.06, 0.44];
    case 'pray': return [[-0.05, -0.16], [0.05, -0.16], -0.34, 0.34];
    case 'write': return [[-0.22, 0.14], [0.26 + S(t * 13) * 0.04, 0.12 + S(t * 9) * 0.02], -0.22, 0.22];
    case 'whisper': return [[-0.44, 0.3], [0.42, -0.6], -0.1, 0.3];
    case 'carry': return [[-0.3, 0.12 + b], [0.3, 0.12 + b], -0.26, 0.26];
    case 'bow': return [[-0.1, 0.1], [0.7, 0.1], -0.3, 0.1];
    case 'dance': return [[-0.6, -0.5 + S(t * 9) * 0.4], [0.6, -0.5 - S(t * 9) * 0.4], -0.2, 0.2];
    case 'hips': return [[-0.34, 0.16], [0.34, 0.16], -0.36, 0.36];
    case 'shake': return [[-0.44, 0.3], [0.7, 0.02 + S(t * 13) * 0.05], -0.1, 0.06];
    case 'drive': return [[-0.24, -0.02 + S(t * 3) * 0.05], [0.24, -0.02 - S(t * 3) * 0.05], -0.26, 0.26];
    case 'fall': return [[-0.75, -0.5 + S(t * 18) * 0.12], [0.75, -0.5 - S(t * 18) * 0.12], -0.1, 0.1];
    default: return [[-0.43, 0.32 + b], [0.43, 0.32 + b], -0.1, 0.1];
  }
}
export function handPos(pose, t) { const a = armPose(pose, t); return a[1]; }

function limb(g, a, b, c, color, w = 0.09) { Q(g, a, b, c, INK, w + 0.075); Q(g, a, b, c, color, w); }

const BODY = 'M-0.3 -0.02 C-0.42 -0.02 -0.44 -0.34 -0.4 -0.58 C-0.36 -0.86 -0.2 -0.98 0 -0.98 C0.2 -0.98 0.36 -0.86 0.4 -0.58 C0.44 -0.34 0.42 -0.02 0.3 -0.02 Z';

function drawBody(g, s) {
  const c = s.color || '#33415c', o = s.outfit || 'plain', p = new Path2D(BODY);
  const skirt = o === 'dress' || o === 'gown' || o === 'robe';
  const path = skirt ? new Path2D(`M-0.24 -0.9 C-0.34 -0.6 ${o === 'gown' ? '-0.62 -0.1 -0.66 0.36 L0.66 0.36 C0.62 -0.1' : o === 'robe' ? '-0.44 -0.1 -0.48 0.4 L0.48 0.4 C0.44 -0.1' : '-0.5 -0.2 -0.54 0.16 L0.54 0.16 C0.5 -0.2'} 0.34 -0.6 0.24 -0.9 C0.1 -1 -0.1 -1 -0.24 -0.9 Z`) : p;
  g.fillStyle = o === 'prisoner' ? '#f1ece0' : o === 'labcoat' ? '#f4f4f0' : o === 'spacesuit' ? '#eceef2' : o === 'toga' ? '#f5efdf' : o === 'armor' ? '#a9b4c2' : c; g.fill(path);
  g.save(); g.clip(path);
  const shirt = s.shirt || '#f7f3e8', tie = s.tie || '#b3202c';
  if (['suit', 'coat', 'labcoat'].includes(o)) {
    P(g, [[-0.17, -1.05], [0.17, -1.05], [0, -0.42]], shirt, 0.03);
    if (s.tie !== 'none') P(g, [[-0.05, -0.92], [0.05, -0.92], [0.065, -0.56], [0, -0.46], [-0.065, -0.56]], tie, 0.022);
    P(g, [[-0.2, -1], [-0.27, -0.72], [-0.17, -0.7], [0, -0.4]], null, 0.03, false); P(g, [[0.2, -1], [0.27, -0.72], [0.17, -0.7], [0, -0.4]], null, 0.03, false);
    L(g, [[0, -0.42], [0, 0]], INK, 0.026); C(g, 0.07, -0.28, 0.022, '#f0d27a', 0.014); C(g, 0.07, -0.14, 0.022, '#f0d27a', 0.014);
    if (o === 'suit') P(g, [[0.2, -0.62], [0.31, -0.64], [0.28, -0.55]], '#fff', 0.018);
  } else if (o === 'vest') {
    g.fillStyle = shirt; g.fillRect(-1, -1.1, 2, 0.5); P(g, [[-0.5, -1.05], [-0.16, -1.05], [0, -0.5], [0.16, -1.05], [0.5, -1.05], [0.5, 0.1], [-0.5, 0.1]], c, 0.03);
    L(g, [[0, -0.5], [0, 0]], INK, 0.026); [-0.4, -0.27, -0.14].forEach(y => C(g, 0.07, y, 0.02, '#f0d27a', 0.014));
    P(g, [[-0.1, -0.98], [-0.1, -0.84], [0.1, -0.98], [0.1, -0.84]], tie, 0.02);
  } else if (o === 'uniform') {
    L(g, [[0, -0.95], [0, 0]], INK, 0.026); [-0.8, -0.64, -0.48, -0.14].forEach(y => { C(g, -0.09, y, 0.026, '#f0c94a', 0.014); C(g, 0.09, y, 0.026, '#f0c94a', 0.014); });
    R(g, -0.5, -0.37, 1, 0.11, '#4a2f1c', 0, 0.026); R(g, -0.06, -0.38, 0.12, 0.13, '#f0c94a', 0.01, 0.02);
    if (s.medals) for (let i = 0; i < Math.min(4, s.medals); i++) { R(g, 0.15 + (i % 2) * 0.1, -0.76 + (i >> 1) * 0.14, 0.055, 0.06, ['#c0392b', '#2c5fb3', '#2c8a4b', '#7b3fa0'][i], 0, 0.014); C(g, 0.178 + (i % 2) * 0.1, -0.675 + (i >> 1) * 0.14, 0.03, '#ffd34d', 0.014); }
  } else if (o === 'prisoner') { for (let y = -1; y < 0.1; y += 0.17) { g.fillStyle = '#2a2a33'; g.fillRect(-1, y, 2, 0.085); } }
  else if (o === 'apron') { R(g, -0.22, -0.66, 0.44, 0.8, '#f7f3e8', 0.05, 0.03); L(g, [[-0.22, -0.64], [-0.14, -0.96]], '#f7f3e8', 0.05); L(g, [[0.22, -0.64], [0.14, -0.96]], '#f7f3e8', 0.05); R(g, -0.12, -0.34, 0.24, 0.14, '#ebe4d2', 0.02, 0.022); }
  else if (o === 'overalls') { g.fillStyle = shirt; g.fillRect(-1, -1.1, 2, 0.45); R(g, -0.24, -0.72, 0.48, 0.5, c, 0.03, 0.03); L(g, [[-0.2, -0.7], [-0.2, -0.98]], INK, 0.07); L(g, [[0.2, -0.7], [0.2, -0.98]], INK, 0.07); C(g, -0.2, -0.66, 0.028, '#f0c94a', 0.014); C(g, 0.2, -0.66, 0.028, '#f0c94a', 0.014); }
  else if (o === 'armor') { L(g, [[-0.45, -0.5], [0, -0.38], [0.45, -0.5]], INK, 0.03); L(g, [[0, -0.95], [0, -0.38]], INK, 0.026); L(g, [[-0.45, -0.22], [0.45, -0.22]], INK, 0.03); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-0.28, -0.85, 0.07, 0.36); }
  else if (o === 'toga') { P(g, [[-0.5, -0.95], [-0.12, -1.05], [0.5, -0.2], [0.5, 0.05]], s.color || '#a3243b', 0.03); }
  else if (o === 'spacesuit') { R(g, -0.2, -0.64, 0.4, 0.28, '#cdd3dd', 0.04, 0.03); C(g, -0.1, -0.5, 0.04, '#e2473c', 0.02); C(g, 0.03, -0.5, 0.04, '#3b82d6', 0.02); R(g, 0.1, -0.56, 0.06, 0.12, '#f0c94a', 0, 0.018); }
  else if (o === 'sweater') { [-0.3, -0.5, -0.7].forEach(y => L(g, [[-0.5, y], [-0.25, y - 0.08], [0, y], [0.25, y - 0.08], [0.5, y]], shade(c, 0.45), 0.04)); }
  else if (o === 'tshirt') { E(g, 0, -0.98, 0.17, 0.1, s.skin, 0.026); if (s.logo) T(g, s.logo, 0, -0.5, 0.26, '#fff', { maxW: 0.5 }); }
  else if (o === 'gown') { L(g, [[-0.4, -0.52], [0.4, -0.52]], shade(c, 0.5), 0.07); for (let x = -0.4; x <= 0.4; x += 0.2) Q(g, [x * 0.5, -0.45], [x, -0.1], [x * 1.4, 0.36], INK, 0.018); E(g, 0, -0.95, 0.2, 0.1, s.skin, 0.024); }
  else if (o === 'dress' || o === 'robe') { L(g, [[-0.45, -0.46], [0.45, -0.46]], o === 'robe' ? '#e9d9a8' : shade(c, 0.5), 0.06); P(g, [[-0.1, -1], [0.1, -1], [0, -0.8]], shirt, 0.022); }
  g.restore();
  cel(g, path, 0.12);
  g.lineWidth = LW; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(path);
  if (s.scarf) { R(g, -0.24, -1.02, 0.48, 0.13, s.scarf, 0.06, 0.03); R(g, 0.05, -0.95, 0.12, 0.34, s.scarf, 0.03, 0.03); }
  return skirt;
}

const BROW = { neutral: [0, 0], smile: [0.02, 0], happy: [0.05, 0], laugh: [0.05, 0.02], shock: [0.12, 0], sad: [0.03, -0.09], cry: [0.03, -0.1], angry: [-0.03, 0.11], smirk: [0.02, 0.05], worried: [0.06, -0.07], determined: [-0.02, 0.09], excited: [0.09, 0], sleepy: [0.0, -0.02], shy: [0.04, -0.05], dead: [0, 0], love: [0.06, 0], greedy: [0.02, 0.07] };

function face(g, s, f, t, talk, dir, blink) {
  const x0 = dir * 0.12, [bl, ba] = BROW[f] || [0, 0], ex = 0.15;
  const sk = s.skin;
  // eyes
  const eye = (sx) => {
    const x = x0 + sx * ex, y = -0.02;
    if (f === 'dead') { L(g, [[x - 0.045, y - 0.05], [x + 0.045, y + 0.05]], INK, 0.035); L(g, [[x + 0.045, y - 0.05], [x - 0.045, y + 0.05]], INK, 0.035); return; }
    if (f === 'greedy') { C(g, x, y, 0.085, '#fff', 0.026); T(g, '$', x, y + 0.005, 0.14, '#1d8a42'); return; }
    if (f === 'love') { D(g, `M${x} ${y + 0.08} C${x - 0.14} ${y - 0.02} ${x - 0.06} ${y - 0.12} ${x} ${y - 0.04} C${x + 0.06} ${y - 0.12} ${x + 0.14} ${y - 0.02} ${x} ${y + 0.08}Z`, '#e2324a', 0.02); return; }
    if (['happy', 'laugh', 'excited'].includes(f) && f !== 'excited') { Q(g, [x - 0.06, y + 0.03], [x, y - 0.08], [x + 0.06, y + 0.03], INK, 0.036); return; }
    if (blink || f === 'sleepy') { L(g, [[x - 0.055, y + 0.01], [x + 0.055, y + 0.01]], INK, 0.032); return; }
    if (f === 'shock') { C(g, x, y, 0.1, '#fff', 0.03); C(g, x, y, 0.035, INK, 0); return; }
    E(g, x, y, 0.042, f === 'excited' ? 0.075 : 0.062, INK, 0); C(g, x + 0.014, y - 0.024, 0.013, '#fff', 0);
    if (f === 'angry' || f === 'determined' || f === 'smirk') { L(g, [[x - 0.065, y - 0.06 - sx * 0.02], [x + 0.065, y - 0.06 + sx * 0.02]], sk, 0.05); }
  };
  eye(-1); eye(1);
  for (const sx of [-1, 1]) { const x = x0 + sx * ex, y = -0.15 - bl; const lift = f === 'smirk' && sx > 0 ? -0.05 : 0; L(g, [[x - sx * 0.065, y + ba + lift], [x + sx * 0.075, y - ba * 0.35 + lift]], s.browColor || INK, 0.036); }
  if (s.monocle) { C(g, x0 + ex, -0.02, 0.11, 'rgba(200,235,255,.35)', 0.024); L(g, [[x0 + ex + 0.09, 0.05], [x0 + ex + 0.14, 0.3]], INK, 0.014); }
  if (s.glasses) { [-1, 1].forEach(k => C(g, x0 + k * ex, -0.02, 0.115, 'rgba(255,255,255,.28)', 0.028)); L(g, [[x0 - 0.04, -0.03], [x0 + 0.04, -0.03]], INK, 0.026); }
  if (s.eyepatch) { L(g, [[-0.4, -0.2], [0.4, 0.02]], INK, 0.03); E(g, x0 + ex, -0.03, 0.09, 0.1, INK, 0); }
  if (['smile', 'happy', 'laugh', 'shy', 'love', 'excited'].includes(f)) [-1, 1].forEach(k => E(g, x0 + k * 0.25, 0.09, 0.055, 0.035, 'rgba(235,90,90,.38)', 0));
  // mouth
  const y = 0.17, m = talk ? (abs(S(t * 17)) * 0.55 + abs(S(t * 11.3)) * 0.45) : 0;
  const open = (w, h, teeth = true) => { g.beginPath(); g.ellipse(x0, y, w, h, 0, 0, 7); g.fillStyle = '#5a1420'; g.fill(); g.save(); g.clip(); if (teeth && h > 0.04) { g.fillStyle = '#fff'; g.fillRect(-1, y - h, 2, h * 0.5); } g.fillStyle = '#e06a6a'; g.beginPath(); g.ellipse(x0, y + h, w * 0.7, h * 0.5, 0, 0, 7); g.fill(); g.restore(); g.beginPath(); g.ellipse(x0, y, w, h, 0, 0, 7); g.lineWidth = 0.028; g.strokeStyle = INK; g.stroke(); };
  if (s.moustache) moustache(g, s, x0, 0.085);
  if (talk) open(0.075 + m * 0.02, 0.02 + m * 0.075);
  else if (f === 'shock') open(0.07, 0.1, false);
  else if (f === 'laugh' || f === 'excited') D(g, `M${x0 - 0.14} ${y - 0.04} Q${x0} ${y} ${x0 + 0.14} ${y - 0.04} Q${x0 + 0.1} ${y + 0.14} ${x0} ${y + 0.14} Q${x0 - 0.1} ${y + 0.14} ${x0 - 0.14} ${y - 0.04}Z`, '#7a1c2a', 0.028);
  else if (['smile', 'happy', 'shy', 'love', 'greedy'].includes(f)) Q(g, [x0 - 0.1, y - 0.02], [x0, y + 0.07], [x0 + 0.1, y - 0.02], INK, 0.034);
  else if (f === 'smirk') Q(g, [x0 - 0.07, y + 0.02], [x0 + 0.04, y + 0.05], [x0 + 0.12, y - 0.05], INK, 0.034);
  else if (['sad', 'cry', 'worried', 'angry'].includes(f)) Q(g, [x0 - 0.09, y + 0.05], [x0, y - 0.045], [x0 + 0.09, y + 0.05], INK, 0.034);
  else L(g, [[x0 - 0.07, y], [x0 + 0.07, y]], INK, 0.034);
  if (f === 'cry') [-1, 1].forEach(k => { const d = (t * 0.7 + (k > 0 ? 0.4 : 0)) % 1; E(g, x0 + k * 0.19, 0.06 + d * 0.28, 0.026, 0.042, '#6cc4f5', 0.014); });
  if (f === 'worried' || f === 'shock') E(g, -0.32, -0.16 + ((t * 0.3) % 0.15), 0.03, 0.05, '#8fd6ff', 0.016);
}
function moustache(g, s, x, y) {
  const c = s.moustacheColor || s.hairColor || '#3a2416', k = s.moustache;
  if (k === 'handlebar') D(g, `M${x} ${y} C${x - 0.1} ${y - 0.05} ${x - 0.18} ${y + 0.08} ${x - 0.27} ${y - 0.05} C${x - 0.22} ${y + 0.12} ${x - 0.06} ${y + 0.09} ${x} ${y + 0.045} C${x + 0.06} ${y + 0.09} ${x + 0.22} ${y + 0.12} ${x + 0.27} ${y - 0.05} C${x + 0.18} ${y + 0.08} ${x + 0.1} ${y - 0.05} ${x} ${y}Z`, c, 0.018);
  else if (k === 'pencil') L(g, [[x - 0.1, y + 0.02], [x, y - 0.01], [x + 0.1, y + 0.02]], c, 0.03);
  else D(g, `M${x} ${y - 0.02} C${x - 0.08} ${y - 0.06} ${x - 0.16} ${y} ${x - 0.17} ${y + 0.07} L${x + 0.17} ${y + 0.07} C${x + 0.16} ${y} ${x + 0.08} ${y - 0.06} ${x} ${y - 0.02}Z`, c, 0.018);
}

function hairBack(g, s) {
  const c = s.hairColor || '#3a2416';
  if (s.hair === 'long') D(g, 'M-0.42 -0.1 C-0.5 0.3 -0.46 0.5 -0.4 0.62 L0.4 0.62 C0.46 0.5 0.5 0.3 0.42 -0.1Z', c);
  if (s.hair === 'bob') D(g, 'M-0.44 -0.1 C-0.52 0.2 -0.48 0.32 -0.4 0.36 L0.4 0.36 C0.48 0.32 0.52 0.2 0.44 -0.1Z', c);
  if (s.hair === 'ponytail') D(g, 'M-0.3 -0.2 C-0.8 -0.3 -0.72 0.3 -0.6 0.5 C-0.54 0.3 -0.5 0.1 -0.3 0Z', c);
  if (s.hair === 'afro') C(g, 0, -0.14, 0.6, c);
  if (s.hair === 'bun') C(g, 0, -0.5, 0.18, c);
  if (s.hair === 'wig') { [-1, 1].forEach(k => [0.0, 0.17, 0.34].forEach(y => E(g, k * 0.41, y, 0.13, 0.1, c, 0.03))); }
}
function hairFront(g, s) {
  const c = s.hairColor || '#3a2416', h = s.hair || 'bald', hatOn = s.hat && s.hat !== 'none';
  if (h === 'bald') return;
  if (hatOn && ['spiky', 'curly', 'slick', 'short', 'side'].includes(h)) { [-1, 1].forEach(k => R(g, k * 0.4 - 0.045, -0.2, 0.09, 0.22, c, 0.03, 0.026)); return; }
  if (h === 'short' || h === 'ponytail' || h === 'bun') D(g, 'M-0.42 -0.06 C-0.46 -0.5 -0.2 -0.52 0 -0.5 C0.24 -0.52 0.46 -0.46 0.42 -0.06 C0.36 -0.2 0.3 -0.24 0.18 -0.24 C0.02 -0.22 -0.2 -0.26 -0.3 -0.22 C-0.38 -0.2 -0.4 -0.14 -0.42 -0.06Z', c);
  if (h === 'slick') D(g, 'M-0.41 -0.1 C-0.44 -0.46 -0.18 -0.5 0.04 -0.49 C0.3 -0.48 0.44 -0.36 0.41 -0.1 C0.3 -0.3 -0.1 -0.36 -0.41 -0.1Z', c);
  if (h === 'side' || h === 'long' || h === 'bob') D(g, 'M-0.42 0.04 C-0.5 -0.46 -0.18 -0.54 0.04 -0.51 C0.34 -0.5 0.48 -0.34 0.42 0.04 C0.36 -0.16 0.2 -0.26 -0.12 -0.3 C-0.24 -0.22 -0.38 -0.16 -0.42 0.04Z', c);
  if (h === 'spiky') P(g, [[-0.42, -0.08], [-0.5, -0.36], [-0.32, -0.34], [-0.3, -0.6], [-0.12, -0.44], [0.02, -0.66], [0.14, -0.44], [0.32, -0.58], [0.32, -0.34], [0.5, -0.34], [0.42, -0.08], [0.24, -0.26], [-0.24, -0.26]], c);
  if (h === 'curly') { g.beginPath(); [[-0.37, -0.16], [-0.32, -0.34], [-0.17, -0.45], [0, -0.48], [0.17, -0.45], [0.32, -0.34], [0.37, -0.16]].forEach(([x, y]) => { g.moveTo(x + 0.14, y); g.arc(x, y, 0.14, 0, 7); }); g.lineWidth = LW * 2; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); }
  if (h === 'afro') D(g, 'M-0.42 -0.02 C-0.4 -0.4 0.4 -0.4 0.42 -0.02 C0.6 -0.5 0.2 -0.66 0 -0.66 C-0.2 -0.66 -0.6 -0.5 -0.42 -0.02Z', c, 0);
  if (h === 'wig') { [-0.27, -0.09, 0.09, 0.27].forEach((x, i) => E(g, x, -0.38 - (i % 3 ? 0.07 : 0), 0.14, 0.12, c, 0.03)); }
}

function hat(g, s) {
  const c = s.hatColor, b = s.hatBand || '#b3202c';
  switch (s.hat) {
    case 'tophat': D(g, 'M-0.32 -0.34 L-0.36 -0.98 Q0 -1.08 0.36 -0.98 L0.32 -0.34Z', c || '#23202b'); P(g, [[-0.325, -0.42], [0.325, -0.42], [0.335, -0.56], [-0.335, -0.56]], b, 0.03); E(g, 0, -0.33, 0.56, 0.085, c || '#23202b'); break;
    case 'bowler': D(g, 'M-0.38 -0.32 C-0.4 -0.8 0.4 -0.8 0.38 -0.32Z', c || '#33251f'); P(g, [[-0.375, -0.33], [0.375, -0.33], [0.385, -0.43], [-0.385, -0.43]], b, 0.026); E(g, 0, -0.31, 0.53, 0.075, c || '#33251f'); break;
    case 'fedora': case 'cowboy': case 'straw': { const k = c || { fedora: '#4a4038', cowboy: '#8a5a2e', straw: '#e6c66e' }[s.hat], w = s.hat === 'fedora' ? 0.56 : 0.72; D(g, 'M-0.36 -0.32 C-0.4 -0.7 -0.2 -0.86 -0.1 -0.76 Q0 -0.7 0.1 -0.76 C0.2 -0.86 0.4 -0.7 0.36 -0.32Z', k); P(g, [[-0.365, -0.33], [0.365, -0.33], [0.38, -0.44], [-0.38, -0.44]], b, 0.026); if (s.hat === 'cowboy') D(g, `M-${w} -0.48 Q-0.4 -0.24 0 -0.24 Q0.4 -0.24 ${w} -0.48 Q0.4 -0.36 0 -0.36 Q-0.4 -0.36 -${w} -0.48Z`, k); else E(g, 0, -0.32, w, 0.08, k); break; }
    case 'cap': D(g, 'M-0.42 -0.24 C-0.5 -0.62 0.4 -0.66 0.42 -0.24Z', c || '#7a5a34'); D(g, 'M-0.05 -0.26 Q0.4 -0.36 0.62 -0.18 Q0.3 -0.2 -0.05 -0.2Z', c ? shade(c, -0.2) : '#5e4426'); break;
    case 'beret': D(g, 'M-0.4 -0.3 C-0.7 -0.6 0.2 -0.74 0.46 -0.46 C0.5 -0.34 0.4 -0.28 0.36 -0.27Z', c || '#a3243b'); L(g, [[0, -0.6], [0.03, -0.7]], INK, 0.05); break;
    case 'crown': P(g, [[-0.36, -0.3], [-0.44, -0.72], [-0.2, -0.52], [0, -0.82], [0.2, -0.52], [0.44, -0.72], [0.36, -0.3]], c || '#f4c430'); [-0.22, 0, 0.22].forEach((x, i) => C(g, x, -0.4, 0.045, ['#d23a4a', '#3a7ed2', '#d23a4a'][i], 0.02)); break;
    case 'helmet': D(g, 'M-0.5 -0.22 C-0.5 -0.76 0.5 -0.76 0.5 -0.22 Q0 -0.32 -0.5 -0.22Z', c || '#5b6b3a'); break;
    case 'police': D(g, 'M-0.38 -0.32 C-0.4 -0.86 0.4 -0.86 0.38 -0.32Z', c || '#1f2f5c'); E(g, 0, -0.31, 0.48, 0.07, c || '#1f2f5c'); D(g, 'M0 -0.66 l0.05 0.1 0.1 0 -0.08 0.07 0.03 0.1 -0.1 -0.06 -0.1 0.06 0.03 -0.1 -0.08 -0.07 0.1 0Z', '#f0c94a', 0.02); break;
    case 'sailor': E(g, 0, -0.46, 0.4, 0.14, '#fff'); R(g, -0.38, -0.44, 0.76, 0.16, '#fff', 0.03); L(g, [[-0.34, -0.33], [0.34, -0.33]], '#27458c', 0.04); break;
    case 'captain': case 'pilot': if (s.hat === 'pilot') { D(g, 'M-0.44 0.1 C-0.52 -0.62 0.52 -0.62 0.44 0.1 C0.4 -0.1 0.36 -0.24 0.3 -0.26 L-0.3 -0.26 C-0.36 -0.24 -0.4 -0.1 -0.44 0.1Z', c || '#7a4a24'); [-0.16, 0.16].forEach(x => E(g, x, -0.36, 0.13, 0.09, '#a9dcf0', 0.036)); break; } E(g, 0, -0.52, 0.54, 0.17, c || '#fff'); R(g, -0.4, -0.46, 0.8, 0.17, '#1c2440', 0.03); E(g, 0, -0.27, 0.38, 0.07, INK); C(g, 0, -0.42, 0.075, '#f0c94a', 0.024); break;
    case 'chef': [-0.24, 0.24, 0].forEach((x, i) => C(g, x, -0.72 - (i === 2 ? 0.08 : 0), 0.22, '#fff')); R(g, -0.34, -0.66, 0.68, 0.36, '#fff', 0.03); g.fillStyle = '#fff'; g.fillRect(-0.3, -0.76, 0.6, 0.2); break;
    case 'hardhat': D(g, 'M-0.44 -0.26 C-0.44 -0.76 0.44 -0.76 0.44 -0.26Z', c || '#f2b81f'); R(g, -0.08, -0.68, 0.16, 0.36, shade('#f2b81f', 0.3), 0.05, 0.026); R(g, -0.52, -0.31, 1.04, 0.08, c || '#f2b81f', 0.04); break;
    case 'pirate': case 'bicorne': D(g, 'M-0.66 -0.26 C-0.5 -0.56 -0.3 -0.9 0 -0.88 C0.3 -0.9 0.5 -0.56 0.66 -0.26 Q0 -0.44 -0.66 -0.26Z', c || '#1e1a24'); if (s.hat === 'pirate') { C(g, 0, -0.62, 0.09, '#fff', 0.02); L(g, [[-0.12, -0.46], [0.12, -0.54]], '#fff', 0.035); L(g, [[0.12, -0.46], [-0.12, -0.54]], '#fff', 0.035); } else { C(g, 0, -0.62, 0.09, '#d23a4a', 0.02); C(g, 0, -0.62, 0.05, '#fff', 0); } break;
    case 'fez': P(g, [[-0.26, -0.34], [-0.2, -0.78], [0.2, -0.78], [0.26, -0.34]], c || '#a3243b'); Q(g, [0, -0.78], [0.3, -0.8], [0.32, -0.5], '#23202b', 0.035); break;
    case 'headscarf': D(g, 'M-0.44 0.34 C-0.62 -0.6 0.62 -0.6 0.44 0.34 L0.34 0.3 C0.42 -0.3 0.2 -0.34 0 -0.34 C-0.2 -0.34 -0.42 -0.3 -0.34 0.3Z', c || '#b8424f'); break;
    case 'knight': D(g, 'M-0.46 0.3 C-0.52 -0.62 0.52 -0.62 0.46 0.3 L0.3 0.4 L0.3 -0.16 L-0.3 -0.16 L-0.3 0.4Z', '#a9b4c2'); D(g, 'M0 -0.42 C-0.1 -0.9 -0.5 -0.8 -0.5 -0.5 C-0.34 -0.6 -0.14 -0.5 0 -0.42Z', '#c0392b'); break;
    case 'laurel': for (let i = -3; i <= 3; i++) if (i) E(g, i * 0.12, -0.42 + abs(i) * 0.055, 0.08, 0.04, '#5f9e3f', 0.02, i > 0 ? -0.6 : 0.6); break;
    case 'turban': D(g, 'M-0.46 -0.2 C-0.6 -0.74 0.6 -0.74 0.46 -0.2 Q0 -0.4 -0.46 -0.2Z', c || '#e8e0cc'); Q(g, [-0.44, -0.3], [0, -0.7], [0.4, -0.46], INK, 0.024); Q(g, [0.44, -0.3], [0.1, -0.6], [-0.36, -0.5], INK, 0.024); C(g, 0, -0.42, 0.06, '#d23a4a', 0.022); break;
    case 'party': P(g, [[-0.22, -0.4], [0.22, -0.4], [0, -0.95]], c || '#e2558a'); C(g, 0, -0.95, 0.07, '#ffd34d', 0.024); break;
    case 'space': C(g, 0, 0, 0.6, 'rgba(190,225,255,.22)'); Q(g, [-0.42, -0.2], [-0.36, -0.4], [-0.16, -0.48], '#fff', 0.05); break;
  }
}
function animalHead(g, s) {
  const c = s.skin, d = shade(c, -0.18), k = s.head;
  if (k === 'bear' || k === 'monkey') [-1, 1].forEach(x => { C(g, x * (k === 'bear' ? 0.31 : 0.43), k === 'bear' ? -0.34 : -0.04, 0.14, c); C(g, x * (k === 'bear' ? 0.31 : 0.43), k === 'bear' ? -0.34 : -0.04, 0.07, '#e8b89a', 0); });
  if (k === 'cat') [-1, 1].forEach(x => P(g, [[x * 0.4, -0.12], [x * 0.38, -0.58], [x * 0.1, -0.38]], c));
  if (k === 'pig') [-1, 1].forEach(x => P(g, [[x * 0.36, -0.2], [x * 0.46, -0.48], [x * 0.14, -0.38]], d));
  if (k === 'dog') [-1, 1].forEach(x => E(g, x * 0.42, 0.02, 0.12, 0.26, d, LW, x * -0.25));
  if (k === 'rabbit') [-1, 1].forEach(x => { E(g, x * 0.17, -0.68, 0.1, 0.34, c, LW, x * 0.12); E(g, x * 0.17, -0.68, 0.05, 0.24, '#f2b6b6', 0, x * 0.12); });
}
function snout(g, s, dir) {
  const x = dir * 0.14, k = s.head;
  if (k === 'pig') { E(g, x, 0.09, 0.13, 0.09, shade(s.skin, -0.12), 0.03); [-0.045, 0.045].forEach(d => E(g, x + d, 0.09, 0.02, 0.032, INK, 0)); return; }
  E(g, x, 0.13, 0.2, 0.15, shade(s.skin, 0.55), 0.026); E(g, x, 0.055, 0.065, 0.045, INK, 0);
}

// opts: {pose, face, t, talk, dir (-1..1 look), item(g) drawn in right hand, seed}
export function drawPerson(g, s0, o) {
  const s = { skin: '#fbeacb', ...s0 }, t = o.t + (o.seed || 0) * 1.7, pose = o.pose || 'idle', dir = o.dir || 0;
  const flip = o.flip ? -1 : 1;
  g.save(); g.scale(flip * (s.width || 1), 1);
  const walk = pose === 'walk' ? 8 : pose === 'run' ? 15 : 0;
  let bob = S(t * 2.2) * 0.012, lean = S(t * 1.3) * 0.012, legs = 0.52;
  if (walk) { bob = -abs(S(t * walk)) * (pose === 'run' ? 0.12 : 0.06); lean = pose === 'run' ? 0.14 : 0.04; }
  if (['cheer', 'celebrate', 'dance'].includes(pose)) bob = -abs(S(t * 7)) * 0.13;
  if (pose === 'laugh') bob = S(t * 14) * 0.022;
  if (pose === 'shocked') lean = S(t * 30) * 0.008 - 0.05;
  if (pose === 'sad') lean = 0.06;
  if (pose === 'bow') lean = 0.5;
  if (pose === 'kneel' || pose === 'sit') legs = 0.24;
  if (pose === 'lie') { g.translate(0.85, -0.36); g.rotate(-Math.PI / 2); }
  if (pose === 'fall') { g.translate(0, -1); g.rotate(t * 3); g.translate(0, 1); }
  const lc = s.pants || (s.outfit === 'prisoner' ? '#f1ece0' : s.outfit === 'spacesuit' ? '#eceef2' : s.outfit === 'armor' ? '#8b96a5' : shade(s.color && s.color.length === 7 ? s.color : '#33415c', -0.3));
  const skirt = ['gown', 'robe'].includes(s.outfit);
  if (!skirt) for (const k of [-1, 1]) {
    const sw = walk ? S(t * walk + (k > 0 ? Math.PI : 0)) : 0, fx = k * 0.17 + sw * (pose === 'run' ? 0.34 : 0.2), fy = -Math.max(0, walk ? Math.cos(t * walk + (k > 0 ? Math.PI : 0)) : 0) * 0.12;
    if (pose === 'sit') { limb(g, [k * 0.16, -legs - 0.04], [k * 0.36, -legs - 0.05], [k * 0.36, 0], lc); E(g, k * 0.42, -0.02, 0.12, 0.055, s.shoes || '#2a1d17', 0.03); continue; }
    if (pose === 'kneel') { limb(g, [k * 0.16, -legs], [k * 0.3, -0.02], [k * 0.05 - 0.2, -0.03], lc); continue; }
    limb(g, [k * 0.17, -legs - 0.05 + bob], [k * 0.19 + sw * 0.05, -0.26], [fx, fy - 0.04], lc); E(g, fx + 0.05, fy - 0.03, 0.12, 0.058, s.shoes || '#2a1d17', 0.03);
  }
  g.translate(0, -legs + 0.05 + bob); g.rotate(lean);
  if (s.cape) D(g, 'M-0.2 -0.92 C-0.6 -0.4 -0.7 0.2 -0.62 0.46 L0.62 0.46 C0.7 0.2 0.6 -0.4 0.2 -0.92Z', s.cape);
  const sq = 1 + S(t * 2.2) * 0.012; g.scale(1 / sq, sq);
  drawBody(g, s);
  // head
  g.save(); g.translate(dir * 0.03, -1.27); g.rotate(S(t * 1.7) * 0.02 + (o.talk ? S(t * 7) * 0.025 : 0) + (pose === 'sad' ? 0.1 : 0));
  const hs = s.headScale || 1; g.scale(hs, hs);
  hairBack(g, s);
  if (s.head && s.head !== 'human' && s.head !== 'robot') animalHead(g, s);
  if (s.beard) D(g, s.beard === 'long' ? 'M-0.4 0.02 C-0.44 0.5 -0.2 0.86 0 0.92 C0.2 0.86 0.44 0.5 0.4 0.02Z' : 'M-0.42 0 C-0.44 0.42 -0.2 0.56 0 0.56 C0.2 0.56 0.44 0.42 0.42 0Z', s.beardColor || s.hairColor || '#3a2416');
  const hp = new Path2D(); if (s.head === 'robot') hp.roundRect(-0.4, -0.38, 0.8, 0.76, 0.08); else hp.ellipse(0, 0, 0.43, 0.42, 0, 0, 7);
  g.fillStyle = s.skin; g.fill(hp); cel(g, hp, 0.24, 0.12);
  if (s.beard) { g.save(); g.clip(hp); D(g, 'M-0.5 0 C-0.3 0.1 -0.2 0.06 0 0.07 C0.2 0.06 0.3 0.1 0.5 0 L0.5 0.6 L-0.5 0.6Z', s.beardColor || s.hairColor || '#3a2416', 0.024); g.restore(); }
  g.lineWidth = LW; g.strokeStyle = INK; g.stroke(hp);
  if (s.head && s.head !== 'human' && s.head !== 'robot') snout(g, s, dir);
  const blink = ((t + (o.seed || 0)) % 3.1) < 0.12;
  if (s.beard && !o.talk && !s.moustache) E(g, dir * 0.12, 0.18, 0.13, 0.07, s.skin, 0);
  face(g, s, o.face || 'neutral', t, o.talk, dir, blink);
  hairFront(g, s); hat(g, s);
  g.restore();
  // arms in front
  const [lh, rh, le, re] = armPose(pose, t), ac = { vest: s.shirt || '#f7f3e8', prisoner: '#f1ece0', labcoat: '#f4f4f0', apron: s.color, armor: '#a9b4c2', spacesuit: '#eceef2', toga: s.skin, gown: s.skin, overalls: s.shirt || '#f7f3e8' }[s.outfit] || s.color || '#33415c';
  const sh = s.gloves || s.skin, y0 = -0.74, cy = -0.48;
  const arm = (k, h, e) => { const a = [k * 0.33, y0], c = [h[0], cy + h[1]], m = [(a[0] + c[0]) / 2 + e * 1.1, (a[1] + c[1]) / 2 + 0.12]; limb(g, a, m, c, ac); return c; };
  const l = arm(-1, lh, le); C(g, l[0], l[1], 0.085, sh, 0.034);
  const r = arm(1, rh, re);
  if (o.item) { g.save(); g.translate(r[0], r[1]); g.scale(flip, 1); o.item(g); g.restore(); }
  C(g, r[0], r[1], 0.085, sh, 0.034);
  if (pose === 'point') L(g, [r, [r[0] + 0.15, r[1] - 0.035]], INK, 0.085), L(g, [r, [r[0] + 0.14, r[1] - 0.033]], sh, 0.045);
  if (pose === 'carry' && o.carry) { g.save(); g.translate(0, cy + 0.14); g.scale(flip, 1); o.carry(g); g.restore(); }
  g.restore();
}

const QUAD = {
  bear: { c: '#7a4a28', L: 1.5, H: 0.85, leg: 0.5, head: 0.42, neck: 0.1, ear: 'round', tail: 'stub', sn: 1 },
  dog: { c: '#c48a4a', L: 0.95, H: 0.42, leg: 0.42, head: 0.27, neck: 0.18, ear: 'flop', tail: 'up', sn: 1 },
  cat: { c: '#e08a3a', L: 0.75, H: 0.32, leg: 0.28, head: 0.25, neck: 0.12, ear: 'point', tail: 'long' },
  horse: { c: '#8a5530', L: 1.6, H: 0.7, leg: 1.0, head: 0.3, neck: 0.75, ear: 'point', tail: 'hair', sn: 2, mane: '#2e1a10' },
  donkey: { c: '#8d8781', L: 1.25, H: 0.6, leg: 0.7, head: 0.29, neck: 0.5, ear: 'long', tail: 'thin', sn: 2, mane: '#3a3530' },
  cow: { c: '#f4f0e8', L: 1.6, H: 0.85, leg: 0.6, head: 0.34, neck: 0.25, ear: 'side', tail: 'thin', sn: 2, spots: '#2a2430', horn: 1 },
  pig: { c: '#f0a6a6', L: 1.1, H: 0.65, leg: 0.28, head: 0.34, neck: 0, ear: 'point', tail: 'curl', sn: 1 },
  goat: { c: '#e9e2d2', L: 0.95, H: 0.5, leg: 0.5, head: 0.25, neck: 0.38, ear: 'side', tail: 'stub', sn: 1, horn: 2 },
  sheep: { c: '#f6f2e6', L: 1.1, H: 0.72, leg: 0.36, head: 0.25, neck: 0.15, ear: 'side', tail: 'stub', wool: 1, headC: '#3b3438' },
  lion: { c: '#d9a044', L: 1.4, H: 0.62, leg: 0.55, head: 0.34, neck: 0.25, ear: 'round', tail: 'tuft', sn: 1, maneR: '#8a4a1c' },
  elephant: { c: '#8f97a6', L: 2.0, H: 1.3, leg: 0.75, head: 0.55, neck: 0.1, ear: 'big', tail: 'thin', trunk: 1 },
  camel: { c: '#cfa05e', L: 1.5, H: 0.65, leg: 1.0, head: 0.27, neck: 0.8, ear: 'round', tail: 'thin', sn: 2, hump: 1 },
  rat: { c: '#8c8088', L: 0.5, H: 0.25, leg: 0.1, head: 0.17, neck: 0, ear: 'round', tail: 'long', sn: 1 },
  monkeyq: { c: '#7c5230', L: 0.7, H: 0.4, leg: 0.4, head: 0.28, neck: 0.12, ear: 'round', tail: 'long', sn: 1 },
  rabbit: { c: '#d8cfc4', L: 0.55, H: 0.36, leg: 0.16, head: 0.23, neck: 0.1, ear: 'tall', tail: 'stub' },
};
// Side-on animal facing right (flip to face left). opts {t, moving, face, item}
export function drawAnimal(g, kind, s, o) {
  const t = o.t + (o.seed || 0), mv = o.moving ? 1 : 0; g.save(); if (o.flip) g.scale(-1, 1);
  if (['pigeon', 'chicken', 'duck', 'emu'].includes(kind)) {
    const c = s.color || { pigeon: '#8b93a8', chicken: '#fbf6ea', duck: '#f3d04a', emu: '#6a5238' }[kind], big = kind === 'emu', lg = big ? 0.8 : 0.14, nk = big ? 0.95 : 0.24, bw = big ? 0.55 : 0.26, bh = big ? 0.4 : 0.19;
    for (const k of [-1, 1]) L(g, [[k * 0.07, -lg - 0.05], [k * 0.07 + mv * S(t * 14 + k * 1.57) * lg * 0.4, -0.02], [k * 0.07 + 0.12 + mv * S(t * 14 + k * 1.57) * lg * 0.4, -0.02]], big ? '#4a3a28' : '#e08a2a', big ? 0.07 : 0.045);
    P(g, [[-bw * 0.7, -lg - bh * 1.2], [-bw * 1.7, -lg - bh * 1.7], [-bw * 0.8, -lg - bh * 0.5]], shade(c, -0.2));
    const hx = bw * 0.95 + mv * S(t * 14) * 0.04, hy = -lg - bh - nk + S(t * 3) * 0.02; Q(g, [bw * 0.6, -lg - bh], [bw * 1.05, -lg - bh - nk * 0.4], [hx, hy], INK, big ? 0.24 : 0.2); 
    E(g, 0, -lg - bh, bw, bh, c); Q(g, [bw * 0.6, -lg - bh], [bw * 1.05, -lg - bh - nk * 0.4], [hx, hy], kind === 'pigeon' ? '#4f8a78' : c, big ? 0.16 : 0.13);
    E(g, -bw * 0.15, -lg - bh * 1.05, bw * 0.6, bh * 0.55, shade(c, -0.14), 0.03, 0.15 + (o.pose === 'cheer' ? S(t * 20) * 0.6 : 0));
    if (kind === 'chicken') D(g, `M${hx - 0.08} ${hy - 0.08} q0.02 -0.12 0.06 -0.03 q0.04 -0.1 0.06 0 q0.06 -0.06 0.05 0.05Z`, '#d9352f', 0.022);
    P(g, [[hx + 0.09, hy - 0.05], [hx + 0.27, hy + 0.01], [hx + 0.09, hy + 0.05]], '#e89a2c', 0.026); C(g, hx, hy, 0.125, c); C(g, hx + 0.05, hy - 0.025, 0.026, INK, 0);
    if (o.face === 'angry') L(g, [[hx - 0.03, hy - 0.1], [hx + 0.1, hy - 0.05]], INK, 0.03);
    g.restore(); return;
  }
  if (['fish', 'whale', 'shark'].includes(kind)) {
    const c = s.color || { fish: '#f08a3c', whale: '#4c79a8', shark: '#7f8ea0' }[kind], k = { fish: 0.35, whale: 1.6, shark: 1 }[kind], w = S(t * 5) * 0.12; g.translate(0, -k * 0.6); g.scale(k, k);
    P(g, [[-0.85, 0], [-1.35, -0.38 + w], [-1.2, 0 + w], [-1.35, 0.38 + w]], shade(c, -0.1), LW / k); if (kind === 'shark') P(g, [[-0.2, -0.38], [0, -0.82], [0.2, -0.36]], c, LW / k);
    D(g, 'M-0.95 0 C-0.6 -0.6 0.6 -0.65 1 -0.05 C0.7 0.55 -0.5 0.5 -0.95 0Z', c, LW / k); D(g, 'M-0.6 0.18 C0 0.3 0.6 0.25 0.92 0.04 C0.6 0.5 -0.3 0.46 -0.6 0.18Z', '#f2f0ea', 0.02); C(g, 0.6, -0.12, 0.05, INK, 0); L(g, [[0.62, 0.08], [0.88, 0.03]], INK, 0.03); g.restore(); return;
  }
  const q = QUAD[kind] || QUAD.dog, c = s.color || q.c, hl = q.L / 2, top = -q.leg - q.H, br = S(t * 2.5) * 0.012;
  const legx = [-hl * 0.72, -hl * 0.42, hl * 0.42, hl * 0.72];
  legx.forEach((x, i) => { const sw = mv ? S(t * 11 + i * 1.9) * q.leg * 0.35 : 0, w = Math.max(0.1, q.H * 0.2); limb(g, [x, -q.leg - q.H * 0.3], [x + sw * 0.2, -q.leg * 0.5], [x + sw, -0.05], i % 2 ? c : (typeof c === 'string' && c.length === 7 ? shade(c, -0.18) : c), w); L(g, [[x + sw - w * 0.4, -0.035], [x + sw + w * 0.7, -0.035]], INK, 0.07); });
  g.translate(0, mv ? -abs(S(t * 11)) * 0.05 : br);
  const wag = S(t * 9) * 0.12, tx = -hl, ty = top + q.H * 0.3;
  if (q.tail === 'long' || q.tail === 'thin' || q.tail === 'tuft') { const e = q.tail === 'long' ? [tx - 0.35, ty - 0.5 + wag] : [tx - 0.22, ty + q.H * 0.7 + wag * 0.3]; Q(g, [tx, ty], [tx - 0.45, ty], e, INK, 0.12); Q(g, [tx, ty], [tx - 0.45, ty], e, kind === 'rat' ? '#e0a6a6' : c, 0.055); if (q.tail !== 'long') C(g, ...e, 0.07, q.maneR || INK, 0.02); }
  if (q.tail === 'up') { Q(g, [tx + 0.1, ty], [tx - 0.2, ty - 0.1], [tx - 0.2 + wag, ty - 0.4], INK, 0.15); Q(g, [tx + 0.1, ty], [tx - 0.2, ty - 0.1], [tx - 0.2 + wag, ty - 0.4], c, 0.08); }
  if (q.tail === 'hair') D(g, `M${tx + 0.08} ${ty - 0.1} C${tx - 0.5} ${ty - 0.1} ${tx - 0.3 + wag * 0.4} ${ty + 0.6} ${tx - 0.38} ${ty + 0.8} C${tx - 0.1} ${ty + 0.6} ${tx} ${ty + 0.3} ${tx + 0.08} ${ty + 0.1}Z`, q.mane);
  if (q.tail === 'stub') C(g, tx - 0.02, ty, 0.1, c); if (q.tail === 'curl') { Q(g, [tx, ty], [tx - 0.25, ty - 0.2], [tx - 0.08, ty - 0.22], INK, 0.05); }
  const hx = hl + q.head * (q.neck > 0.4 ? 0.75 : 0.45), hy = top + q.H * 0.2 - q.neck + S(t * 1.8) * 0.02;
  if (q.neck > 0.1) { L(g, [[hl * 0.72, top + q.H * 0.4], [hx - q.head * 0.25, hy + 0.05]], INK, q.head * 1.1 + 0.08); }
  const body = new Path2D(); if (q.hump) body.addPath(new Path2D(`M${-hl} ${top + q.H * 0.5} C${-hl} ${top} ${-hl * 0.4} ${top + 0.05} ${-hl * 0.25} ${top - 0.42} C0 ${top - 0.6} ${hl * 0.2} ${top - 0.3} ${hl * 0.4} ${top + 0.03} C${hl} ${top} ${hl} ${top + q.H} ${hl * 0.6} ${top + q.H} L${-hl * 0.6} ${top + q.H} C${-hl} ${top + q.H} ${-hl} ${top + q.H * 0.7} ${-hl} ${top + q.H * 0.5}Z`)); else body.roundRect(-hl, top, q.L, q.H, q.H * 0.48);
  if (q.wool) { g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; g.moveTo(Math.cos(a) * hl * 0.8 + 0.19, top + q.H / 2 + S(a) * q.H * 0.38); g.arc(Math.cos(a) * hl * 0.8, top + q.H / 2 + S(a) * q.H * 0.38, 0.19, 0, 7); } g.lineWidth = LW * 2; g.strokeStyle = INK; g.stroke(); g.fillStyle = c; g.fill(); g.fillRect(-hl * 0.8, top + 0.1, q.L * 0.8, q.H - 0.2); }
  else { g.fillStyle = c; g.fill(body); g.save(); g.clip(body); if (q.spots) [[-0.45, 0.2, 0.26], [0.1, 0.6, 0.22], [0.5, 0.15, 0.2]].forEach(([x, y, r]) => E(g, x, top + y * q.H, r, r * 0.8, q.spots, 0)); g.fillStyle = 'rgba(23,10,40,.15)'; g.fillRect(-3, top + q.H * 0.66, 6, 2); g.restore(); g.lineWidth = LW; g.strokeStyle = INK; g.stroke(body); }
  if (q.neck > 0.1) { L(g, [[hl * 0.72, top + q.H * 0.4], [hx - q.head * 0.25, hy + 0.05]], c, q.head * 1.1); if (q.mane) L(g, [[hl * 0.42, top + 0.02], [hx - q.head * 0.85, hy - q.head * 0.6]], q.mane, 0.14); }
  if (q.maneR) C(g, hx - 0.08, hy, q.head * 1.5, q.maneR);
  const hc = q.headC || c, h = q.head;
  if (q.ear === 'big') { E(g, hx - h * 0.75, hy + 0.05, h * 0.7, h * 0.95, shade(c, -0.1), LW, 0.15 + S(t * 2) * 0.08); }
  if (q.ear === 'round') { C(g, hx - h * 0.55, hy - h * 0.8, h * 0.34, hc); C(g, hx + h * 0.3, hy - h * 0.9, h * 0.32, hc); }
  if (q.ear === 'point') { P(g, [[hx - h * 0.8, hy - h * 0.4], [hx - h * 0.55, hy - h * 1.5], [hx - h * 0.05, hy - h * 0.85]], hc); P(g, [[hx + h * 0.05, hy - h * 0.85], [hx + h * 0.45, hy - h * 1.45], [hx + h * 0.65, hy - h * 0.6]], hc); }
  if (q.ear === 'long' || q.ear === 'tall') [-0.45, 0.15].forEach(x => E(g, hx + x * h, hy - h * 1.6, h * 0.24, h * 0.85, hc, LW, x * 0.4));
  if (q.ear === 'side') E(g, hx - h * 1.0, hy - h * 0.3, h * 0.42, h * 0.2, hc, LW, 0.4);
  if (q.horn) [-0.35, 0.3].forEach(x => Q(g, [hx + x * h, hy - h * 0.8], [hx + x * h - 0.05, hy - h * 1.3], [hx + x * h + (q.horn > 1 ? -0.22 : 0.12), hy - h * 1.5], INK, 0.1));
  if (q.trunk) { const tw = S(t * 2.4) * 0.12; for (const [cc, w] of [[INK, 0.34], [c, 0.26]]) { g.beginPath(); g.moveTo(hx + h * 0.6, hy + 0.1); g.bezierCurveTo(hx + h * 1.5, hy + 0.3, hx + h * 1.1, hy + 1, hx + h * 1.5 + tw, hy + 1.15); g.lineWidth = w; g.strokeStyle = cc; g.lineCap = 'round'; g.stroke(); } Q(g, [hx + h * 0.3, hy + h * 0.5], [hx + h * 0.8, hy + h * 1.1], [hx + h * 1.2, hy + h * 0.7], INK, 0.13); Q(g, [hx + h * 0.3, hy + h * 0.5], [hx + h * 0.8, hy + h * 1.1], [hx + h * 1.2, hy + h * 0.7], '#fff8e4', 0.07); }
  E(g, hx, hy, h, h * 0.92, hc);
  if (q.sn) { const l = q.sn === 2 ? 1 : 0.72; E(g, hx + h * l, hy + h * 0.28, h * (q.sn === 2 ? 0.68 : 0.5), h * 0.42, kind === 'pig' ? shade(c, -0.12) : shade(hc.length === 7 ? hc : '#aaaaaa', 0.4), LW * 0.8, q.sn === 2 ? 0.35 : 0); E(g, hx + h * (l + (q.sn === 2 ? 0.45 : 0.36)), hy + h * (q.sn === 2 ? 0.3 : 0.12), h * 0.14, h * 0.11, INK, 0); }
  if (kind === 'horse' || kind === 'donkey') D(g, `M${hx - h * 0.6} ${hy - h * 0.7} q${h * 0.7} ${-h * 0.6} ${h * 0.9} ${h * 0.5} q${-h * 0.4} ${-h * 0.2} ${-h * 0.9} ${-h * 0.5}Z`, q.mane, 0.026);
  const ec = q.headC ? '#fff' : INK, eyex = hx + h * 0.28, eyey = hy - h * 0.18;
  if (((t) % 3) < 0.12) L(g, [[eyex - 0.05, eyey], [eyex + 0.05, eyey]], ec, 0.03); else if (o.face === 'shock') { C(g, eyex, eyey, 0.08, '#fff', 0.024); C(g, eyex, eyey, 0.028, INK, 0); } else { E(g, eyex, eyey, 0.036, 0.055, ec, 0); if (!q.headC) C(g, eyex + 0.012, eyey - 0.02, 0.012, '#fff', 0); }
  if (['angry', 'determined'].includes(o.face)) L(g, [[eyex - 0.1, eyey - 0.13], [eyex + 0.1, eyey - 0.06]], INK, 0.036);
  if (['sad', 'worried', 'cry'].includes(o.face)) L(g, [[eyex - 0.1, eyey - 0.07], [eyex + 0.1, eyey - 0.13]], INK, 0.036);
  if (['happy', 'smile', 'laugh', 'excited'].includes(o.face) && q.sn === 1) Q(g, [hx + h * 0.35, hy + h * 0.5], [hx + h * 0.7, hy + h * 0.85], [hx + h * 1.0, hy + h * 0.45], INK, 0.032);
  if (s.hat && s.hat !== 'none') { g.save(); g.translate(hx, hy); g.scale(h / 0.43, h / 0.43); hat(g, s); g.restore(); }
  if (o.item) { g.save(); g.translate(hx + h * 1.2, hy + h * 0.5); o.item(g); g.restore(); }
  g.restore();
}
