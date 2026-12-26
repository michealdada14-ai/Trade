import "server-only";
import { findCompany } from "./company";
import type { Company, Kind } from "./data/types";
import { sectorName } from "./data/yahoo-parse";

type Row = { ticker: string; name: string; kind: Kind; weight: number | null };

/** What you really own once funds are opened up. An S&P 500 fund and Nvidia shares both add to your Nvidia total. */
export async function lookInside(rows: Row[]) {
  const loaded = await Promise.all(rows.map(async (row) => ({ row, company: await findCompany(row.ticker).catch(() => null) })));
  return combine(loaded.flatMap(({ row, company }) => (company && row.weight ? [{ weight: row.weight, company }] : [])));
}

export function combine(owned: { weight: number; company: Pick<Company, "ticker" | "name" | "kind" | "fund" | "profile"> }[]) {
  const companies = new Map<string, { name: string; share: number }>();
  const sectors = new Map<string, number>();
  const add = (ticker: string, name: string, share: number) => companies.set(ticker, { name: companies.get(ticker)?.name ?? name, share: (companies.get(ticker)?.share ?? 0) + share });
  const place = (name: string, share: number) => sectors.set(name, (sectors.get(name) ?? 0) + share);
  for (const { weight, company } of owned.toSorted((a, b) => a.company.kind.localeCompare(b.company.kind))) {
    if (company.kind === "Company") { add(company.ticker, company.name, weight); place(sectorName(company.profile.sector), weight); continue; }
    company.fund?.holdings.forEach((h) => add(h.ticker ?? h.name, h.name, h.share * weight));
    if (company.fund?.sectors.length) company.fund.sectors.forEach((s) => place(s.name, s.share * weight));
    else place("Unknown", weight);
  }
  const sorted = [...companies.values()].sort((a, b) => b.share - a.share);
  const weights = Object.fromEntries([...companies].map(([ticker, c]) => [ticker, c.share]));
  return { weights, companies: sorted.slice(0, 10), seen: sorted.reduce((sum, c) => sum + c.share, 0), sectors: [...sectors].map(([name, share]) => ({ name, share })).sort((a, b) => b.share - a.share) };
}
