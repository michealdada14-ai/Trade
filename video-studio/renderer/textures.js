// Procedural canvas textures: faces, outfits, and set surfaces.
import * as THREE from 'three';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function tex(c, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  return t;
}

// Small deterministic RNG
export function rng(seed) {
  let s = typeof seed === 'string' ? [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) : seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return '#' + c.getHexString();
}
export { shade };

// ---------------------------------------------------------------- FACES
// expr: neutral smile happy laugh shock sad cry angry smirk worried determined excited sleepy
export function drawFace(o) {
  const W = 300, H = 270;
  const [c, g] = canvas(W, H);
  g.fillStyle = o.skin; g.fillRect(0, 0, W, H);
  const expr = o.expr || 'neutral';
  const dark = '#1d1410';
  const brow = shade(o.hairColor || '#2b1b12', -0.08);
  const eyeY = H * 0.47, exL = W * 0.32, exR = W * 0.68;
  const rx = W * 0.085, ry = H * 0.125;

  // blush
  if (['happy', 'laugh', 'shock', 'excited', 'smile', 'shy'].includes(expr) || o.blush) {
    g.fillStyle = 'rgba(255,110,130,0.35)';
    for (const x of [exL - 8, exR + 8]) { g.beginPath(); g.ellipse(x, H * 0.66, 26, 12, 0, 0, Math.PI * 2); g.fill(); }
  }

  // brows
  g.strokeStyle = brow; g.lineWidth = 9; g.lineCap = 'round';
  const browY = eyeY - ry - 16;
  const browShape = {
    neutral: [0, 0], smile: [0, 0], happy: [-4, -4], laugh: [-6, -6], shock: [-16, -16], excited: [-10, -10],
    sad: [-12, 6], cry: [-14, 6], worried: [-12, 6], angry: [10, -6], determined: [6, -2], smirk: [-12, 4], sleepy: [4, 4], shy: [-6, 2],
  }[expr] || [0, 0];
  // [inner offset, outer offset]  (negative = up)
  for (const side of [-1, 1]) {
    const cx = side < 0 ? exL : exR;
    let inner = browShape[0], outer = browShape[1];
    if (expr === 'smirk' && side > 0) { inner = 4; outer = 4; }
    g.beginPath();
    g.moveTo(cx - side * 30, browY + outer);
    g.quadraticCurveTo(cx, browY - 6 + (inner + outer) / 2, cx + side * 26, browY + inner);
    g.stroke();
  }

  // eyes
  const drawEye = (cx, side) => {
    if (['happy', 'laugh'].includes(expr)) {
      g.strokeStyle = dark; g.lineWidth = 9;
      g.beginPath(); g.arc(cx, eyeY + 10, rx * 0.95, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      return;
    }
    if (expr === 'sleepy') {
      g.strokeStyle = dark; g.lineWidth = 8;
      g.beginPath(); g.moveTo(cx - rx, eyeY + 4); g.lineTo(cx + rx, eyeY + 4); g.stroke();
      return;
    }
    const big = expr === 'shock' ? 1.12 : 1;
    const erx = rx * big, ery = ry * big;
    // sclera
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(cx, eyeY, erx, ery, 0, 0, Math.PI * 2); g.fill();
    // iris
    const irisScale = expr === 'shock' ? 0.48 : 0.82;
    const irx = erx * irisScale, iry = ery * irisScale * 1.05;
    const grad = g.createLinearGradient(0, eyeY - iry, 0, eyeY + iry);
    grad.addColorStop(0, shade(o.eyeColor || '#5a3b1c', -0.22));
    grad.addColorStop(1, shade(o.eyeColor || '#5a3b1c', 0.18));
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(cx, eyeY + 3, irx, iry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#120c0a';
    g.beginPath(); g.ellipse(cx, eyeY + 4, irx * 0.45, iry * 0.5, 0, 0, Math.PI * 2); g.fill();
    // highlights
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(cx - irx * 0.35, eyeY - iry * 0.35, irx * 0.32, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + irx * 0.35, eyeY + iry * 0.4, irx * 0.15, 0, Math.PI * 2); g.fill();
    if (expr === 'excited') {
      g.fillStyle = '#fff6b0';
      star(g, cx, eyeY + 2, irx * 0.55);
    }
    // eyelids
    let lid = { angry: 0.38, smirk: 0.42, determined: 0.16, sad: 0.2, cry: 0.2, worried: 0.1 }[expr] || 0;
    if (lid) {
      g.fillStyle = o.skin;
      g.save(); g.beginPath(); g.ellipse(cx, eyeY, erx + 1, ery + 1, 0, 0, Math.PI * 2); g.clip();
      const tilt = expr === 'angry' ? side * -10 : expr === 'sad' || expr === 'cry' || expr === 'worried' ? side * 8 : 0;
      const ly = eyeY - ery + ery * 2 * lid;
      g.beginPath();
      g.moveTo(cx - erx - 2, ly - tilt); g.lineTo(cx + erx + 2, ly + tilt);
      g.lineTo(cx + erx + 2, eyeY - ery - 4); g.lineTo(cx - erx - 2, eyeY - ery - 4); g.closePath(); g.fill();
      g.restore();
      g.strokeStyle = dark; g.lineWidth = 6;
      g.beginPath(); g.moveTo(cx - erx, ly - tilt); g.lineTo(cx + erx, ly + tilt); g.stroke();
    } else {
      // upper lash line
      g.strokeStyle = dark; g.lineWidth = o.lashes ? 8 : 6;
      g.beginPath(); g.ellipse(cx, eyeY, erx, ery, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      if (o.lashes) {
        g.lineWidth = 5;
        g.beginPath(); g.moveTo(cx + side * erx * 0.9, eyeY - ery * 0.45); g.lineTo(cx + side * (erx + 10), eyeY - ery * 0.8); g.stroke();
      }
    }
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, eyeY, erx, ery, 0, 0, Math.PI * 2); g.stroke();
  };
  drawEye(exL, -1); drawEye(exR, 1);

  if (o.glasses) {
    g.strokeStyle = '#222'; g.lineWidth = 5;
    for (const cx of [exL, exR]) { g.beginPath(); g.arc(cx, eyeY + 2, rx * 1.55, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(exL + rx * 1.55, eyeY); g.lineTo(exR - rx * 1.55, eyeY); g.stroke();
    g.fillStyle = 'rgba(200,230,255,0.15)';
    for (const cx of [exL, exR]) { g.beginPath(); g.arc(cx, eyeY + 2, rx * 1.5, 0, Math.PI * 2); g.fill(); }
  }

  // tears
  if (expr === 'cry') {
    g.fillStyle = 'rgba(120,190,255,0.85)';
    for (const cx of [exL, exR]) { g.fillRect(cx - 5, eyeY + ry - 4, 10, H * 0.32); }
  }

  // mouth
  const my = H * 0.79, mx = W / 2;
  g.strokeStyle = dark; g.lineWidth = 7; g.lineCap = 'round';
  const open = o.mouthOpen;
  const filledMouth = (w, h, smileCurve = true) => {
    g.fillStyle = '#5a1616';
    g.beginPath();
    if (smileCurve) { g.moveTo(mx - w, my - h * 0.3); g.quadraticCurveTo(mx, my - h * 0.5, mx + w, my - h * 0.3); g.quadraticCurveTo(mx + w * 0.8, my + h, mx, my + h); g.quadraticCurveTo(mx - w * 0.8, my + h, mx - w, my - h * 0.3); }
    else g.ellipse(mx, my, w, h, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e46a7a';
    g.beginPath(); g.ellipse(mx, my + h * 0.55, w * 0.5, h * 0.3, 0, 0, Math.PI * 2); g.fill();
    if (smileCurve) { g.fillStyle = '#fff'; g.fillRect(mx - w * 0.75, my - h * 0.3, w * 1.5, h * 0.25); }
  };
  switch (expr) {
    case 'laugh': case 'excited': filledMouth(34, 28); break;
    case 'happy': open ? filledMouth(28, 22) : (g.beginPath(), g.arc(mx, my - 14, 26, Math.PI * 0.15, Math.PI * 0.85), g.stroke()); break;
    case 'shock': filledMouth(open ? 16 : 13, open ? 22 : 17, false); break;
    case 'sad': case 'cry': case 'worried':
      if (open) filledMouth(16, 12, false);
      else { g.beginPath(); g.arc(mx, my + 18, 20, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
      break;
    case 'angry':
      if (open) filledMouth(24, 14, false);
      else { g.beginPath(); g.moveTo(mx - 22, my + 4); g.lineTo(mx + 22, my); g.stroke(); }
      break;
    case 'smirk':
      g.beginPath(); g.moveTo(mx - 18, my + 2); g.quadraticCurveTo(mx + 8, my + 6, mx + 24, my - 10); g.stroke();
      if (open) filledMouth(12, 9, false);
      break;
    case 'smile': case 'shy':
      if (open) filledMouth(22, 16);
      else { g.beginPath(); g.arc(mx, my - 12, 22, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
      break;
    default:
      if (open) filledMouth(14, 11, false);
      else { g.beginPath(); g.moveTo(mx - 13, my); g.lineTo(mx + 13, my); g.stroke(); }
  }
  // sweat drop for worried
  if (expr === 'worried') {
    g.fillStyle = 'rgba(140,200,255,0.9)';
    g.beginPath(); g.ellipse(W * 0.88, H * 0.3, 9, 14, 0, 0, Math.PI * 2); g.fill();
  }
  return c;
}

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.35 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}

// ---------------------------------------------------------------- OUTFITS
export function crest(g, x, y, s, letter, gold = '#e8c25a', fill = '#0d3b2e') {
  g.fillStyle = gold;
  g.beginPath();
  g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s * 0.2);
  g.quadraticCurveTo(x + s * 0.8, y + s * 1.1, x, y + s * 1.4);
  g.quadraticCurveTo(x - s * 0.8, y + s * 1.1, x - s, y + s * 0.2); g.closePath(); g.fill();
  g.fillStyle = fill;
  g.save(); g.translate(x, y); g.scale(0.78, 0.78); g.translate(-x, -y);
  g.beginPath();
  g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s * 0.2);
  g.quadraticCurveTo(x + s * 0.8, y + s * 1.1, x, y + s * 1.4);
  g.quadraticCurveTo(x - s * 0.8, y + s * 1.1, x - s, y + s * 0.2); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = gold; g.font = `bold ${s * 1.3}px Cinzel, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, x, y + s * 0.15);
}

export function torsoFront(o) {
  const S = 256;
  const [c, g] = canvas(S, S);
  const main = o.color;
  g.fillStyle = main; g.fillRect(0, 0, S, S);
  const vShirt = (depth, shirt = '#f4f1ea') => {
    g.fillStyle = shirt;
    g.beginPath(); g.moveTo(S * 0.3, 0); g.lineTo(S * 0.7, 0); g.lineTo(S * 0.5, S * depth); g.closePath(); g.fill();
  };
  const tie = (col, stripe, len = 0.58) => {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(S * 0.46, S * 0.04); g.lineTo(S * 0.54, S * 0.04); g.lineTo(S * 0.56, S * len); g.lineTo(S * 0.5, S * (len + 0.05)); g.lineTo(S * 0.44, S * len); g.closePath(); g.fill();
    if (stripe) {
      g.save(); g.clip(); g.strokeStyle = stripe; g.lineWidth = 5;
      for (let y = -40; y < S; y += 20) { g.beginPath(); g.moveTo(S * 0.4, y); g.lineTo(S * 0.6, y + 22); g.stroke(); }
      g.restore();
    }
  };
  const lapels = (col, trim) => {
    g.strokeStyle = col; g.lineWidth = 14;
    g.beginPath(); g.moveTo(S * 0.26, 0); g.lineTo(S * 0.48, S * 0.62); g.stroke();
    g.beginPath(); g.moveTo(S * 0.74, 0); g.lineTo(S * 0.52, S * 0.62); g.stroke();
    if (trim) {
      g.strokeStyle = trim; g.lineWidth = 3;
      g.beginPath(); g.moveTo(S * 0.3, 0); g.lineTo(S * 0.5, S * 0.6); g.lineTo(S * 0.7, 0); g.stroke();
    }
  };
  const buttons = (col, xs = [0.5], ys = [0.72, 0.86]) => {
    g.fillStyle = col;
    for (const x of xs) for (const y of ys) { g.beginPath(); g.arc(S * x, S * y, 6, 0, Math.PI * 2); g.fill(); }
  };
  switch (o.outfit) {
    case 'uniform': {
      vShirt(0.62); tie(o.tie || '#16264a', o.tieStripe || '#e8c25a');
      lapels(shade(main, -0.08), o.trim || '#e8c25a');
      crest(g, S * 0.75, S * 0.3, 16, o.crestLetter || 'W', o.trim || '#e8c25a', shade(main, -0.15));
      buttons('#e8c25a', [0.5], [0.74, 0.88]);
      g.strokeStyle = shade(main, -0.12); g.lineWidth = 3;
      g.beginPath(); g.moveTo(S * 0.15, S * 0.62); g.lineTo(S * 0.35, S * 0.62); g.stroke();
      break;
    }
    case 'suit':
      vShirt(0.55); tie(o.tie || '#111', null, 0.52);
      lapels(shade(main, 0.06), null);
      g.fillStyle = '#fff'; g.fillRect(S * 0.72, S * 0.26, 26, 8);
      buttons(shade(main, 0.15), [0.5], [0.7]);
      if (o.watchChain) { g.strokeStyle = '#e8c25a'; g.lineWidth = 3; g.beginPath(); g.moveTo(S * 0.55, S * 0.75); g.quadraticCurveTo(S * 0.68, S * 0.88, S * 0.8, S * 0.76); g.stroke(); }
      break;
    case 'vest':
      g.fillStyle = '#f2f0ec'; g.fillRect(0, 0, S, S);
      g.fillStyle = main;
      g.beginPath(); g.moveTo(S * 0.18, 0); g.lineTo(S * 0.46, S * 0.5); g.lineTo(S * 0.46, S); g.lineTo(S * 0.15, S); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(S * 0.82, 0); g.lineTo(S * 0.54, S * 0.5); g.lineTo(S * 0.54, S); g.lineTo(S * 0.85, S); g.closePath(); g.fill();
      g.fillRect(0, 0, S * 0.16, S); g.fillRect(S * 0.84, 0, S * 0.16, S);
      g.fillStyle = o.tie || '#8b1a1a';
      g.beginPath(); g.moveTo(S * 0.5, S * 0.07); g.lineTo(S * 0.4, S * 0.02); g.lineTo(S * 0.4, S * 0.13); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(S * 0.5, S * 0.07); g.lineTo(S * 0.6, S * 0.02); g.lineTo(S * 0.6, S * 0.13); g.closePath(); g.fill();
      buttons('#ccc', [0.43, 0.57], [0.6, 0.75, 0.9]);
      break;
    case 'hoodie':
      g.fillStyle = shade(main, -0.035);
      g.fillRect(S * 0.22, S * 0.6, S * 0.56, S * 0.3);
      g.strokeStyle = shade(main, 0.08); g.lineWidth = 3; g.strokeRect(S * 0.22, S * 0.6, S * 0.56, S * 0.3);
      g.fillStyle = shade(main, -0.15);
      g.beginPath(); g.ellipse(S * 0.5, 0, S * 0.3, S * 0.12, 0, 0, Math.PI); g.fill();
      g.strokeStyle = '#eee'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(S * 0.44, S * 0.08); g.lineTo(S * 0.43, S * 0.35); g.moveTo(S * 0.56, S * 0.08); g.lineTo(S * 0.57, S * 0.35); g.stroke();
      break;
    case 'coverall':
      g.fillStyle = '#e8e8e8'; g.fillRect(S * 0.6, S * 0.2, 60, 26);
      g.fillStyle = '#333'; g.font = 'bold 18px sans-serif'; g.fillText(o.patch || 'STAFF', S * 0.62, S * 0.2 + 19);
      g.strokeStyle = shade(main, -0.15); g.lineWidth = 4;
      g.beginPath(); g.moveTo(S * 0.5, 0); g.lineTo(S * 0.5, S); g.stroke();
      g.fillStyle = '#ffd33d'; g.fillRect(S * 0.2, S * 0.5, S * 0.18, 8);
      break;
    case 'dress':
      g.fillStyle = shade(main, 0.08);
      g.beginPath(); g.ellipse(S * 0.5, 0, S * 0.25, S * 0.12, 0, 0, Math.PI); g.fill();
      g.fillStyle = '#e8c25a'; g.fillRect(0, S * 0.6, S, 10);
      break;
    default: { // tshirt
      g.fillStyle = shade(main, -0.12);
      g.beginPath(); g.ellipse(S * 0.5, 0, S * 0.2, S * 0.1, 0, 0, Math.PI); g.fill();
      g.fillStyle = o.skin; g.beginPath(); g.ellipse(S * 0.5, 0, S * 0.15, S * 0.07, 0, 0, Math.PI); g.fill();
      if (o.logo !== false) {
        g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 6;
        g.beginPath(); g.arc(S * 0.5, S * 0.45, 30, 0, Math.PI * 2); g.stroke();
      }
      if (o.patches) { g.fillStyle = shade(main, -0.2); g.fillRect(S * 0.15, S * 0.7, 30, 24); g.fillRect(S * 0.7, S * 0.3, 20, 30); }
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, S - 10, S, 10);
  return c;
}

export function limbTex(top, bottom, split, cuff) {
  const [c, g] = canvas(64, 128);
  g.fillStyle = top; g.fillRect(0, 0, 64, 128 * split);
  g.fillStyle = bottom; g.fillRect(0, 128 * split, 64, 128);
  if (cuff) { g.fillStyle = cuff; g.fillRect(0, 128 * split - 8, 64, 8); }
  return c;
}

export function plaid(base = '#1f3550', l1 = '#c9a23c', l2 = '#7a1f2b') {
  const [c, g] = canvas(128, 128);
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  g.globalAlpha = 0.55;
  g.fillStyle = l2; g.fillRect(0, 40, 128, 16); g.fillRect(40, 0, 16, 128);
  g.globalAlpha = 0.9;
  g.fillStyle = l1; g.fillRect(0, 96, 128, 3); g.fillRect(96, 0, 3, 128);
  g.globalAlpha = 1;
  return c;
}

// ---------------------------------------------------------------- SURFACES
export function marble(lines = '#c9a24a') {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#efe6d8'; g.fillRect(0, 0, 512, 512);
  const r = rng(3);
  g.strokeStyle = 'rgba(160,140,120,0.18)'; g.lineWidth = 2;
  for (let i = 0; i < 30; i++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += (r() - 0.3) * 80; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = lines; g.lineWidth = 5; g.strokeRect(2, 2, 508, 508);
  return c;
}

export function wood(base = '#3a2216') {
  const [c, g] = canvas(256, 512);
  g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  const r = rng(9);
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.1})`; g.lineWidth = 1 + r() * 3; const x = r() * 256; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 10, 170, x - 10, 340, x + 4, 512); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 6; g.strokeRect(12, 12, 232, 488);
  g.strokeStyle = 'rgba(255,220,160,0.12)'; g.lineWidth = 2; g.strokeRect(18, 18, 220, 476);
  return c;
}

export function brick() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#d8cfc4'; g.fillRect(0, 0, 256, 256);
  const r = rng(5);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
    const x = col * 64 + (row % 2) * 32, y = row * 32;
    g.fillStyle = `hsl(${8 + r() * 8},${45 + r() * 15}%,${30 + r() * 10}%)`;
    g.fillRect(x + 2, y + 2, 60, 28);
  }
  return c;
}

export function checker(a = '#2f6b4f', b = '#efe9dc') {
  const [c, g] = canvas(256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 64, y * 64, 64, 64); }
  return c;
}

export function stoneTiles(base = '#a9a8a3') {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#7c7b77'; g.fillRect(0, 0, 256, 256);
  const r = rng(11);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = (r() - 0.5) * 0.12;
    g.fillStyle = shade(base, v); g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  return c;
}

export function stoneWall() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#7d7466'; g.fillRect(0, 0, 256, 256);
  const r = rng(21);
  for (let row = 0; row < 6; row++) for (let col = -1; col < 4; col++) {
    const x = col * 86 + (row % 2) * 43, y = row * 43;
    g.fillStyle = shade('#b8ad98', (r() - 0.5) * 0.1); g.fillRect(x + 2, y + 2, 82, 39);
  }
  return c;
}

export function plain(col, noise = 0.04, seed = 1) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = col; g.fillRect(0, 0, 256, 256);
  const r = rng(seed);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${noise * r()})`; g.fillRect(r() * 256, r() * 256, 3 + r() * 10, 3 + r() * 10); }
  return c;
}

export function lockers(col = '#1f5a45') {
  const [c, g] = canvas(256, 512);
  g.fillStyle = shade(col, -0.15); g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2; i++) {
    const x = i * 128;
    g.fillStyle = col; g.fillRect(x + 4, 4, 120, 504);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let k = 0; k < 4; k++) g.fillRect(x + 30, 40 + k * 10, 68, 4);
    g.fillStyle = '#d9c27a'; g.fillRect(x + 100, 240, 8, 30);
  }
  return c;
}

export function coffered() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#1a120d'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#2a1c13'; g.fillRect(16, 16, 224, 224);
  g.strokeStyle = '#a8833a'; g.lineWidth = 3; g.strokeRect(22, 22, 212, 212);
  return c;
}

export function cityBackdrop(night = false) {
  const [c, g] = canvas(512, 512);
  const grd = g.createLinearGradient(0, 0, 0, 512);
  if (night) { grd.addColorStop(0, '#0b1026'); grd.addColorStop(1, '#27305a'); }
  else { grd.addColorStop(0, '#f7d9b0'); grd.addColorStop(1, '#f3b98a'); }
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  const r = rng(night ? 4 : 2);
  for (let i = 0; i < 14; i++) {
    const w = 30 + r() * 60, h = 120 + r() * 300, x = r() * 512;
    g.fillStyle = night ? '#141a33' : `rgba(230,150,110,${0.5 + r() * 0.3})`;
    g.fillRect(x, 512 - h, w, h);
    g.fillStyle = night ? 'rgba(255,215,130,0.8)' : 'rgba(255,240,220,0.6)';
    for (let wy = 512 - h + 10; wy < 500; wy += 18) for (let wx = x + 6; wx < x + w - 8; wx += 14) if (r() > (night ? 0.55 : 0.4)) g.fillRect(wx, wy, 6, 9);
  }
  return c;
}

export function sign(text, bg = '#f6d33c', fg = '#111', w = 512, h = 128, font = 'Lilita One') {
  const [c, g] = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = `${h * 0.55}px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4, w * 0.92);
  return c;
}

export function banner(letter, bg = '#14523f', gold = '#e8c25a') {
  const [c, g] = canvas(128, 256);
  g.fillStyle = bg; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(8, 8, 112, 240);
  crest(g, 64, 100, 34, letter, gold, shade(bg, -0.1));
  return c;
}

export function archWindow(night = false) {
  const [c, g] = canvas(128, 384);
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 384);
  const grd = g.createLinearGradient(0, 0, 0, 384);
  if (night) { grd.addColorStop(0, '#2a3a6a'); grd.addColorStop(1, '#0d1530'); }
  else { grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#fff3d6'); }
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(12, 380); g.lineTo(12, 64); g.arc(64, 64, 52, Math.PI, 0); g.lineTo(116, 380); g.closePath(); g.fill();
  g.strokeStyle = '#000'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(64, 12); g.lineTo(64, 380); g.moveTo(12, 200); g.lineTo(116, 200); g.stroke();
  return c;
}

export function peelingWall() {
  const c = plain('#b9b08f', 0.08, 44);
  const g = c.getContext('2d');
  const r = rng(45);
  for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(90,80,60,0.35)'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 6 + r() * 18, 4 + r() * 10, r() * 3, 0, Math.PI * 2); g.fill(); }
  return c;
}
