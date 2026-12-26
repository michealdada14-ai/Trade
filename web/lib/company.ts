import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { data } from "./data";
import type { Company, Details } from "./data/types";

export type CompanyParams = { params: Promise<{ ticker: string }> };
const EMPTY: Details = { profile: { sector: null, industry: null, country: null, employees: null, description: null }, snapshot: null, fund: null };

/** Shared by every company page. Cached for one visit, so the tabs and header don't fetch twice. */
export const findCompany = cache(async (ticker: string): Promise<Company | null> => {
  if (!/^[A-Za-z0-9.-]{1,12}$/.test(ticker)) return null;
  const quote = await data.quote(ticker.toUpperCase());
  if (!quote) return null;
  const details = await data.details(quote.ticker).catch(() => null);
  return { ...quote, ...(details ?? EMPTY), partial: details === null };
});

export async function loadCompany({ params }: CompanyParams) {
  const company = await findCompany((await params).ticker);
  if (!company) notFound();
  const years = company.kind === "Fund" ? [] : await data.financials(company.ticker);
  return { company, years, latest: years.at(-1) };
}

export async function companyTitle({ params }: CompanyParams, page?: string) {
  const name = (await findCompany((await params).ticker))?.name;
  return { title: name ? (page ? `${name}: ${page}` : name) : "Page not found" };
}
