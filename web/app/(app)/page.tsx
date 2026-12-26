import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { BrokerLink } from "@/components/broker-link";
import { CompanySearch } from "@/components/company-search";
import { HistoryChart } from "@/components/history-chart";
import { NewsList } from "@/components/news-list";
import { PortfolioSource } from "@/components/portfolio-source";
import { Roll } from "@/components/roll";
import { NoHoldings } from "@/components/no-holdings";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { eventNotes } from "@/lib/events";
import { comingUp, reminders } from "@/lib/coming-up";
import { day, money, share } from "@/lib/format";
import { loadPortfolio } from "@/lib/holdings";
import { loadMine, partings } from "@/lib/my-ideas";
import { attention, summarise } from "@/lib/portfolio";
import { targetsHit } from "@/lib/targets";

export const metadata: Metadata = { title: "Dashboard" };

const SERIES = [
  { key: "portfolio", name: "Your shares", color: "var(--color-series-1)", ridge: "var(--color-ridge-1)" },
  { key: "benchmark", name: "S&P 500 fund", color: "var(--color-series-2)", ridge: "var(--color-ridge-2)" },
];

export default async function Dashboard() {
  const { problem, holdings, history, updated, companies, from } = await loadPortfolio();
  if (problem) return <><PageHead title="Dashboard" /><div className="mb-6"><CompanySearch /></div><NoHoldings problem={problem} /></>;
  const { total, gain, gainPercent, rows, missing } = summarise(holdings);
  const [hits, coming, reminding, events, leaving] = await Promise.all([targetsHit(), comingUp(companies).catch(() => []), reminders(companies), eventNotes(companies).catch(() => []),
    loadMine().then(({ mine }) => partings(mine)).then((list) => list.filter((l) => l.part.level === "sell").map(({ part }) => ({ title: part.title, detail: part.why, href: "/suggestions#part" }))).catch(() => [])]);
  const notes = [...hits, ...leaving, ...events, ...attention(holdings), ...reminding];
  const news = (await Promise.all(companies.slice(0, 6).map((c) => data.news(c.ticker, c.name).catch(() => [])))).flatMap((s) => s.slice(0, 2)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return (
    <>
      <div className="mb-4 lg:max-w-xl"><CompanySearch /></div>
      <section className="card mb-4">
        <div className="px-5 pt-6 sm:px-7">
          <h1 className="font-sans text-base font-normal tracking-normal text-soft">Portfolio value</h1>
          <p className="figure mt-2 text-5xl sm:text-7xl">{missing === rows.length && missing > 0 ? "Unavailable" : <Roll text={money(total, "GBP")} />}</p>
          {gain !== null && gainPercent !== null && <p className="mt-3 text-lg"><span className="num">{money(Math.abs(gain), "GBP")}</span> {gain >= 0 ? "gain" : "loss"} <Change value={gainPercent} /> <span className="text-soft">since you bought</span></p>}
          <PortfolioSource from={from} updated={updated} />
          {missing > 0 && missing === rows.length && <p role="alert" className="mt-2 text-sm text-loss">No prices loaded. Your holdings are safe. Try again in a few minutes.</p>}
          {missing > 0 && missing < rows.length && <p role="alert" className="mt-2 text-sm text-loss">{missing === 1 ? "One price" : `${missing} prices`} didn&apos;t load, so this total is too low.</p>}
        </div>
        <h2 className="mt-8 px-5 font-display text-xl font-medium sm:px-7">Are your choices beating the market?</h2>
        {history.length > 20 ? <><div className="sm:px-2"><HistoryChart rows={history} series={SERIES} label="Your shares against an S&P 500 fund, as £100 in each" rebase tall /></div><p className="px-5 pb-5 text-xs text-soft sm:px-7">The S&amp;P 500 fund follows about 500 of America&apos;s largest companies, so it stands in for the market. The chart pretends you held today&apos;s shares the whole time. That&apos;s why it won&apos;t match your real gain above, which counts from when you bought.</p></> : <p className="p-5 text-soft sm:px-7">There isn&apos;t enough price history to draw this at the moment.</p>}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Panel title="Holdings" note="In pounds" className="lg:col-span-2">
          <table className="w-full text-left">
            <thead className="text-xs text-soft"><tr><th scope="col" className="px-5 py-2 font-normal">Name</th><th scope="col" className="px-2 py-2 text-right font-normal">Value</th><th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">Share</th><th scope="col" className="px-5 py-2 text-right font-normal">Gain</th></tr></thead>
            <tbody>{rows.map((h) => (
              <tr key={h.ticker} className="border-t border-line">
                <th scope="row" className="px-5 py-2.5 font-normal"><Link href={`/analyse/${h.ticker}`} className="link">{h.name}</Link><span className="block text-xs text-soft"><BrokerLink ticker={h.ticker} /> · {h.kind}</span></th>
                <td className="num px-2 py-2.5 text-right">{h.value === null ? "No price" : money(h.value, "GBP")}</td>
                <td className="num hidden px-2 py-2.5 text-right sm:table-cell">{h.weight === null ? "–" : share(h.weight)}</td>
                <td className="px-5 py-2.5 text-right">{h.gain === null ? "–" : <Change value={h.gain} />}</td>
              </tr>))}</tbody>
          </table>
          <div className="flex flex-wrap gap-x-6 border-t border-line px-5 text-sm"><Link href="/portfolio" className="link flex min-h-12 items-center">See the spread and scores</Link><Link href="/plan" className="link flex min-h-12 items-center">Plan your next investment</Link></div>
        </Panel>
        <div className="grid gap-4">
        <Panel title="Needs your attention">
          {notes.length === 0 ? <p className="p-5 text-soft">Nothing to flag.</p> : (
            <ul className="divide-y divide-line">{notes.map((n) => <li key={n.title} className="px-5 py-3"><p className="font-medium"><TriangleAlert aria-hidden="true" size={16} strokeWidth={1.75} className="mr-2 inline-block -translate-y-px text-warn" />{n.href ? <Link href={n.href} className="link">{n.title}</Link> : n.title}</p><p className="text-sm text-soft">{n.detail}</p></li>)}</ul>
          )}
        </Panel>
        {coming.length > 0 && <Panel title="Results coming up"><ul className="divide-y divide-line">{coming.map((c) => <li key={c.ticker} className="flex items-baseline justify-between gap-4 px-5 py-3"><Link href={`/analyse/${c.ticker}`} className="link min-w-0">{c.name}</Link><p className="shrink-0 text-sm text-soft">{c.estimate && "About "}{day(c.date)}</p></li>)}</ul></Panel>}
        <Panel title="News about your companies"><NewsList stories={news} /><Link href="/news" className="link flex min-h-12 items-center border-t border-line px-5 text-sm">See all news</Link></Panel>
        </div>
      </div>
    </>
  );
}
