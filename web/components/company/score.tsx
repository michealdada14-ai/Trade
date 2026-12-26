import { SCORE_PARTS } from "@/lib/engine/plain";
import { band, type Score } from "@/lib/engine/scores";
import { Roll } from "../roll";
import { Panel } from "../ui";

export function Total({ score }: { score: Score }) {
  if (score.total === null) return <span className="text-soft">No score</span>;
  return <span className="whitespace-nowrap"><span className="num">{score.total}</span><span className="text-soft"> {band(score.total)}</span></span>;
}

/** The score as a ring that fills up. The number is always written inside it. */
export function Dial({ score, size = "size-16", text = "text-xl", roll = false }: { score: Score; size?: string; text?: string; roll?: boolean }) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${size}`}>
      <svg aria-hidden="true" viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle cx="32" cy="32" r="28" fill="none" stroke="var(--color-line)" strokeWidth="6" />
        {score.total !== null && score.total > 0 && <circle cx="32" cy="32" r="28" fill="none" stroke="var(--color-series-1)" strokeWidth="6" strokeLinecap="round" pathLength="100" strokeDasharray="100 200" strokeDashoffset={100 - score.total} className="dial" />}
      </svg>
      <span className={`figure ${text}`}>{score.total === null ? "–" : roll ? <Roll text={String(score.total)} /> : score.total}</span>
    </span>
  );
}

export function ScorePanel({ title, note, score }: { title: string; note: string; score: Score }) {
  return (
    <Panel title={title} note={note}>
      <div className="flex items-center gap-5 p-5">
        <Dial score={score} size="size-32" text="text-5xl" roll />
        {score.total === null ? <p className="text-soft">There isn&apos;t enough data for a fair score.</p> : <p><span className="block font-display text-2xl font-medium">{band(score.total)}</span><span className="text-soft">out of 100</span></p>}
      </div>
      <ul className="divide-y divide-line border-t border-line">
        {score.parts.map((p) => (
          <li key={p.name} className="px-5 py-4">
            <div className="flex justify-between gap-4"><h3 className="font-medium">{p.name} <span className="ml-1 text-xs font-normal text-soft">{p.weight}% of the score</span></h3><span className="num">{p.score ?? "–"}</span></div>
            {p.score !== null && <div aria-hidden="true" className="my-2 h-2 overflow-clip rounded-full bg-raised"><div className="grow h-full rounded-full bg-series-1" style={{ width: `${p.score}%` }} /></div>}
            <p className="mb-1 max-w-prose text-sm">{SCORE_PARTS[p.name]}</p>
            <p className="text-sm text-soft">{p.why.charAt(0).toUpperCase() + p.why.slice(1)}</p>
          </li>))}
      </ul>
    </Panel>
  );
}
