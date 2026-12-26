import Link from "next/link";
import { type Happening, TOPICS } from "@/lib/engine/events";
import { day } from "@/lib/format";

const FROM = { official: "", checked: "", headline: "Headline, " };
type Shown = Happening & { company?: { ticker: string; name: string } };

export function EventList({ events, empty, failed }: { events: Shown[]; empty: string; failed: boolean }) {
  return (
    <>
      {failed && <p role="alert" className="px-5 py-3 text-sm text-warn">Some sources didn&apos;t load, so events may be missing. Try again in a few minutes.</p>}
      {events.length === 0 ? <p className="p-5 text-soft">{empty}</p> : <ul className="divide-y divide-line">
        {events.map((e) => <li key={`${e.company?.ticker}${e.url}${e.title}`} className="px-5 py-4">
          <p className="text-xs text-soft">{TOPICS[e.topic][0]} · {day(e.date)}{e.company && <> · <Link href={`/analyse/${e.company.ticker}/events`} className="link">{e.company.name}</Link></>}</p>
          <p className="mt-1 font-medium">{e.title}</p>
          {e.detail && <p className="mt-1 max-w-prose text-sm text-soft">{e.detail}</p>}
          <p className="mt-2 max-w-prose text-sm"><span className="font-medium">What it means: </span>{e.means}</p>
          <a href={e.url} target="_blank" rel="noreferrer" className="link mt-1 inline-flex min-h-11 items-center text-sm">{FROM[e.from]}{e.source}<span className="sr-only">, {e.title} (opens in a new tab)</span></a>
        </li>)}
      </ul>}
    </>
  );
}
