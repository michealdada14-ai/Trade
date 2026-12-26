import type { Metadata } from "next";
import { Tracked } from "@/components/tracked";
import { money } from "@/lib/format";
import { loadTracked } from "@/lib/report";

export const metadata: Metadata = { title: "Valuation" };

export default async function Valuation() {
  const tracked = await loadTracked();
  return <Tracked title="Valuation" intro="What each company might be worth, against its price today. Choose one to change the assumptions." page="valuation" note="Base case estimates" tracked={tracked}
    words={["fair", "safety", "entry"]} heads={["Price", "Fair value"]} row={({ company, setup, verdict, fair }) => ({
      note: !setup ? "Needs a different method" : !setup.profitable ? "Losing money, so no estimate" : (verdict?.view ?? "No estimate"),
      cells: [money(company.price.value, company.quotedIn), fair === null ? "–" : money(fair, company.quotedIn)],
    })} />;
}
