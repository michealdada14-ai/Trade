import Link from "next/link";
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
      <p className="max-w-3xl text-sm text-soft lg:col-span-2"><span className="text-loss">Serious</span> means it could really hurt the company or your money, so understand it before you invest. <span className="text-warn">Watch</span> means keep an eye on it. Good companies often have one or two warnings, and a warning isn&apos;t an instruction to sell.</p>
      <Panel title="Warnings" note="From fixed rules"><RiskList risks={risks.filter((r) => r.level !== "fine")} empty="No warnings from these checks. That doesn't mean there are no risks." /></Panel>
      <Panel title="Checks passed"><RiskList risks={risks.filter((r) => r.level === "fine")} empty="None passed." /></Panel>
      <div className="space-y-2 text-sm text-soft lg:col-span-2"><p className="max-w-3xl">These checks only see the accounts and share price. They can&apos;t see reliance on one big customer, new rivals or fraud, so read the latest annual report too. Political, leadership and legal news is under <Link href={`/analyse/${company.ticker}/events`} className="link">Politics and people</Link>.</p>{latest && <Origin figure={latest.origin} />}</div>
    </div>
  );
}
