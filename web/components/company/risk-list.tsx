import type { Risk } from "@/lib/engine/risks";

const LOOK = { serious: ["▼", "Serious", "text-loss"], watch: ["▲", "Watch", "text-brand"], fine: ["✓", "Passed", "text-gain"] } as const;

export function RiskList({ risks, empty }: { risks: Risk[]; empty: string }) {
  if (!risks.length) return <p className="p-4 text-soft">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {risks.map((r) => { const [mark, word, color] = LOOK[r.level]; return (
        <li key={r.title} className="grid grid-cols-[1fr_auto] gap-x-4 px-4 py-3"><p className="font-semibold">{r.title}</p><p className={`text-sm ${color}`}><span aria-hidden="true">{mark} </span>{word}</p><p className="col-span-2 text-sm text-soft">{r.evidence}</p></li>); })}
    </ul>
  );
}
