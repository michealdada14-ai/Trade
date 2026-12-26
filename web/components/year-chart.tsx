"use client";

import { ChevronDown } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { show, type Unit } from "@/lib/format";

export type YearRow = { label: string; values: (number | null)[] };
const COLORS = ["var(--color-series-1)", "var(--color-series-2)"];

/** One or two measures by year, on one scale. The table underneath holds every figure. */
export function YearChart({ rows, names, unit, label }: { rows: YearRow[]; names: string[]; unit: Unit; label: string }) {
  const points = rows.map((r) => ({ label: r.label, ...Object.fromEntries(r.values.map((v, i) => [`v${i}`, v])) }));
  return (
    <div className="p-5">
      {names.length > 1 && <ul className="mb-3 flex flex-wrap gap-x-5 text-sm">{names.map((n, i) => <li key={n} className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: COLORS[i] }} />{n}</li>)}</ul>}
      <div className="draw h-60" key={label} role="img" aria-label={`${label}. The figures are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 240 }}>
          <BarChart data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} accessibilityLayer={false}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis dataKey="label" tickFormatter={(l: string) => l.replace("FY20", "FY")} axisLine={false} tickLine={false} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
            <YAxis width={62} axisLine={false} tickLine={false} tickFormatter={(v: number) => show(v, unit).replace(/\.0(?=\D)/, "")} tick={{ fill: "var(--color-soft)", fontSize: 12 }} />
            <ReferenceLine y={0} stroke="var(--color-soft)" />
            <Tooltip cursor={{ fill: "var(--color-raised)" }} content={({ active, payload, label: at }) => active && payload?.length ? (
              <div className="rounded-2xl bg-raised px-5 py-3 text-sm shadow-xl shadow-black/50">
                <p className="text-xs text-soft">{at}</p>
                {payload.map((p) => <p key={String(p.dataKey)} className="flex items-center gap-2"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: p.color }} /><strong className="num font-medium">{show(Number(p.value), unit)}</strong><span className="text-soft">{p.name}</span></p>)}
              </div>) : null} />
            {names.map((n, i) => <Bar key={n} dataKey={`v${i}`} name={n} fill={COLORS[i]} maxBarSize={28} radius={[6, 6, 0, 0]} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="inline-flex gap-1.5 min-h-11 cursor-pointer items-center text-soft hover:text-ink">Show as a table<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${label} table`}>
          <table className="w-full text-left"><thead><tr><th scope="col" className="py-1 font-normal text-soft">Year</th>{names.map((n) => <th key={n} scope="col" className="py-1 pl-3 text-right font-normal text-soft">{n}</th>)}</tr></thead>
            <tbody>{rows.toReversed().map((r) => <tr key={r.label} className="border-t border-line"><th scope="row" className="py-1 font-normal">{r.label}</th>{r.values.map((v, i) => <td key={names[i]} className="num py-1 pl-3 text-right">{v === null ? "No data" : show(v, unit)}</td>)}</tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}
