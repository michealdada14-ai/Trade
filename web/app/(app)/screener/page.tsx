import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { z } from "zod";
import { Words } from "@/components/words";
import { BrokerLink } from "@/components/broker-link";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import type { Screen } from "@/lib/data/types";
import { understand } from "@/lib/engine/ask";
import { money, share, show } from "@/lib/format";

export const metadata: Metadata = { title: "Screener" };

const SECTORS = ["Technology", "Healthcare", "Financial Services", "Consumer Defensive", "Consumer Cyclical", "Industrials", "Energy", "Utilities", "Real Estate", "Basic Materials", "Communication Services"];
const number = z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().min(-100).max(100_000).optional()).catch(undefined);
const Query = z.object({
  q: z.string().trim().max(200).catch(""), market: z.enum(["both", "UK", "US"]).catch("both"), sector: z.enum(SECTORS).optional().catch(undefined),
  size: number, pe: number, yield: number, growth: number, roe: number, margin: number, debt: number,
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
  const result = asked && !lost ? await data.screen(screen).catch(() => null) : undefined;
  return (
    <>
      <PageHead title="Screener">Search every company on the main UK and US markets.</PageHead>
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
      {result && (result.found.length === 0 ? <p className="mt-6 text-soft">Nothing matches every rule. Try loosening one.</p> : (
        <Panel title={`${result.total.toLocaleString("en-GB")} matches`} note={result.total > result.found.length ? `Largest ${result.found.length} shown` : undefined} className="mt-4">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Matches, scrolls sideways">
            <table className="w-full text-sm">
              <thead className="text-soft"><tr><th scope="col" className="px-5 py-2 text-left font-normal">Company</th>{["Price", "Value", "P/E", "Forward P/E", "Dividend", "1 year"].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 text-right font-normal">{h}</th>)}</tr></thead>
              <tbody>{result.found.map((f) => (
                <tr key={f.ticker} className="border-t border-line"><th scope="row" className="min-w-44 px-5 py-2 text-left font-normal"><Link href={`/analyse/${f.ticker}/scores`} className="link">{f.name}</Link><span className="block text-xs text-soft"><BrokerLink ticker={f.ticker} /> · {f.exchange}</span></th>
                  <td className="num px-3 text-right">{money(f.price, f.quotedIn)}</td><td className="num px-3 text-right">{show(f.size, { kind: "money", currency: f.currency })}</td>
                  {[f.pe, f.forwardPE].map((v, i) => <td key={i} className="num px-3 text-right">{v !== null && v > 0 ? `${v.toFixed(1)}x` : "–"}</td>)}
                  <td className="num px-3 text-right">{f.dividendYield ? share(f.dividendYield) : "–"}</td><td className="px-3 text-right">{f.yearChange === null ? "–" : <Change value={f.yearChange} />}</td></tr>))}</tbody>
            </table>
          </div>
          <Words list={["value", "pe", "forwardPE", "dividendYield", "yearChange"]} />
          <p className="border-t border-line p-5 text-sm text-soft">Yahoo Finance figures. Sizes are in each share&apos;s own currency, and a very low P/E can come from a one-off profit. Open a company to see its scores before going further.</p>
        </Panel>))}
    </>
  );
}
