import { Origin, Panel } from "@/components/ui";
import { YearChart } from "@/components/year-chart";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { dividendStreak, metrics } from "@/lib/engine/metrics";
import { money, percent, share } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "dividends");

export default async function Dividends(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  const paid = latest?.lines.dividendPerShare;
  if (!latest || !paid) return <Panel title="Dividends"><p className="p-4">{latest && years.every((y) => !y.lines.dividendPerShare) ? `${company.name} has never paid a dividend in the years covered. Any return would have to come from the share price.` : "No dividend was paid in the latest year."}</p></Panel>;
  const currency = latest.origin.currency ?? "GBP";
  const sameCurrency = currency === company.price.currency;
  const payout = metrics(years, company.sector).find((m) => m.key === "payout")?.latest;
  const cover = payout ? 1 / payout : null;
  const five = years.at(-6)?.lines.dividendPerShare;
  const streak = dividendStreak(years);
  const facts: [string, string, string][] = [
    ["Dividend yield", sameCurrency ? share(paid / company.price.value) : "No data", "Last year's dividend against today's price"],
    ["Paid per share", money(paid, currency, 3), latest.label],
    ["Growth", five ? percent((paid / five) ** (1 / 5) - 1) : "No data", "Average per year over 5 years"],
    ["Raised in a row", `${streak} year${streak === 1 ? "" : "s"}`, "Up to the latest year"],
    ["Covered by profit", cover ? `${cover.toFixed(1)}x` : "Not covered", "Below about 1.3x is a warning sign"],
  ];
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 border border-line bg-panel sm:grid-cols-3 lg:grid-cols-5">{facts.map(([name, value, note]) => <div key={name} className="p-4"><dt className="text-sm text-soft">{name}</dt><dd><span className="num block text-xl">{value}</span><span className="text-xs text-soft">{note}</span></dd></div>)}</dl>
      <Panel title="Dividend per share against earnings per share" note={`${currency} · reported years only`}>
        <YearChart rows={years.map((y) => ({ label: y.label, values: [y.lines.eps, y.lines.dividendPerShare] }))} names={["Earnings per share", "Dividend per share"]} unit={{ kind: "perShare", currency }} label="Earnings and dividend per share by year" />
        <div className="px-4 pb-4"><p className="mb-1 text-sm text-soft">A dividend is safer when earnings are comfortably higher. Dividends can be cut at any time.</p><Origin figure={latest.origin} /></div>
      </Panel>
    </div>
  );
}
