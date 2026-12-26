// Ink-outline drawing helpers. Local space: 1 unit = ~half a person, y points DOWN, origin = feet / base centre.
export const INK = '#17131c';
export const LW = 0.042;
export function ink(g, fill, lw = LW) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
export const R = (g, x, y, w, h, fill, r = 0, lw) => { g.beginPath(); g.roundRect(x, y, w, h, r); ink(g, fill, lw); };
export const C = (g, x, y, r, fill, lw) => { g.beginPath(); g.arc(x, y, r, 0, 7); ink(g, fill, lw); };
export const E = (g, x, y, rx, ry, fill, lw, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); ink(g, fill, lw); };
export const P = (g, pts, fill, lw, close = true) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); ink(g, fill, lw); };
export const D = (g, d, fill, lw) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (lw !== 0) { g.lineWidth = lw || LW; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } };
export const L = (g, pts, color = INK, lw = LW) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = lw; g.strokeStyle = color; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
export const Q = (g, a, b, c, color = INK, lw = LW) => { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...c); g.lineWidth = lw; g.strokeStyle = color; g.lineCap = 'round'; g.stroke(); };
// Text drawn at a large font size then scaled down, so tiny world units stay crisp. Shrinks to fit maxW; '\n' = new line.
export function T(g, text, x, y, size, color = INK, { font = 'Lilita One', maxW = 0, outline = 0, lh = 1.05 } = {}) {
  const lines = String(text).split('\n');
  g.save(); g.translate(x, y); g.font = `100px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = size / 100;
  const w = Math.max(...lines.map(l => g.measureText(l).width));
  if (maxW && w * s > maxW) s = maxW / w;
  g.scale(s, s);
  lines.forEach((l, i) => {
    const yy = (i - (lines.length - 1) / 2) * 100 * lh;
    if (outline) { g.lineWidth = outline * 100; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeText(l, 0, yy); }
    g.fillStyle = color; g.fillText(l, 0, yy);
  });
  g.restore();
}
export function shade(hex, k) {
  const n = parseInt(hex.slice(1).padEnd(6, '0'), 16); const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Fill the current clip shape's right side with a soft cel shadow.
export function cel(g, path, dx, a = 0.16) { g.save(); g.clip(path); g.fillStyle = `rgba(23,10,40,${a})`; g.fill(new Path2D(`M${dx} -9 L9 -9 L9 9 L${dx} 9 Z`)); g.restore(); }
