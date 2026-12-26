import Link from "next/link";
import { Words } from "@/components/words";
import type { Metric } from "@/lib/engine/metrics";
import { money, show } from "@/lib/format";
import type { Report } from "@/lib/report";
import { Total } from "./company/score";

type Row = { name: string; value: (r: Report) => number | null | undefined; say: (v: number, r: Report) => string; best?: "high" | "low" };
const percent = (v: number) => show(v, { kind: "percent" });
const times = (v: number) => `${v.toFixed(1)}x`;
const latest = (key: Metric["key"]) => (r: Report) => r.metrics.find((m) => m.key === key)?.latest;
const ratio = (name: string) => (r: Report) => r.ratios.find((x) => x.name === name)?.value;
const ROWS: Row[] = [
  { name: "Company value", value: (r) => r.company.snapshot?.marketCap, say: (v, r) => show(v, { kind: "money", currency: r.company.price.currency ?? "GBP" }) },
  { name: "Sales growth, 3 yrs", value: (r) => r.metrics.find((m) => m.key === "revenue")?.spans[3].value, say: percent, best: "high" },
  { name: "Operating margin", value: latest("operatingMargin"), say: percent, best: "high" },
  { name: "Return on capital", value: latest("roic"), say: percent, best: "high" },
  { name: "Debt to equity", value: latest("debtToEquity"), say: times, best: "low" },
  { name: "P/E", value: ratio("P/E"), say: times, best: "low" },
  { name: "Forward P/E", value: ratio("Forward P/E"), say: times, best: "low" },
  { name: "Free cash flow yield", value: ratio("Free cash flow yield"), say: percent, best: "high" },
  { name: "Fair value", value: (r) => r.fair, say: (v, r) => money(v, r.company.quotedIn) },
  { name: "Margin of safety", value: (r) => r.verdict?.safety, say: (v) => (v >= 0 ? percent(v) : "None"), best: "high" },
];

function top(reports: Report[], pick: (r: Report) => number | null | undefined, best: "high" | "low" = "high"): string | null {
  const known = reports.flatMap((r) => { const v = pick(r); return v == null ? [] : [{ ticker: r.company.ticker, v }]; });
  if (known.length < 2) return null;
  return known.reduce((a, b) => ((best === "high" ? b.v > a.v : b.v < a.v) ? b : a)).ticker;
}

export function CompareTable({ reports }: { reports: Report[] }) {
  const nameOf = (ticker: string | null) => reports.find((r) => r.company.ticker === ticker)?.company.name;
  const [strongest, cheapest] = [nameOf(top(reports, (r) => r.quality.total)), nameOf(top(reports, (r) => r.attractiveness.total))];
  return (
    <>
      {strongest && cheapest && <p className="border-b border-line p-5">{strongest === cheapest ? <><strong>{strongest}</strong> scores highest as a business and at today&apos;s price.</> : <><strong>{strongest}</strong> scores highest as a business. <strong>{cheapest}</strong> scores highest at today&apos;s price.</>}</p>}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison, scrolls sideways">
        <table className="w-full text-sm">
          <thead><tr><th scope="col" className="px-5 py-2 text-left font-normal text-soft">Measure</th>{reports.map((r) => <th key={r.company.ticker} scope="col" className="min-w-28 px-3 py-2 text-right align-bottom font-normal"><Link href={`/analyse/${r.company.ticker}`} className="link">{r.company.name}</Link><span className="block text-xs text-soft">{r.company.ticker}</span></th>)}</tr></thead>
          <tbody>
            <tr className="border-t border-line"><th scope="row" className="px-5 py-2 text-left font-normal">Business quality</th>{reports.map((r) => <td key={r.company.ticker} className="px-3 text-right"><Total score={r.quality} /></td>)}</tr>
            <tr className="border-t border-line"><th scope="row" className="px-5 py-2 text-left font-normal">Attractiveness</th>{reports.map((r) => <td key={r.company.ticker} className="px-3 text-right"><Total score={r.attractiveness} /></td>)}</tr>
            {ROWS.map((row) => { const best = row.best ? top(reports, row.value, row.best) : null; return (
              <tr key={row.name} className="border-t border-line"><th scope="row" className="px-5 py-2 text-left font-normal">{row.name}</th>{reports.map((r) => { const v = row.value(r); return <td key={r.company.ticker} className="num px-3 text-right">{v == null ? "–" : row.say(v, r)}{best === r.company.ticker && <span className="block font-sans text-xs text-brand">Best</span>}</td>; })}</tr>); })}
            <tr className="border-t border-line"><th scope="row" className="px-5 py-2 text-left font-normal">Serious risks</th>{reports.map((r) => <td key={r.company.ticker} className="num px-3 text-right">{r.risks.filter((x) => x.level === "serious").length}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <Words list={["quality", "attractiveness", "value", "growth", "margin", "roic", "gearing", "pe", "forwardPE", "cashYield", "fair", "safety"]} />
      <p className="border-t border-line p-5 text-sm text-soft">A dash means there&apos;s no figure, or the measure doesn&apos;t suit that company. The best figure in one row doesn&apos;t make a company the best buy.</p>
    </>
  );
}
