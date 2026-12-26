import { band, type Score } from "@/lib/engine/scores";
import { Panel } from "../ui";

export function Total({ score }: { score: Score }) {
  if (score.total === null) return <span className="text-soft">No score</span>;
  return <span className="whitespace-nowrap"><span className="num">{score.total}</span><span className="text-soft"> {band(score.total)}</span></span>;
}

export function ScorePanel({ title, note, score }: { title: string; note: string; score: Score }) {
  return (
    <Panel title={title} note={note}>
      <p className="flex items-baseline gap-3 p-4">{score.total === null ? <span className="text-soft">There isn&apos;t enough data for a fair score.</span> : <><span className="num text-4xl">{score.total}</span><span className="text-soft">out of 100</span><strong>{band(score.total)}</strong></>}</p>
      <ul className="divide-y divide-line border-t border-line">
        {score.parts.map((p) => (
          <li key={p.name} className="px-4 py-3">
            <div className="flex justify-between gap-4"><h3 className="font-semibold">{p.name} <span className="ml-1 text-xs font-normal text-soft">{p.weight}% of the score</span></h3><span className="num">{p.score ?? "–"}</span></div>
            {p.score !== null && <div aria-hidden="true" className="my-1.5 h-1.5 bg-raised"><div className="h-full rounded-r-sm bg-series-1" style={{ width: `${p.score}%` }} /></div>}
            <p className="text-sm text-soft">{p.why.charAt(0).toUpperCase() + p.why.slice(1)}</p>
          </li>))}
      </ul>
    </Panel>
  );
}
