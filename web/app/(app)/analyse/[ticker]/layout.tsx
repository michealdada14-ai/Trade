import { BrokerLink } from "@/components/broker-link";
import { CompanyTabs } from "@/components/company/tabs";
import { Change, Origin } from "@/components/ui";
import { type CompanyParams, loadCompany } from "@/lib/company";
import { money, unitName } from "@/lib/format";
import { Roll } from "@/components/roll";
import { WatchButton } from "@/components/save-forms";
import { loadPortfolio } from "@/lib/holdings";
import { canSave, readSaved } from "@/lib/store";

export default async function CompanyLayout({ params, children }: CompanyParams & { children: React.ReactNode }) {
  const { company } = await loadCompany({ params });
  const [watchlist, holdings] = await Promise.all([readSaved().then((s) => s.state.watchlist, () => []), loadPortfolio().then((p) => p.holdings, () => [])]);
  const has = (list: { ticker: string }[]) => list.some((x) => x.ticker === company.ticker);
  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div><p className="text-sm text-soft"><BrokerLink ticker={company.ticker} />{[company.exchange, company.profile.sector ?? company.kind].filter(Boolean).map((part) => ` · ${part}`)}</p><h1 className="mt-1 text-4xl sm:text-5xl">{company.name}</h1></div>
        <div className="sm:text-right"><p><span className="figure text-4xl"><Roll text={money(company.price.value, company.quotedIn)} /></span> {company.dayChange !== null && <><Change value={company.dayChange} digits={2} /> <span className="text-sm text-soft">on the day</span></>}</p><div className="mt-1" /><Origin figure={{ ...company.price, currency: unitName(company.quotedIn) }} /><div className="text-sm text-soft">{has(holdings) ? "In your portfolio" : has(watchlist) ? "On your watchlist" : canSave() && <WatchButton ticker={company.ticker} />}</div></div>
      </header>
      {company.partial && <p role="alert" className="mb-4 notice text-loss">Some of this company&apos;s figures didn&apos;t load, so scores, ratios and fair value may be missing or wrong. Refresh in a moment.</p>}
      <CompanyTabs ticker={company.ticker} fund={company.kind === "Fund"} />
      {children}
    </>
  );
}
