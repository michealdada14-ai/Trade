import type { Metadata } from "next";
import Link from "next/link";
import { Words } from "@/components/words";
import { TrendLabel } from "@/components/company/metric-list";
import { NoHoldings } from "@/components/no-holdings";
import { PageHead, Panel } from "@/components/ui";
import { type Metric, metrics } from "@/lib/engine/metrics";
import { percent, show } from "@/lib/format";
import { loadTracked } from "@/lib/report";

export const metadata: Metadata = { title: "Financial health" };

export default async function HealthIndex() {
  const { rows: owned, problem, failed } = await loadTracked();
  const rows = owned.map(({ company, metrics }) => ({ company, get: (key: string) => metrics.find((m) => m.key === key) }));
  const value = (m: Metric | undefined) => (m?.latest == null ? "–" : show(m.latest, m.unit));
  return (
    <>
      <PageHead title="Financial health">The main measures for the companies you own or watch. Choose one to see everything.</PageHead>
      {problem ? <NoHoldings problem={problem} /> : <Panel title="Companies you own or watch" note="Latest financial year">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Companies you own or watch, scrolls sideways">
          <table className="w-full text-left text-sm">
            <thead className="text-soft"><tr><th scope="col" className="sticky left-0 bg-panel px-5 py-2 font-normal">Company</th>{["Sales growth, 3 yrs", "Operating margin", "Return on capital", "Debt to equity"].map((h) => <th key={h} scope="col" className="px-3 py-2 text-right font-normal">{h}</th>)}<th scope="col" className="px-5 py-2 font-normal">Margin trend</th></tr></thead>
            <tbody>{rows.map(({ company, get }) => {
              const growth = get("revenue")?.spans[3].value;
              return (
                <tr key={company.ticker} className="border-t border-line">
                  <th scope="row" className="sticky left-0 max-w-40 bg-panel px-5 font-normal sm:max-w-none"><Link href={`/analyse/${company.ticker}/health`} className="flex min-h-12 items-center link">{company.name}</Link></th>
                  <td className="num px-3 text-right">{growth == null ? "–" : percent(growth)}</td><td className="num px-3 text-right">{value(get("operatingMargin"))}</td><td className="num px-3 text-right">{value(get("roic"))}</td><td className="num px-3 text-right">{value(get("debtToEquity"))}</td>
                  <td className="px-5"><TrendLabel trend={get("operatingMargin")?.trend ?? "Not enough data"} /></td>
                </tr>);
            })}</tbody>
          </table>
        </div>
        <Words list={["growth", "margin", "roic", "gearing"]} />
        <p className="border-t border-line p-5 text-sm text-soft">A dash means there&apos;s no figure, or the measure doesn&apos;t suit that kind of company. Sales growth is the yearly average.{failed > 0 && <span className="text-loss"> {failed} didn&apos;t load. Try again in a few minutes.</span>}</p>
      </Panel>}
    </>
  );
}
