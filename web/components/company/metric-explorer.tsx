"use client";

import { useState } from "react";
import type { Metric } from "@/lib/engine/metrics";
import { YearChart } from "../year-chart";

export function MetricExplorer({ metrics }: { metrics: Metric[] }) {
  const [key, setKey] = useState(metrics[0]?.key);
  const chosen = metrics.find((m) => m.key === key);
  if (!chosen) return null;
  return (
    <>
      <div className="px-4 pt-4">
        <label htmlFor="measure" className="mb-1 block text-sm text-soft">Measure</label>
        <select id="measure" value={key} onChange={(e) => setKey(e.target.value)} className="field max-w-xs">
          {metrics.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
        </select>
        <p className="mt-2 text-sm text-soft">{chosen.explain} Worked out as: {chosen.formula}.</p>
      </div>
      <YearChart rows={chosen.history.map((h) => ({ label: h.label, values: [h.value] }))} names={[chosen.name]} unit={chosen.unit} label={`${chosen.name} by year`} />
    </>
  );
}
