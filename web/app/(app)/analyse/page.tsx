import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CompanySearch } from "@/components/company-search";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { money } from "@/lib/format";

export const metadata: Metadata = { title: "Analyse a company" };
const Query = z.string().trim().min(1).max(40);

export default async function Analyse({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q;
  const all = await data.companies();
  const parsed = Query.safeParse(raw);
  const text = parsed.success ? parsed.data.toLowerCase() : "";
  const found = text ? all.filter((c) => c.ticker.toLowerCase().includes(text) || c.name.toLowerCase().includes(text)) : all;
  const exact = found.find((c) => c.ticker.toLowerCase() === text) ?? (text && found.length === 1 ? found[0] : undefined);
  if (exact) redirect(`/analyse/${exact.ticker}`);
  const error = raw === undefined ? undefined : !parsed.success ? "Enter a name or ticker of up to 40 characters." : found.length ? undefined : `No company matches “${parsed.data}”. Try one from the list.`;
  const list = found.length ? found : all;
  return (
    <>
      <PageHead title="Analyse a company">Is it a good business, at a good price, that can last?</PageHead>
      <CompanySearch value={parsed.success ? parsed.data : ""} error={error} />
      <Panel title={text && found.length ? "Matches" : "Companies"} className="mt-8">
        <ul className="divide-y divide-line">{list.map((c) => (
          <li key={c.ticker}><Link href={`/analyse/${c.ticker}`} className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-4 px-4 py-3 hover:bg-raised md:grid-cols-[14rem_1fr_auto]">
            <span>{c.name}<span className="block text-xs text-soft">{c.ticker} · {c.market}</span></span>
            <span className="hidden text-sm text-soft md:block">{c.summary}</span>
            <span className="text-right"><span className="num block">{money(c.price.value, c.price.currency)}</span><span className="text-sm"><Change value={c.dayChange.value} /></span></span>
          </Link></li>))}</ul>
      </Panel>
    </>
  );
}
