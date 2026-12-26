import "server-only";
import { data, rate } from "./data";
import type { Company } from "./data/types";

/** Up to four companies in the same industry, closest in size. */
export async function findRivals(company: Company): Promise<string[]> {
  const { industry } = company.profile;
  const size = company.snapshot?.marketCap;
  if (!industry || !size) return [];
  const inDollars = async (amount: number, currency: string) => amount * (await rate(currency, "USD"));
  const [mine, { found }] = await Promise.all([inDollars(size, company.price.currency ?? "USD"), data.screen({ market: "both", industry })]);
  const others = await Promise.all(found
    .filter((f) => f.ticker !== company.ticker && f.name !== company.name && ["USD", "GBP"].includes(f.currency))
    .map(async (f) => ({ ticker: f.ticker, gap: Math.abs(Math.log((await inDollars(f.size, f.currency)) / mine)) })));
  return others.sort((a, b) => a.gap - b.gap).slice(0, 4).map((o) => o.ticker);
}
