import type { Metadata } from "next";
import Link from "next/link";
import { TrendLabel } from "@/components/company/metric-list";
import { PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { type Metric, metrics } from "@/lib/engine/metrics";
import { percent, show } from "@/lib/format";

export const metadata: Metadata = { title: "Financial health" };

export default async function HealthIndex() {
  const rows = await Promise.all((await data.companies()).map(async (company) => {
    const all = metrics(await data.financials(company.ticker), company.sector);
    return { company, get: (key: string) => all.find((m) => m.key === key) };
  }));
  const value = (m: Metric | undefined) => (m?.latest == null ? "–" : show(m.latest, m.unit));
  return (
    <>
      <PageHead title="Financial health">The main measures for every company. Choose one to see its full history.</PageHead>
      <Panel title="All companies" note="Latest financial year · sample data">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="All companies, scrolls sideways">
          <table className="w-full text-left text-sm">
            <thead className="text-soft"><tr><th scope="col" className="sticky left-0 bg-panel px-4 py-2 font-normal">Company</th>{["Sales growth, 3 yrs", "Operating margin", "Return on capital", "Debt to equity"].map((h) => <th key={h} scope="col" className="px-3 py-2 text-right font-normal">{h}</th>)}<th scope="col" className="px-4 py-2 font-normal">Margin trend</th></tr></thead>
            <tbody>{rows.map(({ company, get }) => {
              const growth = get("revenue")?.spans[3].value;
              return (
                <tr key={company.ticker} className="border-t border-line">
                  <th scope="row" className="sticky left-0 max-w-40 bg-panel px-4 font-normal sm:max-w-none"><Link href={`/analyse/${company.ticker}/health`} className="flex min-h-12 items-center underline decoration-line underline-offset-4 hover:decoration-brand">{company.name}</Link></th>
                  <td className="num px-3 text-right">{growth == null ? "–" : percent(growth)}</td><td className="num px-3 text-right">{value(get("operatingMargin"))}</td><td className="num px-3 text-right">{value(get("roic"))}</td><td className="num px-3 text-right">{value(get("debtToEquity"))}</td>
                  <td className="px-4"><TrendLabel trend={get("operatingMargin")?.trend ?? "Not enough data"} /></td>
                </tr>);
            })}</tbody>
          </table>
        </div>
        <p className="border-t border-line p-4 text-sm text-soft">A dash means there&apos;s no figure, or the measure doesn&apos;t suit that kind of company. Sales growth is the yearly average.</p>
      </Panel>
    </>
  );
}
