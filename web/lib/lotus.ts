/** The site's emblem: a lotus tile with eight petals, drawn on a 100 by 100 square. Shared by the logo, icons and login page. */
const n = (v: number) => Number(v.toFixed(2));
/** Points are written for the top petal, with the middle of the tile at 0,0, then turned into place. */
const turn = (degrees: number) => ([x, y]: readonly [number, number]) => {
  const a = (degrees * Math.PI) / 180;
  return `${n(50 + x * Math.cos(a) - y * Math.sin(a))} ${n(50 + x * Math.sin(a) + y * Math.cos(a))}`;
};
const TURNS = [0, 45, 90, 135, 180, 225, 270, 315];

/** A heart-shaped petal with a small tuck at its base. */
export const PETALS = TURNS.map((d) => {
  const [a, b, c, e, f, g, h, i, j, k, l, m, o, p] = ([[-2.6, -14], [-4.6, -19], [-9.6, -24], [-9.2, -29.4], [-8.9, -32.8], [-3.6, -32], [0, -28.2], [3.6, -32], [8.9, -32.8], [9.2, -29.4], [9.6, -24], [4.6, -19], [2.6, -14], [0, -16]] as const).map(turn(d));
  return `M${a}C${b} ${c} ${e}C${f} ${g} ${h}C${i} ${j} ${k}C${l} ${m} ${o}L${p}Z`;
});
/** The rippled edge around the petals. */
export const EDGE = `${TURNS.map((d, i) => {
  const [a, b, c, e, f, g, h] = ([[-14.2, -34.3], [-13, -38.6], [-7, -38.4], [0, -37], [7, -38.4], [13, -38.6], [14.2, -34.3]] as const).map(turn(d));
  return `${i ? "L" : "M"}${a}C${b} ${c} ${e}C${f} ${g} ${h}`;
}).join("")}Z`;
export const BEADS = TURNS.map((d) => { const [x = "50", y = "50"] = turn(d)([0, -6.6]).split(" "); return { x: Number(x), y: Number(y) }; });
export const NAVY = "#23456b";
export const IVORY = "#f0efec";
