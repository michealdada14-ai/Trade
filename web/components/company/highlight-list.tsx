import type { Highlight } from "@/lib/engine/highlights";

export function HighlightList({ items, good, empty }: { items: Highlight[]; good: boolean; empty: string }) {
  if (!items.length) return <p className="p-4 text-soft">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((h) => (
        <li key={h.title} className="flex gap-3 px-4 py-3">
          <span aria-hidden="true" className={`num ${good ? "text-gain" : "text-loss"}`}>{good ? "+" : "!"}</span>
          <div><p className="font-semibold">{h.title}</p><p className="text-sm text-soft">{h.evidence}</p></div>
        </li>
      ))}
    </ul>
  );
}
