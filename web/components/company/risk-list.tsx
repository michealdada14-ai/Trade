import { FINDINGS } from "@/lib/engine/plain";
import type { Risk } from "@/lib/engine/risks";

const LOOK = { serious: ["▼", "Serious", "text-loss"], watch: ["▲", "Watch", "text-warn"], fine: ["✓", "Passed", "text-gain"] } as const;

export function RiskList({ risks, empty }: { risks: Risk[]; empty: string }) {
  if (!risks.length) return <p className="p-5 text-soft">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {risks.map((r) => { const [mark, word, color] = LOOK[r.level]; return (
        <li key={r.title} className="grid grid-cols-[1fr_auto] gap-x-4 px-5 py-3"><p className="font-medium">{r.title}</p><p className={`text-sm ${color}`}><span aria-hidden="true">{mark} </span>{word}</p><p className="col-span-2 text-sm text-soft">{r.evidence}</p>{FINDINGS[r.title] && <p className="col-span-2 mt-2 max-w-prose text-sm"><span className="font-medium">What it means: </span>{FINDINGS[r.title]}</p>}</li>); })}
    </ul>
  );
}
