import "server-only";
import { cache } from "react";
import { findCompany } from "./company";
import { data } from "./data";
import { loadPortfolio } from "./holdings";

/** Full details for each company you own. One that fails to load is left out and counted. */
export const loadOwned = cache(async () => {
  const { companies, problem } = await loadPortfolio();
  const loaded = await Promise.all(companies.map(async (c) => {
    try {
      const [company, years] = await Promise.all([findCompany(c.ticker), data.financials(c.ticker)]);
      return company && { company, years };
    } catch { return null; }
  }));
  const rows = loaded.filter((l) => l !== null);
  return { rows, problem, failed: loaded.length - rows.length };
});
