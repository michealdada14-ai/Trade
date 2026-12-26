import Link from "next/link";
import { Origin, Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { OFFICIAL } from "@/lib/data/sec-parse";
import type { Line } from "@/lib/data/types";
import { day } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "statements");

type Row = [line: Line, name: string, total?: boolean];
const VIEWS: Record<string, { name: string; rows: Row[] }> = {
  income: { name: "Income statement", rows: [["revenue", "Revenue", true], ["costOfSales", "Cost of sales"], ["grossProfit", "Gross profit", true], ["operatingCosts", "Operating costs"], ["operatingIncome", "Operating income", true], ["interest", "Interest"], ["tax", "Tax"], ["netIncome", "Net income", true], ["dilutedShares", "Diluted shares"], ["eps", "Earnings per share"]] },
  balance: { name: "Balance sheet", rows: [["cash", "Cash and short-term investments"], ["currentAssets", "Current assets"], ["totalAssets", "Total assets", true], ["currentLiabilities", "Current liabilities"], ["debt", "Total debt"], ["totalLiabilities", "Total liabilities", true], ["equity", "Shareholders' equity", true]] },
  cash: { name: "Cash flow", rows: [["operatingCashFlow", "Operating cash flow", true], ["capex", "Capital spending"], ["freeCashFlow", "Free cash flow", true], ["stockPay", "Share-based pay"], ["dividendsPaid", "Dividends paid"], ["buybacks", "Shares bought back"], ["sharesIssued", "New shares sold"], ["dividendPerShare", "Dividend per share"]] },
};
const NAMES: Partial<Record<Line, string>> = { revenue: "revenue", netIncome: "net income", totalAssets: "total assets", operatingCashFlow: "operating cash flow" };
const PER_SHARE: Line[] = ["eps", "dividendPerShare"];

function write(line: Line, value: number | null, digits: number) {
  if (value === null) return "–";
  if (PER_SHARE.includes(line)) return value.toFixed(3);
  return (value / 1e6).toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export default async function Statements({ params, searchParams }: CompanyParams & { searchParams: Promise<{ view?: string | string[] }> }) {
  const { company, years, latest } = await loadCompany({ params });
  const asked = (await searchParams).view;
  const view = typeof asked === "string" && Object.hasOwn(VIEWS, asked) ? asked : "income";
  const chosen = VIEWS[view];
  if (!latest || !chosen) return <p className="text-soft">No accounts are available for this company.</p>;
  const rows = chosen.rows.filter(([line]) => years.some((y) => y.lines[line] !== null));
  const newest = years.toReversed();
  const official = years.filter((y) => y.origin.source === OFFICIAL);
  const checked = years.filter((y) => y.differs);
  // A gap in most years means the two sources measure it differently, not that one is wrong.
  const unlike = (Object.keys(NAMES) as Line[]).filter((l) => checked.filter((y) => y.differs?.includes(l)).length > checked.length / 2);
  const wrong = checked.map((y) => ({ label: y.label, lines: (y.differs ?? []).filter((l) => !unlike.includes(l)) })).filter((y) => y.lines.length);
  const digits = (latest.lines.revenue ?? 0) < 2e9 ? 1 : 0; // smaller companies need the extra detail
  return (
    <>
      <nav aria-label="Statement" className="mb-4 flex flex-wrap gap-2">
        {Object.entries(VIEWS).map(([key, v]) => <Link key={key} href={`/analyse/${company.ticker}/statements?view=${key}`} scroll={false} aria-current={key === view ? "true" : undefined} className={`flex min-h-11 items-center border px-4 text-sm ${key === view ? "border-brand bg-raised" : "border-line text-soft hover:text-ink"}`}>{v.name}</Link>)}
      </nav>
      <Panel title={chosen.name} note={`${latest.origin.currency} millions, except per share · newest first`}>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${chosen.name}, scrolls sideways`}>
          <table className="w-full text-sm">
            <thead><tr><th scope="col" className="sticky left-0 bg-panel px-4 py-2 text-left font-normal text-soft">Financial year</th>{newest.map((y) => <th key={y.label} scope="col" className="num px-3 py-2 text-right font-normal text-soft">{y.label}<span className="block text-xs">to {day(y.end).replace(/^\d+ /, "")}</span></th>)}</tr></thead>
            <tbody>{rows.map(([line, name, total]) => (
              <tr key={line} className={`border-t border-line ${total ? "font-semibold" : ""}`}>
                <th scope="row" className="sticky left-0 min-w-36 bg-panel px-4 py-2.5 text-left sm:min-w-56" style={{ fontWeight: "inherit" }}>{name}</th>
                {newest.map((y) => <td key={y.label} className={`num px-3 py-2.5 text-right ${(y.lines[line] ?? 0) < 0 ? "text-loss" : ""}`}>{write(line, y.lines[line], digits)}</td>)}
              </tr>))}</tbody>
          </table>
        </div>
        <div className="space-y-2 border-t border-line p-4">
          <Origin figure={latest.origin} />
          {official[0] && <p className="text-xs text-soft">Reported · {OFFICIAL} · {official[0].label} to {official.at(-1)?.label}. A dash can mean the filing defines that line differently, so it isn&apos;t shown.</p>}
          {unlike.length > 0 && <p className="text-sm">Yahoo Finance and the official filings measure {unlike.map((l) => NAMES[l]).join(" and ")} differently for this company, so compare recent and older years with care.</p>}
          {checked.length > 0 && (wrong.length ? wrong.map((y) => <p key={y.label} className="text-sm"><span aria-hidden="true" className="text-brand">▲ </span>{y.label}: {y.lines.map((l) => NAMES[l]).join(", ")} {y.lines.length === 1 ? "is" : "are"} more than 3% away from the official filing. Check the annual report before relying on {y.lines.length === 1 ? "it" : "them"}.</p>)
            : <p className="text-sm"><span aria-hidden="true" className="text-gain">✓ </span>Checked: {(Object.keys(NAMES) as Line[]).filter((l) => !unlike.includes(l)).map((l) => NAMES[l]).join(", ")} are within 3% of the official filings for {checked.map((y) => y.label).join(", ")}.</p>)}
        </div>
      </Panel>
    </>
  );
}
