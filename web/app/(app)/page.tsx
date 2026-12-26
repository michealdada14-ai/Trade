import type { Metadata } from "next";
import Link from "next/link";
import { CompanySearch } from "@/components/company-search";
import { HistoryChart } from "@/components/history-chart";
import { Change, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { day, money, share } from "@/lib/format";
import { attention, summarise } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Dashboard" };

const SERIES = [
  { key: "portfolio", name: "Your portfolio", color: "var(--color-series-1)" },
  { key: "benchmark", name: "S&P 500", color: "var(--color-series-2)" },
];

export default async function Dashboard() {
  const [portfolio, watchlist, news] = await Promise.all([data.portfolio(), data.watchlist(), data.news()]);
  const { total, gain, gainPercent, rows } = summarise(portfolio.holdings);
  const notes = attention(portfolio.holdings);
  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-base font-normal text-soft">Portfolio value</h1>
          <p className="num text-4xl sm:text-5xl">{money(total, "GBP")}</p>
          <p className="mt-1"><span className="num">{money(gain, "GBP")}</span> {gain >= 0 ? "gain" : "loss"} {gainPercent !== null && <Change value={gainPercent} />}</p>
        </div>
        <CompanySearch />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Your portfolio against the S&P 500" note="Both start at 100 · sample data" className="lg:col-span-2">
          <HistoryChart rows={portfolio.history} series={SERIES} label="Portfolio against the S&P 500, starting at 100" rebase />
        </Panel>
        <Panel title="Needs your attention">
          {notes.length === 0 ? <p className="p-4 text-soft">Nothing to flag.</p> : (
            <ul className="divide-y divide-line">{notes.map((n) => <li key={n.title} className="px-4 py-3"><p className="font-semibold"><span aria-hidden="true" className="mr-2 text-brand">▲</span>{n.title}</p><p className="text-sm text-soft">{n.detail}</p></li>)}</ul>
          )}
        </Panel>
        <Panel title="Holdings" note="In pounds" className="lg:col-span-2">
          <table className="w-full text-left">
            <thead className="text-xs text-soft"><tr><th scope="col" className="px-4 py-2 font-normal">Name</th><th scope="col" className="px-2 py-2 text-right font-normal">Value</th><th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">Share</th><th scope="col" className="px-4 py-2 text-right font-normal">Gain</th></tr></thead>
            <tbody>{rows.map((h) => (
              <tr key={h.ticker} className="border-t border-line">
                <th scope="row" className="px-4 py-2.5 font-normal">{h.name}<span className="block text-xs text-soft">{h.kind === "Fund" ? "Fund" : h.sector}</span></th>
                <td className="num px-2 py-2.5 text-right">{money(h.value.value, "GBP", 0)}</td>
                <td className="num hidden px-2 py-2.5 text-right sm:table-cell">{share(h.weight)}</td>
                <td className="px-4 py-2.5 text-right">{h.gain === null ? "No cost" : <Change value={h.gain} />}</td>
              </tr>))}</tbody>
          </table>
        </Panel>
        <Panel title="Watchlist" note="Change today">
          <ul className="divide-y divide-line">{watchlist.map((c) => (
            <li key={c.ticker}><Link href={`/analyse/${c.ticker}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-raised">
              <span className="min-w-0"><span className="block truncate">{c.name}</span><span className="text-xs text-soft">{c.ticker}</span></span>
              <span className="text-right"><span className="num block">{money(c.price.value, c.price.currency)}</span><span className="text-sm"><Change value={c.dayChange.value} /></span></span>
            </Link></li>))}</ul>
        </Panel>
        <Panel title="News about your companies" className="lg:col-span-3">
          <ul className="divide-y divide-line">{news.map((n) => (
            <li key={n.title} className="grid gap-x-6 px-4 py-3 md:grid-cols-[1fr_1fr]"><div><p className="font-semibold">{n.title}</p><p className="text-xs text-soft">{n.source} · {day(n.date)} · {n.ticker}</p></div><p className="text-sm text-soft">{n.why}</p></li>))}</ul>
        </Panel>
      </div>
    </>
  );
}
