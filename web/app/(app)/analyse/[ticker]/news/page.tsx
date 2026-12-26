import { Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { data } from "@/lib/data";
import { day } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "news");

export default async function News(props: CompanyParams) {
  const { company } = await loadCompany(props);
  const stories = await data.news(company.ticker);
  return (
    <Panel title="News" note="Invented examples" className="max-w-3xl">
      {stories.length === 0 ? <p className="p-4 text-soft">No news for {company.name}.</p> : (
        <ul className="divide-y divide-line">{stories.map((n) => <li key={n.title} className="px-4 py-4"><h3 className="font-semibold">{n.title}</h3><p className="mb-2 text-xs text-soft">{n.source} · {day(n.date)}</p><p className="text-sm"><span className="text-soft">Why it matters. </span>{n.why}</p></li>)}</ul>)}
    </Panel>
  );
}
