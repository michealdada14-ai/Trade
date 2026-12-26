"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { day, money, typed } from "@/lib/format";

export type Series = { key: string; name: string; color: string };
type Row = { date: string } & Record<string, string | number>;
const RANGES = { "6 months": 183, "1 year": 365, "3 years": 1096, "5 years": 1827 } as const; // in days
type Range = keyof typeof RANGES;

/** One or two lines on a single scale. With `rebase`, every range starts at 100 so the lines compare fairly. */
export function HistoryChart({ rows, series, label, rebase = false, currency }: { rows: Row[]; series: Series[]; label: string; rebase?: boolean; currency?: string }) {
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
  const write = (v: number) => (currency ? money(v, currency) : v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const last = shown.at(-1);
  const covers = rows[0] && rows.at(-1) ? (Date.parse(String(rows.at(-1)?.date)) - Date.parse(rows[0].date)) / 86_400_000 : 0;
  const ranges = (Object.keys(RANGES) as Range[]).filter((r, i) => i === 0 || covers > RANGES[r] * 0.9);

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-5 text-sm">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2"><span aria-hidden="true" className="h-0.5 w-4" style={{ background: s.color }} />{s.name}{last && <span className="num">{write(Number(last[s.key]))}</span>}</li>
          ))}
        </ul>
        <div role="group" aria-label="Period" className="flex">
          {ranges.map((r) => (
            <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}
              className={`min-h-11 border-b-2 px-3 text-sm sm:min-h-9 ${r === range ? "border-brand" : "border-transparent text-soft hover:text-ink"}`}>{r}</button>
          ))}
        </div>
      </div>
      <div className="h-64" role="img" aria-label={`${label}, last ${range}. The figures are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 256 }}>
          <LineChart data={shown} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(d: string) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "2-digit" })} minTickGap={48} stroke="var(--color-line)" tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
            <YAxis domain={["auto", "auto"]} width={48} tickFormatter={(v: number) => typed(v, currency ?? null).toLocaleString("en-GB", { maximumFractionDigits: 2 })} axisLine={false} tickLine={false} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
            <Tooltip cursor={{ stroke: "var(--color-soft)" }} content={({ active, payload, label: at }) => active && payload?.length ? (
              <div className="border border-line bg-raised px-3 py-2 text-sm shadow-lg">
                <p className="text-xs text-soft">{day(String(at))}</p>
                {payload.map((p) => <p key={String(p.dataKey)} className="flex items-center gap-2"><span aria-hidden="true" className="h-0.5 w-3" style={{ background: p.color }} /><strong className="num font-medium">{write(Number(p.value))}</strong><span className="text-soft">{p.name}</span></p>)}
              </div>) : null} />
            {series.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "var(--color-panel)", strokeWidth: 2 }} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-soft hover:text-ink">Show as a table</summary>
        <div tabIndex={0} role="region" aria-label={`${label} table`} className="max-h-56 overflow-auto">
          <table className="w-full text-left"><thead><tr><th scope="col" className="py-1 font-normal text-soft">Date</th>{series.map((s) => <th key={s.key} scope="col" className="py-1 text-right font-normal text-soft">{s.name}</th>)}</tr></thead>
            <tbody>{shown.filter((_, i) => (shown.length - 1 - i) % 15 === 0).map((r) => <tr key={r.date} className="border-t border-line"><td className="py-1">{day(r.date)}</td>{series.map((s) => <td key={s.key} className="num py-1 text-right">{write(Number(r[s.key]))}</td>)}</tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}
