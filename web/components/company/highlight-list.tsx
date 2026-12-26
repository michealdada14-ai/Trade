import { FINDINGS } from "@/lib/engine/plain";
import type { Highlight } from "@/lib/engine/highlights";

export function HighlightList({ items, empty }: { items: Highlight[]; empty: string }) {
  if (!items.length) return <p className="p-5 text-soft">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((h) => (
        <li key={h.title} className="flex gap-3 px-5 py-3">
          <span aria-hidden="true" className="num text-gain">+</span>
          <div><p className="font-medium">{h.title}</p><p className="text-sm text-soft">{h.evidence}</p>{FINDINGS[h.title] && <p className="mt-2 max-w-prose text-sm"><span className="font-medium">What it means: </span>{FINDINGS[h.title]}</p>}</div>
        </li>
      ))}
    </ul>
  );
}
