"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { outlook, type Outlook, outlooks } from "@/lib/engine/forecast";
import type { Case, Setup } from "@/lib/engine/valuation";
import { money, percent, symbolFor, unitName } from "@/lib/format";
import { Panel } from "../ui";

const CASES: [Case, string, string][] = [["bear", "Bear", "5 4"], ["base", "Base", ""], ["bull", "Bull", "2 3"]];
const SLIDERS: { key: "growth" | "margin" | "multiple" | "dilution"; name: string; low: number; high: number; step: number; explain: string }[] = [
  { key: "growth", name: "Sales growth a year", low: -0.2, high: 0.5, step: 0.005, explain: "For five years, then easing towards 2.5%." },
  { key: "margin", name: "Operating margin by year five", low: -0.2, high: 0.7, step: 0.005, explain: "Profit from each sale before interest and tax." },
  { key: "multiple", name: "Price for each 1 of profit", low: 5, high: 40, step: 0.5, explain: "What buyers will pay at the end. It starts halfway between today's level and 18." },
  { key: "dilution", name: "New shares a year", low: 0, high: 0.2, step: 0.005, explain: "Each new share shrinks your slice. Applied for five years." },
];
const whole = (v: number) => `${(v * 100).toFixed(1)}%`;

export function ForecastTool({ setup }: { setup: Setup }) {
  const start = outlooks(setup);
  const [cases, setCases] = useState(start);
  const [which, setWhich] = useState<Case>("base");
  const now = cases[which];
  const { inputs, profitable } = setup;
  const price = (v: number) => money(v, inputs.currency);
  const lines = { bear: outlook(inputs, cases.bear), base: outlook(inputs, cases.base), bull: outlook(inputs, cases.bull) };
  const rows = lines.base.map((p, i) => ({ year: p.year, bear: lines.bear[i]?.price, base: p.price, bull: lines.bull[i]?.price }));
  const change = (key: keyof Outlook, value: number) => setCases({ ...cases, [which]: { ...now, [key]: value } });
  return (
    <>
      {!profitable && <p className="border border-line bg-raised p-4">This company is losing money. These cases start by assuming it reaches a margin of about 5%, which may never happen, so treat them as &ldquo;what if&rdquo;, not a forecast.</p>}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="What a share could be worth" note={`${unitName(inputs.currency)} · estimates, not predictions`}>
          <ul className="flex flex-wrap gap-x-5 px-4 pt-4 text-sm">{CASES.map(([key, name, dash]) => <li key={key} className="flex items-center gap-2"><svg aria-hidden="true" width="22" height="4"><line x1="0" x2="22" y1="2" y2="2" strokeWidth="2" strokeDasharray={dash} stroke={key === "base" ? "var(--color-series-1)" : "var(--color-soft)"} /></svg>{name}</li>)}</ul>
          <div className="h-64 px-4 pt-2" role="img" aria-label="Possible share price over ten years in three cases. The figures are in the table below.">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 250 }}>
              <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <CartesianGrid stroke="var(--color-line)" vertical={false} />
                <XAxis dataKey="year" tickFormatter={(y: number) => (y ? `Yr ${y}` : "Now")} stroke="var(--color-line)" tickLine={false} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
                <YAxis width={56} axisLine={false} tickLine={false} tickFormatter={(v: number) => inputs.currency === "GBX" ? `${Math.round(v * 100).toLocaleString("en-GB")}p` : `${symbolFor(inputs.currency)}${v.toLocaleString("en-GB", { maximumFractionDigits: 1 })}`} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
                <ReferenceLine y={inputs.price} stroke="var(--color-line)" />
                <Tooltip cursor={{ stroke: "var(--color-soft)" }} content={({ active, payload, label }) => active && payload?.length ? <div className="border border-line bg-raised px-3 py-2 text-sm shadow-lg"><p className="text-xs text-soft">{label ? `Year ${label}` : "Now"}</p>{payload.toReversed().map((p) => <p key={String(p.dataKey)}><strong className="num font-medium">{price(Number(p.value))}</strong> <span className="text-soft">{p.name}</span></p>)}</div> : null} />
                {CASES.map(([key, name, dash]) => <Line key={key} dataKey={key} name={name} dot={false} strokeWidth={2} strokeDasharray={dash} stroke={key === "base" ? "var(--color-series-1)" : "var(--color-soft)"} isAnimationActive={false} />)}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Forecast table">
            <table className="w-full text-left text-sm" aria-live="polite">
              <thead className="text-xs text-soft"><tr><th scope="col" className="px-4 py-2 font-normal">Case</th><th scope="col" className="px-2 py-2 text-right font-normal">In 5 years</th><th scope="col" className="px-2 py-2 text-right font-normal">A year</th><th scope="col" className="px-2 py-2 text-right font-normal">In 10 years</th><th scope="col" className="px-4 py-2 text-right font-normal">A year</th></tr></thead>
              <tbody>{CASES.map(([key, name]) => <tr key={key} className="border-t border-line"><th scope="row" className="px-4 py-2 font-normal">{name}</th>{[5, 10].map((y) => { const p = lines[key][y]; return p ? [<td key={`p${y}`} className="num px-2 text-right">{price(p.price)}</td>, <td key={`y${y}`} className="num px-2 pr-4 text-right">{p.price > 0 ? percent(p.yearly) : "All lost"}</td>] : null; })}</tr>)}</tbody>
            </table>
          </div>
          <p className="border-t border-line p-4 text-sm text-soft">Today&apos;s price is {price(inputs.price)}. For scale, £1,000 at 8% a year becomes about £1,470 in 5 years and £2,160 in 10. Dividends aren&apos;t shown separately: cash the company makes is counted as part of its worth.</p>
        </Panel>
        <Panel title="Your assumptions" note="Changes one case at a time">
          <div className="p-4">
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Case to change">{CASES.map(([key, name]) => <button key={key} type="button" aria-pressed={which === key} onClick={() => setWhich(key)} className={`min-h-11 border px-4 text-sm ${which === key ? "border-brand bg-raised" : "border-line text-soft hover:text-ink"}`}>{name}</button>)}</div>
            {SLIDERS.map((s) => { const shown = s.key === "multiple" ? now.multiple.toFixed(1) : whole(now[s.key]); return (
              <div key={s.key} className="border-t border-line py-3">
                <label htmlFor={`f-${s.key}`} className="flex justify-between gap-4"><span>{s.name}</span><span className="num">{shown}</span></label>
                <input id={`f-${s.key}`} type="range" min={s.low} max={s.high} step={s.step} value={now[s.key]} aria-valuetext={shown} aria-describedby={`f-${s.key}-help`} onChange={(e) => change(s.key, Number(e.target.value))} className="h-8 w-full accent-brand" />
                <p id={`f-${s.key}-help`} className="text-sm text-soft">{s.explain}</p>
              </div>); })}
            <button type="button" onClick={() => setCases(start)} className="min-h-11 text-sm underline underline-offset-4">Reset every case</button>
          </div>
        </Panel>
      </div>
    </>
  );
}
