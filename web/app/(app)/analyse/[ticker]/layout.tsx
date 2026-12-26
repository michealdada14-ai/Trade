import { CompanyTabs } from "@/components/company/tabs";
import { Change, Origin } from "@/components/ui";
import { type CompanyParams, loadCompany } from "@/lib/company";
import { money } from "@/lib/format";

export default async function CompanyLayout({ params, children }: CompanyParams & { children: React.ReactNode }) {
  const { company } = await loadCompany({ params });
  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div><p className="text-sm text-soft">{company.ticker} · {company.market} · {company.sector}</p><h1 className="text-3xl">{company.name}</h1></div>
        <div className="sm:text-right"><p><span className="num text-3xl">{money(company.price.value, company.price.currency)}</span> <Change value={company.dayChange.value} digits={2} /> <span className="text-sm text-soft">today</span></p><Origin figure={company.price} /></div>
      </header>
      <CompanyTabs ticker={company.ticker} />
      {children}
    </>
  );
}
