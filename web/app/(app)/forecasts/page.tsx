import type { Metadata } from "next";
import { Tracked } from "@/components/tracked";
import { outlook, outlooks } from "@/lib/engine/forecast";
import { money, percent } from "@/lib/format";
import { loadTracked } from "@/lib/report";

export const metadata: Metadata = { title: "Forecasts" };

export default async function Forecasts() {
  const tracked = await loadTracked();
  return <Tracked title="Forecasts" intro="Where each share price could be in 10 years, in the base case. Choose one to see every case and change the assumptions." page="forecast" note="Estimates, not predictions" tracked={tracked}
    words={["bear"]} heads={["Price now", "In 10 years", "A year"]} row={({ company, setup }) => {
      const now = money(company.price.value, company.quotedIn);
      const end = setup?.profitable ? outlook(setup.inputs, outlooks(setup).base).at(-1) : undefined;
      return end ? { note: "", cells: [now, money(end.price, company.quotedIn), end.price > 0 ? percent(end.yearly) : "All lost"] } : { note: setup ? "Losing money, so no forecast" : "Needs a different method", cells: [now, "–", "–"] };
    }} />;
}
