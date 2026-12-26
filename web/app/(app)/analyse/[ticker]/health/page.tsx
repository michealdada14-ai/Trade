import { MetricExplorer } from "@/components/company/metric-explorer";
import { MetricList } from "@/components/company/metric-list";
import { Origin, Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { type Group, isBank, metrics } from "@/lib/engine/metrics";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "financial health");

const GROUPS: [Group, string, string][] = [
  ["Growth", "Growth", "Average growth per year"],
  ["Profitability", "Profitability", "How much it keeps, and how well it uses its money"],
  ["Strength", "Financial strength", "Whether it could survive a bad few years"],
  ["Shareholders", "What shareholders get", "Dividends and share count"],
];

export default async function Health(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  if (!latest) return <p className="text-soft">No accounts are available for this company.</p>;
  const all = metrics(years, company.sector);
  return (
    <div className="space-y-4">
      {isBank(company.sector) && <p className="border border-line bg-raised p-4 text-sm">Banks work differently, because borrowing and lending is their business. Measures such as debt to equity and free cash flow would mislead, so they&apos;re left out.</p>}
      {years.length < 11 && <p className="border border-line bg-raised p-4 text-sm">Only {years.length} years of accounts are available, so some longer comparisons are blank.</p>}
      <Panel title="See any measure over time" note="Reported years only"><MetricExplorer metrics={all} /></Panel>
      {GROUPS.map(([group, title, note]) => {
        const rows = all.filter((m) => m.group === group);
        return rows.length > 0 && <Panel key={group} title={title} note={note}><MetricList metrics={rows} /></Panel>;
      })}
      <Panel title="How this is worked out">
        <div className="space-y-2 p-4 text-sm text-soft">
          <p>Improving or deteriorating compares the latest year with the average of the three before it. A change of 5% or less is steady. For growth, it compares the last three years with the three before those, and a gap of 1 percentage point or less is steady. Slower growth is still growth, so it only counts as deteriorating if the figure actually fell.</p>
          <p>“Loss” means growth can&apos;t be calculated, because the company lost money at the start or end. A dash means there&apos;s no figure, or it would be meaningless, such as interest cover without a profit.</p>
          <Origin figure={latest.origin} />
        </div>
      </Panel>
    </div>
  );
}
