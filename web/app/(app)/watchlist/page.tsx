import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrokerLink } from "@/components/broker-link";
import { Total } from "@/components/company/score";
import { Remove, WatchForm } from "@/components/save-forms";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { ideaFor } from "@/lib/my-ideas";
import { day, money } from "@/lib/format";
import { loadReport } from "@/lib/report";
import { canSave, readSaved } from "@/lib/store";

export const metadata: Metadata = { title: "Watchlist" };

export default async function Watchlist() {
  const { state } = await readSaved();
  const rows = await Promise.all(state.watchlist.map(async (w) => {
    const [quote, report] = await Promise.all([data.quote(w.ticker).catch(() => null), loadReport(w.ticker).catch(() => null)]);
    const judged = report?.company.snapshot ? await ideaFor(report).catch(() => null) : null;
    return { w, quote, report, call: judged?.call, rating: judged?.rating };
  }));
  return (
    <>
      <PageHead title="Watchlist">Companies you&apos;re interested in, and the price you&apos;d like to pay. <Link href="/alerts" className="link">Get an alert</Link> when one gets there.</PageHead>
      {canSave() ? <Panel title="Add to your watchlist" className="mb-4"><WatchForm /></Panel> : <p className="mb-4 notice">Saving isn&apos;t set up here.</p>}
      {!rows.length && <p className="text-soft">Nothing here yet. Add a ticker above, or use &ldquo;Add to watchlist&rdquo; on any company&apos;s page.</p>}
      <ul className="grid gap-4 lg:grid-cols-2">
        {rows.map(({ w, quote, report, call, rating }) => {
          const currency = quote?.quotedIn ?? null;
          const price = quote?.price.value;
          const hit = w.target !== undefined && price !== undefined && price <= w.target;
          const facts: [string, React.ReactNode][] = [
            ["Price", price === undefined ? "Didn't load" : <>{money(price, currency)} {quote?.dayChange != null && <Change value={quote.dayChange} />}</>],
            ["Your price", w.target === undefined ? "Not set" : <>{money(w.target, currency)}{!hit && price !== undefined && <span className="text-soft"> · needs to fall {((1 - w.target / price) * 100).toFixed(0)}%</span>}</>],
            ["Rating right now", rating == null ? "No rating" : `${rating}/10`],
            ["Recommended price", call ? <>{call.price === null ? "None" : `${money(call.price, currency)} or less`}<span className="text-soft"> · {call.answer}</span></> : "No data"],
            ["Fair value", report?.fair != null ? money(report.fair, currency) : "No estimate"],
            ...(report ? [["Business quality", <Total key="q" score={report.quality} />], ["Attractiveness", <Total key="a" score={report.attractiveness} />]] as [string, React.ReactNode][] : []),
          ];
          return (
            <li key={w.ticker} className="min-w-0 card">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line px-5 py-3"><h2><Link href={`/analyse/${w.ticker}`} className="link">{quote?.name ?? w.ticker}</Link></h2><p className="text-xs text-soft"><BrokerLink ticker={w.ticker} /> · added {day(w.added)}</p></div>
              {hit && <p className="border-b border-line px-5 py-2 font-medium text-gain">At or below your price</p>}
              <dl className="space-y-1.5 p-5 text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
              {w.note && <p className="px-5 pb-5 text-sm">{w.note}</p>}
              <details className="border-t border-line"><summary className="flex gap-1.5 min-h-11 cursor-pointer items-center px-5 text-sm text-soft hover:text-ink">Edit or remove<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><WatchForm ticker={w.ticker} target={w.target} note={w.note} currency={currency ?? undefined} /><Remove ticker={w.ticker} list="unwatch" name={quote?.name ?? w.ticker} /></details>
            </li>);
        })}
      </ul>
    </>
  );
}
