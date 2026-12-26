"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { averageAfter, type Position } from "@/lib/engine/ideas";
import { money } from "@/lib/format";
import { MAX_COMPANY } from "@/lib/portfolio";

type Props = { ticker: string; position: Position; price: number; entry: number | null; currency: string | null; weight: number; total: number };

/** Shows what putting more in would do to your average and to the size of the position. */
export function AddMore({ ticker, position, price, entry, currency, weight, total }: Props) {
  const [typed, type] = useState("100");
  const amount = Number(typed.replace(/[£,\s]/g, ""));
  const valid = Number.isFinite(amount) && amount > 0 && amount <= 10_000_000;
  const { paid } = position;
  if (paid === null) return null;
  const points: [string, number][] = [["At today's price", price], ...(entry !== null && entry < price ? [["At the suggested price", entry] as [string, number]] : [])];
  const after = (weight * total + amount) / (total + amount);
  const id = `add-${ticker}`;
  return (
    <details className="rounded-2xl bg-raised sm:col-span-2">
      <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 px-4 text-sm">What if I add more?<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary>
      <div className="px-4 pb-4">
        <label htmlFor={id} className="mb-1 block text-sm text-soft">Amount in £</label>
        <input id={id} value={typed} onChange={(e) => type(e.target.value)} inputMode="decimal" autoComplete="off" maxLength={12} aria-invalid={valid ? undefined : true} aria-describedby={`${id}-result`} className="field max-w-40" />
        <div id={`${id}-result`} aria-live="polite" className="mt-3 text-sm">
          {!valid ? <p className="text-loss">Enter an amount above zero.</p> : <>
            <dl className="space-y-2">{points.map(([name, at]) => { const average = averageAfter(position, amount, at) ?? paid; const change = average / paid - 1; return (
              <div key={name} className="flex flex-wrap justify-between gap-x-4"><dt className="text-soft">{name}, <span className="num">{money(at, currency)}</span></dt>
                <dd>Average {Math.abs(change) < 0.0005 ? "stays about" : change < 0 ? "falls to" : "rises to"} <span className="num">{money(average, currency)}</span></dd></div>); })}</dl>
            <p className={`mt-3 ${after > MAX_COMPANY ? "text-warn" : "text-soft"}`}>It would be {(after * 100).toFixed(1)}% of your portfolio{after > MAX_COMPANY ? `, above your ${MAX_COMPANY * 100}% limit` : ""}, counting your funds and using new money.</p>
          </>}
        </div>
      </div>
    </details>
  );
}
