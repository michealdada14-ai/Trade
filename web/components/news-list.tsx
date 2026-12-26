import type { Story } from "@/lib/data/types";
import { day } from "@/lib/format";

/** null means the news couldn't be loaded, which is different from there being none. */
export function NewsList({ stories }: { stories: Story[] | null }) {
  if (!stories) return <p className="p-4 text-soft">The news didn&apos;t load. Try again in a few minutes.</p>;
  if (!stories.length) return <p className="p-4 text-soft">No recent headlines.</p>;
  return (
    <ul className="divide-y divide-line">
      {stories.map((s) => <li key={s.url} className="px-4 py-3"><a href={s.url} target="_blank" rel="noreferrer" className="font-semibold underline decoration-line underline-offset-4 hover:decoration-brand">{s.title}<span className="sr-only"> (opens in a new tab)</span></a><p className="mt-0.5 text-xs text-soft">{s.source} · {day(s.date)} · {s.ticker}</p></li>)}
    </ul>
  );
}
