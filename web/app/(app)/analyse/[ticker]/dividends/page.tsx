import { Origin, Panel } from "@/components/ui";
import { YearChart } from "@/components/year-chart";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { dividendStreak, metrics } from "@/lib/engine/metrics";
import { money, percent, perShare, share, unitName } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "dividends");

export default async function Dividends(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  const paid = latest?.lines.dividendPerShare;
  if (!latest || !paid) return <Panel title="Dividends"><p className="p-5">{latest && years.every((y) => !y.lines.dividendPerShare) ? `There are no dividends in the accounts available for ${company.name}. Any return would have to come from the share price.` : "No dividend was paid in the latest year."}</p></Panel>;
  const currency = latest.origin.currency ?? "GBP";
  const yearAgo = new Date(Date.parse(company.price.updated) - 365 * 86_400_000).toISOString().slice(0, 10);
  const recent = company.dividends.filter((d) => d.date > yearAgo).reduce((sum, d) => sum + d.amount, 0);
  const payout = metrics(years, company.profile.industry).find((m) => m.key === "payout")?.latest;
  const cover = payout ? 1 / payout : null;
  const span = Math.min(5, years.length - 1);
  const before = years.at(-1 - span)?.lines.dividendPerShare;
  const streak = dividendStreak(years);
  const facts: [string, string, string][] = [
    ["Dividend yield", recent ? share(recent / company.price.value) : "None", "From the last 12 months. 4% would mean £4 for every £100 of shares at today's price"],
    ["Paid per share", money(paid, perShare(currency), currency === "GBP" ? 2 : 3), `Cash for each share you own, ${latest.label}`],
    ["Growth", before && span > 0 ? percent((paid / before) ** (1 / span) - 1) : "No data", `Average per year over ${span} years`],
    ["Raised in a row", `${streak} year${streak === 1 ? "" : "s"}`, "Up to the latest year"],
    ["Covered by profit", cover ? `${cover.toFixed(1)}x` : "Not covered", "2.0x means it earns twice what it pays out. Below about 1.3x, a bad year could mean a cut"],
  ];
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-soft">A dividend is cash a company pays you for owning its shares, usually a few times a year. It isn&apos;t guaranteed. A very high yield can be a warning, because it often means the share price has dropped and people expect a cut.</p>
      <dl className="grid grid-cols-2 card sm:grid-cols-3 lg:grid-cols-5">{facts.map(([name, value, note]) => <div key={name} className="p-5"><dt className="text-sm text-soft">{name}</dt><dd><span className="num block text-xl">{value}</span><span className="text-xs text-soft">{note}</span></dd></div>)}</dl>
      <Panel title="Dividend per share against earnings per share" note={`${unitName(perShare(currency))} · reported years only`}>
        <YearChart rows={years.map((y) => ({ label: y.label, values: [y.lines.eps, y.lines.dividendPerShare] }))} names={["Earnings per share", "Dividend per share"]} unit={{ kind: "perShare", currency }} label="Earnings and dividend per share by year" />
        <div className="px-5 pb-5"><p className="mb-1 text-sm text-soft">A dividend is safer when earnings are comfortably higher. Dividends can be cut at any time.</p><Origin figure={latest.origin} /></div>
      </Panel>
    </div>
  );
}
