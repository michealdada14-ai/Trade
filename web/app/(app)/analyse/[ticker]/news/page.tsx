import { NewsList } from "@/components/news-list";
import { Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, findCompany } from "@/lib/company";
import { data } from "@/lib/data";
import { notFound } from "next/navigation";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "news");

export default async function News({ params }: CompanyParams) {
  const company = await findCompany((await params).ticker);
  if (!company) notFound();
  const stories = await data.news(company.ticker, company.name).catch(() => null);
  return <Panel title="News" note="Headlines from Yahoo Finance" className="max-w-3xl"><NewsList stories={stories} /></Panel>;
}
