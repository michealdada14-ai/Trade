import type { Metadata } from "next";
import Link from "next/link";
import { CompanySearch } from "@/components/company-search";
import { HistoryChart } from "@/components/history-chart";
import { NewsList } from "@/components/news-list";
import { PortfolioSource } from "@/components/portfolio-source";
import { NoHoldings } from "@/components/no-holdings";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { money, share } from "@/lib/format";
import { loadPortfolio } from "@/lib/holdings";
import { attention, summarise } from "@/lib/portfolio";
import { targetsHit } from "@/lib/targets";

export const metadata: Metadata = { title: "Dashboard" };

const SERIES = [
  { key: "portfolio", name: "Your shares", color: "var(--color-series-1)" },
  { key: "benchmark", name: "S&P 500 fund", color: "var(--color-series-2)" },
];

export default async function Dashboard() {
  const { problem, holdings, history, updated, companies, from } = await loadPortfolio();
  if (problem) return <><PageHead title="Dashboard" /><div className="mb-6"><CompanySearch /></div><NoHoldings problem={problem} /></>;
  const { total, gain, gainPercent, rows, missing } = summarise(holdings);
  const notes = [...(await targetsHit()), ...attention(holdings)];
  const news = (await Promise.all(companies.slice(0, 6).map((c) => data.news(c.ticker, c.name).catch(() => [])))).flatMap((s) => s.slice(0, 2)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-base font-normal text-soft">Portfolio value</h1>
          <p className="num text-4xl sm:text-5xl">{missing === rows.length && missing > 0 ? "Unavailable" : money(total, "GBP")}</p>
          {gain !== null && gainPercent !== null && <p className="mt-1"><span className="num">{money(Math.abs(gain), "GBP")}</span> {gain >= 0 ? "gain" : "loss"} <Change value={gainPercent} /></p>}
          <PortfolioSource from={from} updated={updated} />
          {missing > 0 && missing === rows.length && <p role="alert" className="mt-2 text-sm text-loss">No prices loaded. Your holdings are safe. Try again in a few minutes.</p>}
          {missing > 0 && missing < rows.length && <p role="alert" className="mt-2 text-sm text-loss">{missing === 1 ? "One price" : `${missing} prices`} didn&apos;t load, so this total is too low.</p>}
        </div>
        <CompanySearch />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Your shares against an S&P 500 fund" note="Both start at 100, in pounds" className="lg:col-span-2">
          {history.length > 20 ? <><HistoryChart rows={history} series={SERIES} label="Your shares against an S&P 500 fund, starting at 100" rebase /><p className="px-4 pb-4 text-sm text-soft">This assumes you held today&apos;s shares the whole time, so it isn&apos;t your actual return.</p></> : <p className="p-4 text-soft">There isn&apos;t enough price history to draw this at the moment.</p>}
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
                <th scope="row" className="px-4 py-2.5 font-normal"><Link href={`/analyse/${h.ticker}`} className="underline decoration-line underline-offset-4 hover:decoration-brand">{h.name}</Link><span className="block text-xs text-soft">{h.ticker} · {h.kind}</span></th>
                <td className="num px-2 py-2.5 text-right">{h.value === null ? "No price" : money(h.value, "GBP")}</td>
                <td className="num hidden px-2 py-2.5 text-right sm:table-cell">{h.weight === null ? "–" : share(h.weight)}</td>
                <td className="px-4 py-2.5 text-right">{h.gain === null ? "–" : <Change value={h.gain} />}</td>
              </tr>))}</tbody>
          </table>
          <Link href="/portfolio" className="flex min-h-11 items-center border-t border-line px-4 text-sm underline underline-offset-4">See the spread and scores</Link>
        </Panel>
        <Panel title="News about your companies"><NewsList stories={news} /><Link href="/news" className="flex min-h-11 items-center border-t border-line px-4 text-sm underline underline-offset-4">See all news</Link></Panel>
      </div>
    </>
  );
}
