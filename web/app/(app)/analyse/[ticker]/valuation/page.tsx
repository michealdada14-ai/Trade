import { ValuationTool } from "@/components/company/valuation-tool";
import { Origin, Panel } from "@/components/ui";
import { YearChart } from "@/components/year-chart";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { pastPE, WHY_NOT } from "@/lib/engine/valuation";
import { reportOn } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "valuation");

export default async function Valuation(props: CompanyParams) {
  const { company, years } = await loadCompany(props);
  const { accounts, toPrice, blocked, setup, ratios: list } = await reportOn(company, years);
  const past = pastPE(years.slice(-5), company.history, toPrice);
  const now = list.find((r) => r.name === "P/E")?.value ?? null;
  const history = [...past, { label: "Now", value: now }];
  const usual = past.flatMap((p) => (p.value === null ? [] : [p.value]));
  const average = usual.length > 1 ? usual.reduce((a, b) => a + b, 0) / usual.length : null;
  return (
    <div className="space-y-4">
      {!setup ? <p className="border border-line bg-raised p-4">{WHY_NOT[blocked ?? "missing"]}</p> : <ValuationTool setup={setup} accounts={accounts} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Price ratios" note="Today's price against the figures">
          {list.length ? <ul className="divide-y divide-line">{list.map((r) => <li key={r.name} className="flex items-center justify-between gap-4 px-4 py-3"><div><h3 className="font-semibold">{r.name}</h3><p className="text-sm text-soft">{r.explain}</p></div><span className="num whitespace-nowrap text-right">{r.value === null ? r.note ?? "–" : r.kind === "percent" ? `${(r.value * 100).toFixed(1)}%` : r.name === "PEG" ? r.value.toFixed(2) : `${r.value.toFixed(1)}x`}</span></li>)}</ul> : <p className="p-4 text-soft">No ratios available.</p>}
          {company.snapshot && <div className="border-t border-line p-4"><Origin figure={company.snapshot.origin} /><p className="text-xs text-soft">Forward P/E and PEG use analysts&apos; estimates.</p></div>}
        </Panel>
        <Panel title="P/E compared with the past" note="At each financial year end">
          {usual.length ? <><YearChart rows={history.map((h) => ({ label: h.label, values: [h.value] }))} names={["P/E"]} unit={{ kind: "times" }} label="P/E by year" /><p className="px-4 pb-4 text-sm text-soft">{average !== null && now !== null && `It's ${now.toFixed(1)}x now, against an average of ${average.toFixed(1)}x. `}A lower P/E than usual can mean a bargain, or that people expect profits to fall. Loss-making years are blank.{accounts !== company.price.currency && " Past years use today's exchange rate, so they're approximate."}</p></> : <p className="p-4 text-soft">There were no profitable years to compare.</p>}
        </Panel>
      </div>
    </div>
  );
}
