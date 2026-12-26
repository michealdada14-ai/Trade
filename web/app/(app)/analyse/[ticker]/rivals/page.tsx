import Link from "next/link";
import { CompareTable } from "@/components/compare-table";
import { Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { loadReport } from "@/lib/report";
import { findRivals } from "@/lib/rivals";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "rivals");

export default async function Rivals(props: CompanyParams) {
  const { company } = await loadCompany(props);
  const rivals = await findRivals(company).catch(() => null);
  const reports = (await Promise.all([company.ticker, ...(rivals ?? [])].map((t) => loadReport(t).catch(() => null)))).filter((r) => r !== null);
  if (reports.length < 2) return <p className="border border-line bg-raised p-4">{rivals ? "No similar companies were found on the UK or US markets." : "The list of rivals didn't load. Try again in a few minutes."} You can still <Link className="underline underline-offset-4" href={`/compare?t=${company.ticker}`}>choose companies to compare</Link>.</p>;
  return (
    <>
      <Panel title="Against similar companies" note={company.profile.industry ?? undefined}><CompareTable reports={reports} /></Panel>
      <p className="mt-4 max-w-3xl text-sm text-soft">These are the companies closest in size in the same industry on the UK and US markets. Some may not compete directly. <Link className="text-ink underline underline-offset-4" href={`/compare?t=${reports.slice(0, 4).map((r) => r.company.ticker).join(",")}`}>Change the companies</Link></p>
    </>
  );
}
