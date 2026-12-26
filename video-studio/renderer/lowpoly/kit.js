// Shared set pieces for low-poly stories.
import * as THREE from 'three';
import { box, mesh, mat } from './people.js';
export const group = (...a) => { const g = new THREE.Group(); a.flat().forEach(m => g.add(m)); return g; };
export function sign(txt, w, h, bg, fg = '#fff', o = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  const L = [].concat(txt), lh = c.height / (L.length + 0.4); let z = Math.min(lh * 0.8, o.size || 999); g.font = `${z}px "Lilita One"`; const m = Math.max(...L.map(l => g.measureText(l).width)); if (m > 470) { z *= 470 / m; g.font = `${z}px "Lilita One"`; } L.forEach((l, i) => g.fillText(l, o.align === 'left' ? 24 : 256, lh * (i + 0.7)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const M = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.glow ?? 0.15 })); M.receiveShadow = true; return M;
}
export const at = (m, x, y, z, ry = 0, rx = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, 0); return m; };
export function room({ x0, x1, z0, z1, h, wall, floor, ceil = '#d8d5cf', stripe, tile = 0.8, lights = true, open = '' }) {
  const g = group(), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = floor; q.fillRect(0, 0, 128, 128); q.strokeStyle = 'rgba(0,0,0,.16)'; q.lineWidth = 3; q.strokeRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(W / tile, D / tile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const f = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: t })); f.rotation.x = -Math.PI / 2; f.position.set(cx, 0, cz); f.receiveShadow = true; g.add(f);
  const w = (x, z, ry, len) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), mat(wall)); p.position.set(x, h / 2, z); p.rotation.y = ry; p.receiveShadow = true; g.add(p); if (stripe) { const s = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), mat(stripe)); s.position.set(x + Math.sin(ry) * 0.01, 0.45, z + Math.cos(ry) * 0.01); s.rotation.y = ry; s.receiveShadow = true; g.add(s); } };
  w(cx, z0, 0, W); w(cx, z1, Math.PI, W); w(x0, cz, Math.PI / 2, D); w(x1, cz, -Math.PI / 2, D);
  const cp = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(ceil, { emissive: ceil, emissiveIntensity: 0.25 })); cp.rotation.x = Math.PI / 2; cp.position.set(cx, h, cz); g.add(cp);
  if (lights) for (let x = x0 + 1.6; x < x1; x += 2.4) for (let z = z0 + 1.4; z < z1; z += 2.2) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.2), new THREE.MeshBasicMaterial({ color: '#ffffff' })); l.rotation.x = Math.PI / 2; l.position.set(x, h - 0.01, z); g.add(l); }
  return g;
}
export { box, mesh, mat, THREE };
