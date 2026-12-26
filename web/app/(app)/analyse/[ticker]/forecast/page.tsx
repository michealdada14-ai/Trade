import { ForecastTool } from "@/components/company/forecast-tool";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { WHY_NOT } from "@/lib/engine/valuation";
import { reportOn } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "forecast");

export default async function Forecast(props: CompanyParams) {
  const { company, years } = await loadCompany(props);
  const { blocked, setup } = await reportOn(company, years);
  return setup ? <div className="space-y-4"><p className="max-w-3xl text-sm text-soft">Nobody can know a future share price. This shows what one share could be worth if things go badly, as expected or very well, so you can see how much might go right or wrong.</p><ForecastTool setup={setup} /></div> : <p className="notice">{WHY_NOT[blocked ?? "missing"]}</p>;
}
