import { RiskList } from "@/components/company/risk-list";
import { Origin, Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { reportOn } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "risks");

export default async function Risks(props: CompanyParams) {
  const { company, years, latest } = await loadCompany(props);
  const { risks } = await reportOn(company, years);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="Warnings" note="From fixed rules"><RiskList risks={risks.filter((r) => r.level !== "fine")} empty="No warnings from these checks. That doesn't mean there are no risks." /></Panel>
      <Panel title="Checks passed"><RiskList risks={risks.filter((r) => r.level === "fine")} empty="None passed." /></Panel>
      <div className="space-y-2 text-sm text-soft lg:col-span-2"><p className="max-w-3xl">These checks only see the accounts and share price. They can&apos;t see legal cases, reliance on one big customer, new rivals or fraud, so read the latest annual report too.</p>{latest && <Origin figure={latest.origin} />}</div>
    </div>
  );
}
