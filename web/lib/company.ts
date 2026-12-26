import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { data } from "./data";

export type CompanyParams = { params: Promise<{ ticker: string }> };

/** Shared by every company page. Cached for one visit, so the tabs and header don't fetch twice. */
export const findCompany = cache(async (ticker: string) => (/^[A-Za-z0-9.-]{1,12}$/.test(ticker) ? data.company(ticker) : null));

export async function loadCompany({ params }: CompanyParams) {
  const company = await findCompany((await params).ticker);
  if (!company) notFound();
  const years = await data.financials(company.ticker);
  return { company, years, latest: years.at(-1) };
}

export async function companyTitle({ params }: CompanyParams, page?: string) {
  const name = (await findCompany((await params).ticker))?.name;
  return { title: name ? (page ? `${name}: ${page}` : name) : "Page not found" };
}
