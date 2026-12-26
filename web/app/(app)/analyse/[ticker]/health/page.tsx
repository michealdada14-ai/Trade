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
  const all = metrics(years, company.profile.industry);
  return (
    <div className="space-y-4">
      {isBank(company.profile.industry) && <p className="border border-line bg-raised p-4 text-sm">Banks and insurers work differently, because handling other people&apos;s money is their business. Measures such as debt to equity and free cash flow would mislead, so they&apos;re left out.</p>}
      {years.length < 11 && <p className="border border-line bg-raised p-4 text-sm">The free data covers {years.length} years of accounts for this company, so longer comparisons are left out.</p>}
      <Panel title="See any measure over time" note="Reported years only"><MetricExplorer metrics={all} /></Panel>
      {GROUPS.map(([group, title, note]) => {
        const rows = all.filter((m) => m.group === group);
        return rows.length > 0 && <Panel key={group} title={title} note={note}><MetricList metrics={rows} years={years.length} /></Panel>;
      })}
      <Panel title="How this is worked out">
        <div className="space-y-2 p-4 text-sm text-soft">
          <p>Improving or deteriorating compares the latest year with the average of the three before it. A change of 5% or less is steady. For growth, it compares the last three years with the three before those, or the last year with the years before it when there are fewer than seven years. A gap of 1 percentage point or less is steady. Slower growth is still growth, so it only counts as deteriorating if the figure actually fell.</p>
          <p>“Loss” means growth can&apos;t be calculated, because the company lost money at the start or end. A dash means there&apos;s no figure, or it would be meaningless, such as interest cover without a profit.</p>
          <p>Earnings and dividends per share use the number of shares at the year end, so they can differ slightly from the company&apos;s own report.</p>
          <Origin figure={latest.origin} />
        </div>
      </Panel>
    </div>
  );
}
