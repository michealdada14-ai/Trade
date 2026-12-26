import { BEADS, EDGE, IVORY, NAVY, PETALS } from "@/lib/lotus";

/** `small` leaves out details that would blur at icon size. `bloom` opens the petals one by one. */
export function Lotus({ size, small = false, bloom = false, className }: { size: number | string; small?: boolean; bloom?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <circle cx="50" cy="50" r="50" fill={IVORY} />
      <circle cx="50" cy="50" r={small ? 45 : 47.5} fill={NAVY} />
      {!small && <circle cx="50" cy="50" r="44" fill="none" stroke={IVORY} strokeWidth="1.8" />}
      <path d={EDGE} fill={IVORY} />
      {PETALS.map((d, i) => <path key={d} d={d} fill={NAVY} className={bloom ? "petal" : undefined} style={bloom ? { animationDelay: `${120 + i * 60}ms` } : undefined} />)}
      <circle cx="50" cy="50" r="11" fill={NAVY} />
      {small ? <circle cx="50" cy="50" r="6" fill={IVORY} /> : <>{BEADS.map((b) => <circle key={`${b.x} ${b.y}`} cx={b.x} cy={b.y} r="2.7" fill={IVORY} />)}<circle cx="50" cy="50" r="2.7" fill={IVORY} /></>}
    </svg>
  );
}
