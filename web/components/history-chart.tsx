"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { day, money, typed } from "@/lib/format";
import { Glide } from "./glide";

/** `ridge` fills the ground under a line, so the first series stands in front like the nearest hill. */
export type Series = { key: string; name: string; color: string; ridge: string };
type Row = { date: string } & Record<string, string | number>;
const RANGES = { "6 months": 183, "1 year": 365, "3 years": 1096, "5 years": 1827 } as const; // in days
type Range = keyof typeof RANGES;

/** One or two lines on a single scale. With `rebase`, every range shows what £100 would have become, so the lines compare fairly. */
export function HistoryChart({ rows, series, label, rebase = false, tall = false, currency }: { rows: Row[]; series: Series[]; label: string; rebase?: boolean; tall?: boolean; currency?: string }) {
  const [range, setRange] = useState<Range>("1 year");
  const shown = useMemo(() => {
    const last = rows.at(-1);
    const from = last ? new Date(Date.parse(last.date) - RANGES[range] * 86_400_000).toISOString().slice(0, 10) : "";
    const part = rows.filter((r) => r.date >= from);
    const first = part[0];
    if (!first) return [];
    const every = Math.ceil(part.length / 180);
    return part.filter((_, i) => (part.length - 1 - i) % every === 0).map((row) => {
      const out: Row = { date: row.date };
      for (const s of series) out[s.key] = rebase ? (Number(row[s.key]) / Number(first[s.key])) * 100 : Number(row[s.key]);
      return out;
    });
  }, [rows, range, series, rebase]);
  const unit = rebase ? "GBP" : (currency ?? null);
  const write = (v: number) => money(v, unit);
  const last = shown.at(-1);
  const [first, second] = series;
  const gap = rebase && last && first && second ? Number(last[first.key]) - Number(last[second.key]) : null;
  const covers = rows[0] && rows.at(-1) ? (Date.parse(String(rows.at(-1)?.date)) - Date.parse(rows[0].date)) / 86_400_000 : 0;
  const ranges = (Object.keys(RANGES) as Range[]).filter((r, i) => i === 0 || covers > RANGES[r] * 0.9);

  return (
    <div>
      {gap !== null && last && first && second && <p className="px-5 pt-3">If you&apos;d put £100 into each {range === "1 year" ? "a year" : range} ago, {first.name.toLowerCase()} would be worth <strong className="num font-medium">{write(Number(last[first.key]))}</strong> now and the {second.name} <strong className="num font-medium">{write(Number(last[second.key]))}</strong>. {Math.abs(gap) < 0.5 ? "That's about the same." : gap > 0 ? "Your shares did better." : "The fund did better."}</p>}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3 px-5 pt-3">
        <ul className="flex flex-wrap gap-x-5 text-sm">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: s.color }} />{s.name}{last && <span className="num">{write(Number(last[s.key]))}</span>}</li>
          ))}
        </ul>
        <div role="group" aria-label="Period" className="-mx-2"><Glide pill="rounded-xl bg-raised" className="flex">
          {ranges.map((r) => (
            <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}
              className={`press relative min-h-11 cursor-pointer rounded-xl px-3 text-sm sm:min-h-9 ${r === range ? "text-ink" : "text-soft hover:text-ink"}`}>{r}</button>
          ))}
        </Glide></div>
      </div>
      <div key={range} className={`draw ${tall ? "h-72 sm:h-80" : "h-64"}`} role="img" aria-label={`${label}, last ${range}. The figures are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 256 }}>
          <ComposedChart data={shown} margin={{ top: 12, right: 30, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(d: string) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "2-digit" })} minTickGap={48} axisLine={false} tickLine={false} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
            <YAxis domain={["auto", "auto"]} width={56} tickFormatter={(v: number) => (rebase ? "£" : "") + typed(v, currency ?? null).toLocaleString("en-GB", { maximumFractionDigits: 2 })} axisLine={false} tickLine={false} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
            <Tooltip cursor={{ stroke: "var(--color-soft)" }} content={({ active, payload, label: at }) => active && payload?.length ? (
              <div className="rounded-2xl bg-raised px-5 py-3 text-sm shadow-xl shadow-black/50">
                <p className="text-xs text-soft">{day(String(at))}</p>
                {payload.filter((p) => p.type !== "none").toReversed().map((p) => <p key={String(p.dataKey)} className="flex items-center gap-2"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: p.color }} /><strong className="num font-medium">{write(Number(p.value))}</strong><span className="text-soft">{p.name}</span></p>)}
              </div>) : null} />
            {series.toReversed().map((s) => <Area key={`${s.key}-ridge`} dataKey={s.key} fill={s.ridge} fillOpacity={1} stroke="none" activeDot={false} tooltipType="none" isAnimationActive={false} />)}
            {series.toReversed().map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" dot={false} activeDot={{ r: 4, stroke: "var(--color-panel)", strokeWidth: 2 }} isAnimationActive={false} />)}
            {last && series.map((s) => <ReferenceDot key={`${s.key}-now`} x={last.date} y={Number(last[s.key])} r={5} fill={s.color} stroke="var(--color-panel)" strokeWidth={2} />)}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details className="px-5 pb-3 pt-1 text-sm">
        <summary className="inline-flex gap-1.5 min-h-11 cursor-pointer items-center text-soft hover:text-ink">Show as a table<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary>
        <div tabIndex={0} role="region" aria-label={`${label} table`} className="max-h-56 overflow-auto">
          <table className="w-full text-left"><thead><tr><th scope="col" className="py-1 font-normal text-soft">Date</th>{series.map((s) => <th key={s.key} scope="col" className="py-1 text-right font-normal text-soft">{s.name}</th>)}</tr></thead>
            <tbody>{shown.filter((_, i) => (shown.length - 1 - i) % 15 === 0).map((r) => <tr key={r.date} className="border-t border-line"><td className="py-1">{day(r.date)}</td>{series.map((s) => <td key={s.key} className="num py-1 text-right">{write(Number(r[s.key]))}</td>)}</tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}
