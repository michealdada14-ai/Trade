import { notFound } from "next/navigation";
import { NewsList } from "@/components/news-list";
import { Change, Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, findCompany } from "@/lib/company";
import { data } from "@/lib/data";
import { recent } from "@/lib/engine/recent";
import { day } from "@/lib/format";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "last 30 days");

/** An S&P 500 fund in the share's own currency, so exchange rates don't blur the comparison. */
const MARKET: Record<string, string> = { USD: "VOO", GBP: "VUAG.L" };

export default async function News({ params }: CompanyParams) {
  const company = await findCompany((await params).ticker);
  if (!company) notFound();
  const market = MARKET[company.price.currency ?? ""];
  const [stories, index] = await Promise.all([
    data.news(company.ticker, company.name).catch(() => null), market && market !== company.ticker ? data.quote(market).catch(() => null) : null,
  ]);
  const month = recent(company.history, index?.history ?? null);
  const fresh = stories && month ? stories.filter((s) => s.date > month.from).slice(0, 25) : (stories?.slice(0, 25) ?? null);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.6fr]">
      {month && <Panel title="Last 30 days" note={`Since ${day(month.from)}`}>
        <dl className="space-y-1.5 p-5 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-soft">Share price</dt><dd>{month.move === null ? "No data" : <Change value={month.move} />}</dd></div>
          {month.market != null && <div className="flex justify-between gap-4"><dt className="text-soft">S&amp;P 500 fund</dt><dd><Change value={month.market} /></dd></div>}
        </dl>
        {month.biggest.length > 0 && <><h3 className="border-t border-line px-5 pt-3 text-sm text-soft">Biggest days</h3><ul className="space-y-1.5 px-5 pb-5 pt-2 text-sm">{month.biggest.map((b) => <li key={b.date} className="flex justify-between gap-4"><span>{day(b.date)}</span><Change value={b.change} /></li>)}</ul></>}
        <p className="border-t border-line p-5 text-sm text-soft">A month is mostly noise for a 5 to 15-year investment. Use it to spot news that changes the business, not to time a purchase.</p>
      </Panel>}
      <Panel title="Headlines" note="From Yahoo Finance"><NewsList stories={fresh} /></Panel>
    </div>
  );
}
