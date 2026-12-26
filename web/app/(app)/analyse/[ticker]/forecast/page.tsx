import { ForecastTool } from "@/components/company/forecast-tool";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { WHY_NOT } from "@/lib/engine/valuation";
import { reportOn } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "forecast");

export default async function Forecast(props: CompanyParams) {
  const { company, years } = await loadCompany(props);
  const { blocked, setup } = await reportOn(company, years);
  return setup ? <div className="space-y-4"><ForecastTool setup={setup} /></div> : <p className="border border-line bg-raised p-4">{WHY_NOT[blocked ?? "missing"]}</p>;
}
