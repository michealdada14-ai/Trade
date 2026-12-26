import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CompanySearch } from "@/components/company-search";
import { PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import type { Match } from "@/lib/data/types";
import { loadPortfolio } from "@/lib/holdings";

export const metadata: Metadata = { title: "Analyse a company" };
const Query = z.string().trim().min(1).max(40);

/** Goes straight to an exact ticker, unless London has one with the same letters, such as BP. */
function exact(found: Match[], text: string): string | null {
  const wanted = text.toUpperCase();
  const hit = found.find((m) => m.ticker === wanted);
  return hit && !found.some((m) => m.ticker === `${wanted}.L`) ? hit.ticker : null;
}

export default async function Analyse({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q;
  const parsed = Query.safeParse(raw);
  let found: Match[] = [];
  let error: string | undefined;
  if (parsed.success) {
    const result = await data.search(parsed.data).catch(() => null);
    found = result ?? [];
    const ticker = exact(found, parsed.data);
    if (ticker) redirect(`/analyse/${ticker}`);
    if (!result) error = "The search didn't respond. Try again in a moment.";
    else if (!found.length) error = `Nothing matches “${parsed.data}”. Check the spelling, or try the company's name.`;
  } else if (raw !== undefined) error = "Enter a name or ticker of up to 40 characters.";
  const owned: Match[] = found.length ? [] : (await loadPortfolio()).holdings.map((h) => ({ ticker: h.ticker, name: h.name, exchange: "", kind: h.kind }));
  const list = found.length ? found : owned;
  return (
    <>
      <PageHead title="Analyse a company">Is it a good business, at a good price, that can last? Search shares and funds in the UK, US and elsewhere.</PageHead>
      <CompanySearch value={parsed.success ? parsed.data : ""} error={error} />
      {list.length > 0 && <Panel title={found.length ? "Matches" : "What you own"} note={found.length ? "UK shares end in .L" : undefined} className="mt-8 max-w-3xl">
        <ul className="divide-y divide-line">{list.map((m) => (
          <li key={m.ticker}><Link href={`/analyse/${m.ticker}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-2 hover:bg-raised">
            <span>{m.name}<span className="block text-xs text-soft">{[m.ticker, m.exchange].filter(Boolean).join(" · ")}</span></span><span className="text-sm text-soft">{m.kind}</span>
          </Link></li>))}</ul>
      </Panel>}
    </>
  );
}
