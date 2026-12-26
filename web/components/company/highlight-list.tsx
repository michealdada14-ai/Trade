import type { Highlight } from "@/lib/engine/highlights";

export function HighlightList({ items, empty }: { items: Highlight[]; empty: string }) {
  if (!items.length) return <p className="p-5 text-soft">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((h) => (
        <li key={h.title} className="flex gap-3 px-5 py-3">
          <span aria-hidden="true" className="num text-gain">+</span>
          <div><p className="font-medium">{h.title}</p><p className="text-sm text-soft">{h.evidence}</p></div>
        </li>
      ))}
    </ul>
  );
}
