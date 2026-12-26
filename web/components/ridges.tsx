/** The hills behind the login page. Decoration only, not a chart. */
const HILLS: [path: string, fill: string][] = [
  ["M0 150C90 120 150 60 250 72S420 150 520 118 700 20 800 34 960 120 1060 104 1220 40 1300 52 1400 80 1440 70V520H0Z", "#1a1a1c"],
  ["M0 210C120 230 200 150 320 158S500 236 620 206 800 112 920 128 1100 214 1220 190 1380 130 1440 142V520H0Z", "#1b2733"],
  ["M0 300C140 262 240 288 360 258S560 176 680 196 880 292 1010 270 1240 196 1440 244V520H0Z", "var(--color-ridge-1)"],
];

export function Ridges() {
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 400" preserveAspectRatio="xMidYMin slice" className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[42dvh] w-full">
      {HILLS.map(([d, fill], i) => <path key={d} d={d} fill={fill} stroke={i === 2 ? "var(--color-series-1)" : "none"} strokeWidth="2" vectorEffect="non-scaling-stroke" className="ridge" style={{ animationDelay: `${i * 110}ms` }} />)}
    </svg>
  );
}
