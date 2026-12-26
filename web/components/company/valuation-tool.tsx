"use client";

import { useState } from "react";
import { type Assumptions, type Case, fairValue, impliedGrowth, judge, project, SAFETY, type Setup } from "@/lib/engine/valuation";
import { big, money, percent, symbolFor } from "@/lib/format";
import { Panel } from "../ui";

const CASES: [Case, string][] = [["bear", "Bear"], ["base", "Base"], ["bull", "Bull"]];
const SLIDERS: { key: keyof Assumptions; name: string; low: number; high: number; step: number; explain: string }[] = [
  { key: "growth", name: "Sales growth a year", low: -0.2, high: 0.5, step: 0.005, explain: "For the first five years. After that it eases towards the long-term rate." },
  { key: "margin", name: "Operating margin by year five", low: -0.2, high: 0.7, step: 0.005, explain: "Profit from each sale before interest and tax. This drives earnings growth." },
  { key: "discount", name: "Discount rate", low: 0.06, high: 0.2, step: 0.005, explain: "The yearly return you want. Use a higher one for riskier companies." },
  { key: "terminal", name: "Long-term growth", low: 0, high: 0.04, step: 0.005, explain: "Growth for ever after the forecast ends. Above 3% is hard to justify." },
  { key: "dilution", name: "New shares a year", low: 0, high: 0.2, step: 0.005, explain: "Each new share shrinks your slice. Applied for five years." },
];
const whole = (v: number) => `${(v * 100).toFixed(1)}%`;

export function ValuationTool({ setup, accounts }: { setup: Setup; accounts: string }) {
  const { inputs, cases, profitable } = setup;
  const [from, setFrom] = useState<Case>("base");
  const [a, setA] = useState<Assumptions>(cases.base);
  const changed = JSON.stringify(a) !== JSON.stringify(cases[from]);
  const fair = fairValue(inputs, a);
  const verdict = judge(inputs.price, fair);
  const implied = impliedGrowth(inputs, a);
  const price = (v: number) => money(v, inputs.currency);
  const flows = project(inputs, a);
  const startProfit = inputs.revenue * inputs.margin * (1 - inputs.tax);
  const five = flows[4];
  const earnings = five && startProfit > 0 && five.profit > 0 ? (five.profit / startProfit) ** (1 / 5) - 1 : null;
  const shown = flows.filter((f) => [1, 3, 5, 10, 15].includes(f.year));
  const growths = [-0.05, -0.025, 0, 0.025, 0.05].map((d) => a.growth + d);
  const discounts = [-0.02, -0.01, 0, 0.01, 0.02].map((d) => a.discount + d).filter((d) => d > a.terminal + 0.01);
  const color = verdict?.view === "Looks undervalued" ? "text-gain" : verdict?.view === "Looks overvalued" ? "text-loss" : "";

  return (
    <>
      {!profitable && <p className="border border-line bg-raised p-4">This company is losing money, so there&apos;s no reliable fair value and no suggested price. The sliders start from a made-up 5% margin, to show what would have to go right.</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <Panel title={profitable ? "Estimated fair value" : "Value if it became profitable"} note="An estimate, not a prediction">
          <div className="p-4" aria-live="polite">
            <p className="num text-4xl">{verdict ? price(fair) : "Nothing"}</p>
            <p className="mt-1">{verdict ? <>against a price of <span className="num">{price(inputs.price)}</span></> : "On these assumptions, its debts are worth more than its future cash."}</p>
            {verdict && <>
              {profitable && <p className={`mt-3 font-semibold ${color}`}>{verdict.view}</p>}
              <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                {profitable && <div className="flex justify-between gap-4"><dt className="text-soft">Margin of safety</dt><dd className="num">{verdict.safety >= 0 ? whole(verdict.safety) : `None, price is ${whole(-verdict.safety)} higher`}</dd></div>}
                {profitable && <div className="flex justify-between gap-4"><dt className="text-soft">Suggested entry, {SAFETY * 100}% below fair value</dt><dd className="num whitespace-nowrap">{price(verdict.buyBelow)} or less</dd></div>}
                {earnings !== null && <div className="flex justify-between gap-4"><dt className="text-soft">Profit growth this implies, 5 years</dt><dd className="num">{percent(earnings)} a year</dd></div>}
              </dl>
            </>}
            <p className="mt-3 text-sm text-soft">{implied !== null ? `Today's price already assumes sales growth of about ${whole(implied)} a year for five years, with your other settings.` : "No realistic growth rate explains today's price with your other settings."}</p>
            {profitable && verdict && verdict.safety < -1 && <p className="mt-3 border-l-2 border-brand pl-3 text-sm">The market expects far more than these starting points do. They&apos;re cautious about fast growth and use past margins, so check whether the company is changing before calling it overpriced.</p>}
            {profitable && verdict?.tooGood && <p className="mt-3 border-l-2 border-brand pl-3 text-sm">This is far above today&apos;s price. The market usually has a reason, so check whether growth and margins can really last before trusting it.</p>}
          </div>
          <table className="w-full border-t border-line text-left text-sm">
            <caption className="px-4 pt-3 text-left text-soft">Starting cases</caption>
            <thead className="text-xs text-soft"><tr><th scope="col" className="px-4 py-2 font-normal">Case</th><th scope="col" className="px-2 py-2 text-right font-normal">Growth</th><th scope="col" className="px-2 py-2 text-right font-normal">Margin</th><th scope="col" className="px-4 py-2 text-right font-normal">Fair value</th></tr></thead>
            <tbody>{CASES.map(([key, name]) => { const v = fairValue(inputs, cases[key]); return <tr key={key} className="border-t border-line"><th scope="row" className="px-4 py-2 font-normal">{name}</th><td className="num px-2 text-right">{whole(cases[key].growth)}</td><td className="num px-2 text-right">{whole(cases[key].margin)}</td><td className="num px-4 text-right">{v > 0 ? price(v) : "Nothing"}</td></tr>; })}</tbody>
          </table>
        </Panel>
        <Panel title="Your assumptions">
          <div className="p-4">
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Start from a case">
              {CASES.map(([key, name]) => <button key={key} type="button" aria-pressed={from === key && !changed} onClick={() => { setFrom(key); setA(cases[key]); }} className={`min-h-11 border px-4 text-sm ${from === key ? "border-brand bg-raised" : "border-line text-soft hover:text-ink"}`}>{name}{from === key && changed ? ", changed" : ""}</button>)}
            </div>
            {SLIDERS.map((s) => (
              <div key={s.key} className="border-t border-line py-3">
                <label htmlFor={s.key} className="flex justify-between gap-4"><span>{s.name}</span><span className="num">{whole(a[s.key])}</span></label>
                <input id={s.key} type="range" min={s.low} max={s.high} step={s.step} value={a[s.key]} aria-valuetext={whole(a[s.key])} aria-describedby={`${s.key}-help`} onChange={(e) => setA({ ...a, [s.key]: Number(e.target.value) })} className="h-8 w-full accent-brand" />
                <p id={`${s.key}-help`} className="text-sm text-soft">{s.explain}</p>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3" role="group" aria-label="Forecast length">
              <span className="mr-2">Forecast length</span>
              {[5, 10, 15].map((n) => <button key={n} type="button" aria-pressed={a.years === n} onClick={() => setA({ ...a, years: n })} className={`min-h-11 border px-3 text-sm ${a.years === n ? "border-brand bg-raised" : "border-line text-soft hover:text-ink"}`}>{n} years</button>)}
            </div>
          </div>
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="How the answer changes" note="Fair value per share">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Fair value by growth and discount rate">
            <table className="w-full text-sm">
              <thead className="text-soft"><tr><th scope="col" className="px-4 py-2 text-left font-normal">Growth ↓ Discount →</th>{discounts.map((d) => <th key={d} scope="col" className="num px-3 py-2 text-right font-normal">{whole(d)}</th>)}</tr></thead>
              <tbody>{growths.map((g, row) => <tr key={row} className="border-t border-line"><th scope="row" className="num px-4 py-2 text-left font-normal text-soft">{whole(g)}</th>{discounts.map((d) => { const v = fairValue(inputs, { ...a, growth: g, discount: d }); const mine = g === a.growth && d === a.discount; return <td key={d} className={`num px-3 py-2 text-right ${mine ? "bg-raised outline outline-brand -outline-offset-1" : ""} ${v > inputs.price ? "text-gain" : ""}`}>{v > 0 ? price(v) : "Nothing"}</td>; })}</tr>)}</tbody>
            </table>
          </div>
          <p className="border-t border-line p-4 text-sm text-soft">Green means above today&apos;s price. Small changes move the answer a lot, which is why it needs a margin of safety.</p>
        </Panel>
        <Panel title="The forecast behind it" note="Estimates, not reported results">
          <table className="w-full text-sm">
            <thead className="text-soft"><tr><th scope="col" className="px-4 py-2 text-left font-normal">Year</th><th scope="col" className="px-3 py-2 text-right font-normal">Sales</th><th scope="col" className="px-3 py-2 text-right font-normal">Profit</th><th scope="col" className="px-4 py-2 text-right font-normal">Cash</th></tr></thead>
            <tbody>
              <tr className="border-t border-line"><th scope="row" className="px-4 py-2 text-left font-normal">Last 12 months</th><td className="num px-3 text-right">{big(inputs.revenue, symbolFor(accounts))}</td><td className="num px-3 text-right">{big(startProfit, symbolFor(accounts))}</td><td className="px-4 text-right text-soft">–</td></tr>
              {shown.map((f) => <tr key={f.year} className="border-t border-line"><th scope="row" className="px-4 py-2 text-left font-normal">Year {f.year}</th><td className="num px-3 text-right">{big(f.revenue, symbolFor(accounts))}</td><td className="num px-3 text-right">{big(f.profit, symbolFor(accounts))}</td><td className="num px-4 text-right">{big(f.cash, symbolFor(accounts))}</td></tr>)}
            </tbody>
          </table>
          <p className="border-t border-line p-4 text-sm text-soft">Profit is operating profit after {whole(inputs.tax)} tax. Cash is {whole(inputs.conversion)} of that, based on past years and after counting share-based pay as a cost. Fair value adds up the future cash, discounted, plus {big(inputs.cash, symbolFor(accounts))} of cash, less {big(inputs.debt, symbolFor(accounts))} of debt.</p>
        </Panel>
      </div>
    </>
  );
}
