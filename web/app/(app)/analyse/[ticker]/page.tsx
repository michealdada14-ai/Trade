import Link from "next/link";
import { HighlightList } from "@/components/company/highlight-list";
import { TrendLabel } from "@/components/company/metric-list";
import { HistoryChart } from "@/components/history-chart";
import { Origin, Panel } from "@/components/ui";
import { YearChart } from "@/components/year-chart";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { highlights } from "@/lib/engine/highlights";
import { metrics } from "@/lib/engine/metrics";
import { money, share, show, symbolFor } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props);
const KEY = ["revenue", "eps", "operatingMargin", "roic", "roe", "debtToEquity", "freeCashFlow"];

function Shares({ rows }: { rows: { name: string; share: number }[] }) {
  return <ul className="space-y-3 p-4">{rows.map((r) => <li key={r.name}><div className="flex justify-between gap-3 text-sm"><span>{r.name}</span><span className="num">{share(r.share)}</span></div><div aria-hidden="true" className="mt-1 h-1.5 bg-raised"><div className="h-full rounded-r-sm bg-series-1" style={{ width: `${Math.min(100, r.share * 100)}%` }} /></div></li>)}</ul>;
}

export default async function Overview(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  const { profile, snapshot, fund } = company;
  const all = metrics(years, profile.industry);
  const { strengths, concerns } = highlights(all, years, profile.industry);
  const currency = company.price.currency ?? "GBP";
  const year = company.history.slice(-252).map((p) => p.value);
  const facts: [string, string][] = [
    ...(company.kind === "Company" ? [["Company value", snapshot?.marketCap ? show(snapshot.marketCap, { kind: "money", currency }) : "No data"], ["Industry", profile.industry ?? "No data"], ["Based in", profile.country ?? "No data"], ["Employees", profile.employees?.toLocaleString("en-GB") ?? "No data"]] as [string, string][] : []),
    ["Highest close in a year", year.length ? money(Math.max(...year), currency) : "No data"],
    ["Lowest close in a year", year.length ? money(Math.min(...year), currency) : "No data"],
  ];
  const sentences = profile.description?.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
  const intro = sentences.slice(0, 2).join("").trim() || profile.description;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel title="Share price" note={currency} className="lg:col-span-2">
        <HistoryChart rows={company.history.map((p) => ({ date: p.date, price: p.value }))} series={[{ key: "price", name: company.name, color: "var(--color-series-1)" }]} label={`${company.name} share price`} prefix={symbolFor(currency)} />
      </Panel>
      <Panel title={company.kind === "Fund" ? "The fund" : "The business"}>
        <div className="space-y-3 p-4">
          {intro ? <p className="text-sm">{intro}</p> : <p className="text-sm text-soft">{company.kind === "Fund" ? "A fund holds many companies, so it's judged on what's inside, not on its own accounts." : "No description available."}</p>}
          {sentences.length > 2 && <details className="text-sm"><summary className="inline-flex min-h-11 cursor-pointer items-center text-soft hover:text-ink">Read more</summary><p>{sentences.slice(2).join("")}</p></details>}
          <dl className="space-y-1.5 border-t border-line pt-3 text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
        </div>
      </Panel>
      {fund && <Panel title="Largest holdings" className="lg:col-span-2">{fund.holdings.length ? <Shares rows={fund.holdings} /> : <p className="p-4 text-soft">Not available.</p>}</Panel>}
      {fund && <Panel title="By sector">{fund.sectors.length ? <Shares rows={fund.sectors} /> : <p className="p-4 text-soft">Not available.</p>}</Panel>}
      {latest && <>
        <Panel title="Strengths" note="From fixed rules"><HighlightList items={strengths} good empty="No rule for a strength was met." /></Panel>
        <Panel title="Concerns" note="From fixed rules"><HighlightList items={concerns} good={false} empty="No rule for a concern was met. That doesn't mean there are no risks." /></Panel>
        <Panel title="Key measures" note={latest.label}>
          <ul className="divide-y divide-line">{all.filter((m) => KEY.includes(m.key)).map((m) => <li key={m.key} className="grid grid-cols-[1fr_auto] gap-x-3 px-4 py-2"><span>{m.name}</span><span className="num text-right">{m.latest === null ? "–" : show(m.latest, m.unit)}</span><span className="col-span-2"><TrendLabel trend={m.trend} /></span></li>)}</ul>
          <Link href={`/analyse/${company.ticker}/health`} className="flex min-h-11 items-center border-t border-line px-4 text-sm underline underline-offset-4">See every measure</Link>
        </Panel>
        <Panel title="Sales and profit" note="Reported years only, no estimates" className="lg:col-span-3">
          <YearChart rows={years.map((y) => ({ label: y.label, values: [y.lines.revenue, y.lines.netIncome] }))} names={["Revenue", "Net income"]} unit={{ kind: "money", currency: latest.origin.currency ?? "GBP" }} label="Revenue and net income by year" /><div className="px-4 pb-4"><Origin figure={latest.origin} /></div>
        </Panel>
      </>}
      {!latest && company.kind === "Company" && <p className="text-soft lg:col-span-3">No accounts are available for this company, so it can&apos;t be analysed further.</p>}
    </div>
  );
}
