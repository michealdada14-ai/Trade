import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { Loading } from "@/components/loading";
import { Words } from "@/components/words";
import { BrokerLink } from "@/components/broker-link";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import type { Found, Screen } from "@/lib/data/types";
import { understand } from "@/lib/engine/ask";
import { junk, UNSCORED, withoutJunk } from "@/lib/engine/junk";
import { money, share, show } from "@/lib/format";
import { ideaFor } from "@/lib/my-ideas";
import { inTurns } from "@/lib/new-ideas";
import { factsOf, loadReport } from "@/lib/report";

export const metadata: Metadata = { title: "Screener" };

const SECTORS = ["Technology", "Healthcare", "Financial Services", "Consumer Defensive", "Consumer Cyclical", "Industrials", "Energy", "Utilities", "Real Estate", "Basic Materials", "Communication Services"];
const number = z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().min(-100).max(100_000).optional()).catch(undefined);
const Query = z.object({
  q: z.string().trim().max(200).catch(""), market: z.enum(["both", "UK", "US"]).catch("both"), sector: z.enum(SECTORS).optional().catch(undefined),
  size: number, pe: number, yield: number, growth: number, roe: number, margin: number, debt: number, from: z.coerce.number().int().min(0).max(100).catch(0),
});
const FIELDS = [
  ["size", "Worth at least, in bn"], ["pe", "P/E below"], ["yield", "Dividend yield above, %"], ["growth", "Sales growth above, %"],
  ["roe", "Return on equity above, %"], ["margin", "Profit margin above, %"], ["debt", "Debt below, % of equity"],
] as const;
const EXAMPLES = ["Quality UK companies with low debt", "US tech growing over 20% with P/E under 25", "UK dividends above 5%", "Cheap profitable small companies"];

export default async function Screener({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const q = Query.parse(raw);
  const asked = Object.keys(raw).length > 0;
  const read = q.q ? understand(q.q) : null;
  const screen: Screen = read ? read.screen : {
    market: q.market, sector: q.sector, minSize: q.size === undefined ? undefined : q.size * 1e9, maxPE: q.pe, minYield: q.yield, minGrowth: q.growth, minReturn: q.roe, minMargin: q.margin, maxDebt: q.debt,
  };
  const lost = read !== null && read.rules.length === 0;
  const result = asked && !lost ? await data.screen(withoutJunk(screen)).catch(() => null) : undefined;
  return (
    <>
      <PageHead title="Screener">Search the main UK and US markets. Junk is left out of every search, so you only see companies that pass the site's rules.</PageHead>
      <Form action="/screener" className="max-w-3xl">
        <label htmlFor="q" className="mb-1 block text-sm text-soft">Describe what you want</label>
        <div className="flex gap-2"><input id="q" name="q" defaultValue={q.q} required maxLength={200} autoComplete="off" placeholder="UK dividends above 5%" className="field" /><button className="button shrink-0">Find</button></div>
      </Form>
      <ul className="mt-3 flex flex-wrap gap-2">{EXAMPLES.map((e) => <li key={e}><Link href={`/screener?q=${encodeURIComponent(e)}`} className="chip">{e}</Link></li>)}</ul>
      <details className="mt-2 max-w-3xl card" open={asked && !q.q}>
        <summary className="flex gap-1.5 min-h-11 cursor-pointer items-center px-5">Choose exact rules instead<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary>
        <Form action="/screener" className="grid gap-3 border-t border-line p-5 sm:grid-cols-3">
          <div><label htmlFor="market" className="mb-1 block text-sm text-soft">Market</label><select id="market" name="market" defaultValue={screen.market} className="field"><option value="both">UK and US</option><option>UK</option><option>US</option></select></div>
          <div><label htmlFor="sector" className="mb-1 block text-sm text-soft">Sector</label><select id="sector" name="sector" defaultValue={screen.sector ?? ""} className="field"><option value="">Any</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</select></div>
          {FIELDS.map(([key, label]) => <div key={key}><label htmlFor={key} className="mb-1 block text-sm text-soft">{label}</label><input id={key} name={key} type="number" step="any" defaultValue={q[key]} className="field" /></div>)}
          <button className="button self-end">Find</button>
        </Form>
      </details>
      {lost && <p role="alert" className="mt-6 text-loss">I couldn&apos;t turn that into rules. Try mentioning a market, sector, growth, debt, dividends or P/E, like the examples above.</p>}
      {read && !lost && <p className="mt-6">Looking for: {read.rules.join(", ")}.</p>}
      {result === null && <p role="alert" className="mt-6 text-loss">The search didn&apos;t respond. Try again in a moment.</p>}
      {result && (result.found.length === 0 ? <p className="mt-6 text-soft">Nothing matches every rule. Try loosening one.</p>
        : <Suspense key={JSON.stringify(raw)} fallback={<div className="card mt-4"><Loading text="Scoring each match and leaving out the junk. This can take up to 20 seconds." className="min-h-40 p-7" /></div>}><Passed found={result.found} total={result.total} from={q.from} raw={raw} /></Suspense>)}
    </>
  );
}

const EACH = 16; // scoring needs a company's full accounts, so matches are checked a few at a time
const ENOUGH = 8; // stops early once this many pass
const MOST = 48;

async function Passed({ found, total, from, raw }: { found: Found[]; total: number; from: number; raw: Record<string, string | string[] | undefined> }) {
  const check = async (f: Found) => {
    const report = await loadReport(f.ticker).catch(() => null);
    const why = report ? junk(factsOf(report)) : "its accounts didn't load";
    return { f, why, judged: report && why === null ? await ideaFor(report) : null };
  };
  const scored: Awaited<ReturnType<typeof check>>[] = [];
  let next = from;
  while (next < Math.min(found.length, from + MOST) && scored.filter((s) => s.judged).length < ENOUGH) {
    scored.push(...(await inTurns(found.slice(next, next + EACH), 8, check)));
    next += EACH;
  }
  const passed = scored.flatMap(({ f, judged }) => (judged ? [{ f, ...judged }] : [])).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  const left = scored.filter((s) => !s.judged && s.why !== UNSCORED);
  const unscored = scored.filter((s) => s.why === UNSCORED);
  const query = new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" && k !== "from" ? [[k, v]] : [])));
  query.set("from", String(next));
  const range = scored.length ? `Checked ${from + 1} to ${from + scored.length} of ${total.toLocaleString("en-GB")}, largest first` : undefined;
  return (
    <Panel title={passed.length === 1 ? "1 passes the rules" : `${passed.length} pass the rules`} note={range} className="mt-4">
      {passed.length === 0 ? <p className="p-5 text-soft">None of these passed. Check the next ones, or loosen a rule.</p> : <>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Matches, scrolls sideways">
          <table className="w-full text-sm">
            <thead className="text-soft"><tr><th scope="col" className="px-5 py-2 text-left font-normal">Company</th>{["Rating", "Price", "Buy at or below", "Value", "P/E", "Dividend", "1 year"].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 text-right font-normal">{h}</th>)}</tr></thead>
            <tbody>{passed.map(({ f, call, rating }) => (
              <tr key={f.ticker} className="border-t border-line"><th scope="row" className="min-w-44 px-5 py-2 text-left font-normal"><Link href={`/analyse/${f.ticker}`} className="link">{f.name}</Link><span className="block text-xs text-soft"><BrokerLink ticker={f.ticker} /> · {f.exchange}</span></th>
                <td className="whitespace-nowrap px-3 text-right"><span className="num">{rating === null ? "–" : `${rating}/10`}</span><span className="block text-xs text-soft">{call.answer}</span></td>
                <td className="num px-3 text-right">{money(f.price, f.quotedIn)}</td><td className="num px-3 text-right">{call.price === null ? "–" : money(call.price, f.quotedIn)}</td><td className="num px-3 text-right">{show(f.size, { kind: "money", currency: f.currency })}</td>
                <td className="num px-3 text-right">{f.pe !== null && f.pe > 0 ? `${f.pe.toFixed(1)}x` : "–"}</td>
                <td className="num px-3 text-right">{f.dividendYield ? share(f.dividendYield) : "–"}</td><td className="px-3 text-right">{f.yearChange === null ? "–" : <Change value={f.yearChange} />}</td></tr>))}</tbody>
          </table>
        </div>
        <Words list={["value", "pe", "dividendYield", "yearChange"]} /></>}
      {next < found.length && <div className="border-t border-line p-5"><Link href={`/screener?${query}`} className="button-quiet">Check more</Link></div>}
      {unscored.length > 0 && <details className="border-t border-line"><summary className="flex min-h-11 cursor-pointer items-center gap-1.5 px-5 text-sm text-soft hover:text-ink">{unscored.length} can&apos;t be scored<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><p className="px-5 pb-3 text-sm text-soft">These aren&apos;t necessarily junk. Banks, insurers, trusts and property companies keep different accounts, so the rules can&apos;t judge them either way.</p><ul className="space-y-2 px-5 pb-5 text-sm">{unscored.map(({ f }) => <li key={f.ticker}><Link href={`/analyse/${f.ticker}`} className="link">{f.name}</Link></li>)}</ul></details>}
      {left.length > 0 && <details className="border-t border-line"><summary className="flex min-h-11 cursor-pointer items-center gap-1.5 px-5 text-sm text-soft hover:text-ink">{left.length} left out, and why<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><ul className="space-y-2 px-5 pb-5 text-sm">{left.map(({ f, why }) => <li key={f.ticker}><Link href={`/analyse/${f.ticker}`} className="link">{f.name}</Link><span className="text-soft">: {why}</span></li>)}</ul></details>}
      <p className="border-t border-line p-5 text-sm text-soft">Every search leaves out companies that are losing money, worth under 100 million, weak on business quality, or carrying a serious warning. Passing isn&apos;t the same as a buy, so look at the rating too. Yahoo Finance figures, with sizes in each share&apos;s own currency.</p>
    </Panel>
  );
}
