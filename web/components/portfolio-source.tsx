import { TROUBLE } from "@/lib/broker";
import { day, money } from "@/lib/format";
import type { From } from "@/lib/holdings";

/** Says where the portfolio figures came from and how fresh they are. */
export function PortfolioSource({ from, updated }: { from: From; updated: string | null }) {
  if (from.trouble) return <p role="alert" className="mt-2 max-w-xl text-sm text-loss">{TROUBLE[from.trouble]} This is your last saved list, so it may be out of date.</p>;
  if (from.linked && from.at) return <p className="mt-1 text-xs text-soft">Live from Trading 212 at {new Date(from.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}.{from.cash !== null && ` Plus ${money(from.cash, "GBP")} in cash.`}</p>;
  return updated && <p className="mt-1 text-xs text-soft">Yahoo Finance prices from {day(updated)}. Trading 212 may differ slightly, and cash isn&apos;t included.</p>;
}
