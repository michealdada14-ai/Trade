import Link from "next/link";
import { HighlightList } from "@/components/company/highlight-list";
import { TrendLabel } from "@/components/company/metric-list";
import { HistoryChart } from "@/components/history-chart";
import { Origin, Panel } from "@/components/ui";
import { YearChart } from "@/components/year-chart";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { data } from "@/lib/data";
import { highlights } from "@/lib/engine/highlights";
import { metrics } from "@/lib/engine/metrics";
import { money, share, show, symbolFor } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props);
const KEY = ["revenue", "eps", "operatingMargin", "roic", "roe", "debtToEquity", "freeCashFlow"];

export default async function Overview(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  const [prices, profile] = await Promise.all([data.prices(company.ticker), data.profile(company.ticker)]);
  const all = metrics(years, company.sector);
  const { strengths, concerns } = highlights(all, years, company.sector);
  const currency = company.price.currency ?? "GBP";
  const year = prices.slice(-365).map((p) => p.value);
  const shares = latest?.lines.dilutedShares;
  const facts: [string, string][] = [
    ["Company value", shares ? show(shares * company.price.value, { kind: "money", currency }) : "No data"],
    ["Highest price in a year", year.length ? money(Math.max(...year), currency) : "No data"],
    ["Lowest price in a year", year.length ? money(Math.min(...year), currency) : "No data"],
    ["Years of accounts", String(years.length)],
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel title="Share price" note={`${currency} · sample data`} className="lg:col-span-2">
        <HistoryChart rows={prices.map((p) => ({ date: p.date, price: p.value }))} series={[{ key: "price", name: company.name, color: "var(--color-series-1)" }]} label={`${company.name} share price`} prefix={symbolFor(currency)} />
      </Panel>
      <Panel title="The business">
        <div className="space-y-3 p-4">
          <p>{company.summary}</p>
          {profile && <><p className="text-sm"><span className="text-soft">How it makes money. </span>{profile.makesMoney}</p><p className="text-sm"><span className="text-soft">What it depends on. </span>{profile.dependsOn}</p></>}
          <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 border-t border-line pt-3 text-sm">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-soft">{k}</dt><dd className="num text-right">{v}</dd></div>)}</dl>
        </div>
      </Panel>
      <Panel title="Strengths" note="From fixed rules"><HighlightList items={strengths} good empty="No rule for a strength was met." /></Panel>
      <Panel title="Concerns" note="From fixed rules"><HighlightList items={concerns} good={false} empty="No rule for a concern was met. That doesn't mean there are no risks." /></Panel>
      <Panel title="Key measures" note={latest?.label}>
        <ul className="divide-y divide-line">{all.filter((m) => KEY.includes(m.key)).map((m) => <li key={m.key} className="grid grid-cols-[1fr_auto] gap-x-3 px-4 py-2"><span>{m.name}</span><span className="num text-right">{m.latest === null ? "–" : show(m.latest, m.unit)}</span><span className="col-span-2"><TrendLabel trend={m.trend} /></span></li>)}</ul>
        <Link href={`/analyse/${company.ticker}/health`} className="flex min-h-11 items-center border-t border-line px-4 text-sm underline underline-offset-4">See every measure</Link>
      </Panel>
      <Panel title="Sales and profit" note="Reported years only, no estimates" className="lg:col-span-2">
        {latest ? <><YearChart rows={years.map((y) => ({ label: y.label, values: [y.lines.revenue, y.lines.netIncome] }))} names={["Revenue", "Net income"]} unit={{ kind: "money", currency: latest.origin.currency ?? "GBP" }} label="Revenue and net income by year" /><div className="px-4 pb-4"><Origin figure={latest.origin} /></div></> : <p className="p-4 text-soft">No accounts available.</p>}
      </Panel>
      {profile && <Panel title="Where sales come from">
        <ul className="space-y-4 p-4">{profile.segments.map((s) => <li key={s.name}><div className="flex justify-between gap-3"><span>{s.name}</span><span className="num">{share(s.share)}</span></div><div aria-hidden="true" className="my-1 h-1.5 bg-raised"><div className="h-full rounded-r-sm bg-series-1" style={{ width: `${s.share * 100}%` }} /></div><p className="text-sm text-soft">{s.note}</p></li>)}</ul>
        <div className="px-4 pb-4"><Origin figure={profile.origin} /></div>
      </Panel>}
    </div>
  );
}
