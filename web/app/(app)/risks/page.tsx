import type { Metadata } from "next";
import { Tracked } from "@/components/tracked";
import { loadTracked } from "@/lib/report";

export const metadata: Metadata = { title: "Risks" };

export default async function Risks() {
  const tracked = await loadTracked();
  return <Tracked title="Risks" intro="Warning signs in each company's accounts and share price. Choose one to see the figures behind them." page="risks" note="From fixed rules" tracked={tracked}
    heads={["Serious", "Watch", "Passed"]} row={({ risks }) => ({
      note: risks.filter((r) => r.level === "serious").slice(0, 2).map((r) => r.title).join(", "),
      cells: (["serious", "watch", "fine"] as const).map((level) => String(risks.filter((r) => r.level === level).length)),
    })} />;
}
