import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BrokerButton } from "@/components/broker-link";
import { CallCard } from "@/components/company/call";
import { HighlightList } from "@/components/company/highlight-list";
import { RiskList } from "@/components/company/risk-list";
import { Dial } from "@/components/company/score";
import { Shares } from "@/components/company/shares";
import { TrendLabel } from "@/components/company/metric-list";
import { Loading } from "@/components/loading";
import { HistoryChart } from "@/components/history-chart";
import { Origin, Panel } from "@/components/ui";
import { YearChart } from "@/components/year-chart";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { strengths } from "@/lib/engine/highlights";
import { band, type Score } from "@/lib/engine/scores";
import { money, show, unitName } from "@/lib/format";
import { reportOn } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props);
const KEY = ["revenue", "eps", "operatingMargin", "roic", "roe", "debtToEquity", "freeCashFlow"];

function Verdict({ score }: { score: Score }) {
  return <span className="flex items-center gap-3"><Dial score={score} /><span className="text-soft">{score.total === null ? "No score" : band(score.total)}</span></span>;
}

export default async function Overview(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  const { profile, snapshot, fund } = company;
  const report = latest ? await reportOn(company, years) : null;
  const all = report?.metrics ?? [];
  const warnings = report?.risks.filter((r) => r.level !== "fine") ?? [];
  const serious = report?.risks.filter((r) => r.level === "serious").length ?? 0;
  const currency = company.price.currency ?? "GBP";
  const year = company.history.slice(-252).map((p) => p.value);
  const facts: [string, string][] = [
    ...(company.kind === "Company" ? [["Company value", snapshot?.marketCap ? show(snapshot.marketCap, { kind: "money", currency }) : "No data"], ["Industry", profile.industry ?? "No data"], ["Based in", profile.country ?? "No data"], ["Employees", profile.employees?.toLocaleString("en-GB") ?? "No data"]] as [string, string][] : []),
    ["Highest close in a year", year.length ? money(Math.max(...year), company.quotedIn) : "No data"],
    ["Lowest close in a year", year.length ? money(Math.min(...year), company.quotedIn) : "No data"],
  ];
  const sentences = profile.description?.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
  const intro = sentences.slice(0, 2).join("").trim() || profile.description;
  const answers: [string, string, React.ReactNode][] = report ? [
    ["Is it a good business?", "scores", <Verdict key="q" score={report.quality} />],
    ["Is it a good price?", "scores", <Verdict key="a" score={report.attractiveness} />],
    ["What might it be worth?", "valuation", report.fair === null ? <span className="text-xl text-soft">No estimate</span> : <span className="figure text-[1.6rem] sm:text-4xl">{money(report.fair, company.quotedIn)}</span>],
    ["What could go wrong?", "risks", <><span className="figure text-4xl">{serious}</span><span className="text-soft"> serious {serious === 1 ? "warning" : "warnings"}</span></>],
  ] : [];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {report && <div className="lg:col-span-3"><Suspense fallback={<div className="card"><Loading text="Working out a recommendation" className="min-h-64 p-7" /></div>}><CallCard report={report} /></Suspense></div>}
      {company.kind === "Fund" && <p className="text-sm text-soft lg:col-span-3">There&apos;s no buy or don&apos;t buy for funds. These rules judge one company&apos;s accounts, and a fund holds many companies.</p>}
      {answers.length > 0 && <ul className="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-4">{answers.map(([question, page, answer]) => <li key={question}><Link href={`/analyse/${company.ticker}/${page}`} className="tile flex flex-col justify-between gap-5"><span className="text-sm text-soft">{question}</span><span className="flex min-h-16 flex-wrap items-center gap-x-2">{answer}</span></Link></li>)}</ul>}
      <div className="flex flex-wrap gap-3 empty:hidden lg:col-span-3">{report && <Link href={`/analyst?t=${company.ticker}`} className="button-quiet">Ask the AI analyst</Link>}<BrokerButton ticker={company.ticker} /></div>
      <Panel title="Share price" note={unitName(company.quotedIn)} className="lg:col-span-2">
        <HistoryChart rows={company.history.map((p) => ({ date: p.date, price: p.value }))} series={[{ key: "price", name: company.name, color: "var(--color-series-1)", ridge: "var(--color-ridge-1)" }]} label={`${company.name} share price`} currency={company.quotedIn} />
      </Panel>
      <Panel title={company.kind === "Fund" ? "The fund" : "The business"}>
        <div className="space-y-3 p-5">
          {intro ? <p className="text-sm">{intro}</p> : <p className="text-sm text-soft">{company.kind === "Fund" ? "A fund holds many companies, so it's judged on what's inside, not on its own accounts." : "No description available."}</p>}
          {sentences.length > 2 && <details className="text-sm"><summary className="inline-flex gap-1.5 min-h-11 cursor-pointer items-center text-soft hover:text-ink">Read more<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><p>{sentences.slice(2).join("")}</p></details>}
          <dl className="space-y-1.5 border-t border-line pt-3 text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
        </div>
      </Panel>
      {fund && <Panel title="Largest holdings" className="lg:col-span-2"><Shares rows={fund.holdings} /></Panel>}
      {fund && <Panel title="By sector"><Shares rows={fund.sectors} /></Panel>}
      {latest && <>
        <Panel title="Strengths" note="From fixed rules"><HighlightList items={strengths(all, years, profile.industry)} empty="No rule for a strength was met." /></Panel>
        <Panel title="Warnings" note={warnings.length > 5 ? `First 5 of ${warnings.length}` : "From fixed rules"}><RiskList risks={warnings.slice(0, 5)} empty="No warnings from these checks. That doesn't mean there are no risks." /></Panel>
        <Panel title="Key measures" note={latest.label}>
          <ul className="divide-y divide-line">{all.filter((m) => KEY.includes(m.key)).map((m) => <li key={m.key} className="grid grid-cols-[1fr_auto] gap-x-3 px-5 py-2"><span>{m.name}</span><span className="num text-right">{m.latest === null ? "–" : show(m.latest, m.unit)}</span><span className="col-span-2"><TrendLabel trend={m.trend} /></span><span className="col-span-2 text-sm text-soft">{m.explain}</span></li>)}</ul>
          <Link href={`/analyse/${company.ticker}/health`} className="flex min-h-11 items-center border-t border-line px-5 text-sm link">See every measure</Link>
        </Panel>
        <Panel title="Sales and profit" note="Reported years only, no estimates" className="lg:col-span-3">
          <YearChart rows={years.map((y) => ({ label: y.label, values: [y.lines.revenue, y.lines.netIncome] }))} names={["Revenue", "Net income"]} unit={{ kind: "money", currency: latest.origin.currency ?? "GBP" }} label="Revenue and net income by year" /><div className="px-5 pb-5"><Origin figure={latest.origin} /></div>
        </Panel>
      </>}
      {!latest && company.kind === "Company" && <p className="text-soft lg:col-span-3">No accounts are available for this company, so it can&apos;t be analysed further.</p>}
    </div>
  );
}
