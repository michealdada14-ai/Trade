import type { Metadata } from "next";
import Link from "next/link";
import { BrokerLink } from "@/components/broker-link";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { type Entry, GROUPS, since } from "@/lib/engine/record";
import { daysBetween } from "@/lib/engine/reasons";
import { day } from "@/lib/format";
import { BENCHMARK } from "@/lib/holdings";
import { readLedger } from "@/lib/my-ideas";
import type { Quote } from "@/lib/data/types";

export const metadata: Metadata = { title: "Track record" };

const SHOWN = 80;
const AT_ONCE = 8;
type Line = Entry & { grew: number | null; fund: number | null };

async function measure(entries: Entry[]): Promise<Line[]> {
  const tickers = [...new Set([BENCHMARK, ...entries.map((e) => e.ticker)])];
  const quotes = new Map<string, Quote | null>();
  for (let i = 0; i < tickers.length; i += AT_ONCE) await Promise.all(tickers.slice(i, i + AT_ONCE).map(async (t) => quotes.set(t, await data.quote(t).catch(() => null))));
  const currencies = [...new Set([...quotes.values()].flatMap((q) => (q?.price.currency && q.price.currency !== "GBP" ? [q.price.currency] : [])))];
  const rates = new Map(await Promise.all(currencies.map(async (c) => [c, await data.exchange(c, "GBP").catch(() => [])] as const)));
  const growth = (ticker: string, date: string) => { const q = quotes.get(ticker); return q ? since(q.history, q.price.currency === "GBP" ? null : (rates.get(q.price.currency ?? "") ?? []), date) : null; };
  return entries.map((e) => ({ ...e, grew: growth(e.ticker, e.date), fund: growth(BENCHMARK, e.date) }));
}

export default async function TrackRecord() {
  const { list } = await readLedger();
  const head = <PageHead title="Track record">Every suggestion this site makes is noted here, then compared with buying the S&amp;P 500 fund that day. If the rules don&apos;t work, this is where you&apos;ll see it.</PageHead>;
  const first = list[0];
  if (!first) return <>{head}<p className="notice">Nothing noted yet. Open <Link href="/suggestions" className="link">Suggestions</Link> and it will start from today.</p></>;
  const age = daysBetween(first.date, new Date().toISOString().slice(0, 10));
  const lines = (await measure(list.slice(-SHOWN))).reverse();
  return (
    <>
      {head}
      <p className="notice mb-4">{age < 365 ? `This started on ${day(first.date)}, so it's too early to judge. Give it at least a year, and ideally three or more.` : `Running since ${day(first.date)}.`}{list.length > SHOWN && ` Showing the latest ${SHOWN}.`}</p>
      <div className="grid gap-4">
        {GROUPS.map((g) => {
          const mine = lines.filter((l) => (g.labels as string[]).includes(l.label));
          const gaps = mine.flatMap((l) => (l.grew === null || l.fund === null ? [] : [l.grew - l.fund]));
          const ahead = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
          return (
            <Panel key={g.name} title={g.name} note={`${mine.length} noted`}>
              <p className="px-5 pb-3 text-sm text-soft">{g.means}{ahead !== null && age >= 30 && <> On average they&apos;re <Change value={ahead} /> against the fund.</>}</p>
              {mine.length > 0 && <ul className="divide-y divide-line border-t border-line">{mine.map((l) => (
                <li key={`${l.ticker}-${l.date}`} className="flex justify-between gap-4 px-5 py-3">
                  <div className="min-w-0"><Link href={`/analyse/${l.ticker}`} className="link">{l.name}</Link><p className="text-xs text-soft"><BrokerLink ticker={l.ticker} /> · {l.label} · {day(l.date)}</p></div>
                  <div className="shrink-0 text-right text-sm">{l.grew === null ? <p className="text-soft">No price</p> : <p><Change value={l.grew} /></p>}{l.fund !== null && <p className="text-xs text-soft">Fund <Change value={l.fund} /></p>}</div>
                </li>))}</ul>}
            </Panel>);
        })}
        <p className="px-1 text-sm text-soft">Growth is in pounds. Dividends from companies aren&apos;t counted, but the fund&apos;s are, so high-dividend shares look slightly worse than they are. A new line is only added when a suggestion changes, and at most once a month for each company.</p>
      </div>
    </>
  );
}
