"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { typed, unitName } from "@/lib/format";
import { removeItem, saveHolding, type SaveState, saveWatch } from "@/lib/save-actions";

function Result({ state }: { state: SaveState }) {
  return <p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{state.error ?? state.done}</p>;
}

type Input = { name: string; label: string; value?: string | number; placeholder?: string; decimal?: boolean; required?: boolean };

/** Submitted by hand, because a form action would wipe what you typed when there's a mistake. `fixed` edits one existing item. Without it, the form adds a new one and clears itself after saving. */
function Editor({ action, fixed, inputs, button }: { action: typeof saveHolding; fixed?: string; inputs: Input[]; button: string }) {
  const [state, run, busy] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.done && !fixed) form.current?.reset(); }, [state, fixed]);
  const id = fixed ?? "new";
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
      {fixed && <input type="hidden" name="ticker" value={fixed} />}
      {inputs.filter((i) => !(fixed && i.name === "ticker")).map((i) => (
        <div key={i.name}><label htmlFor={`${id}-${i.name}`} className="mb-1 block text-sm text-soft">{i.label}</label>
          <input id={`${id}-${i.name}`} name={i.name} defaultValue={i.value} placeholder={i.placeholder} required={i.required} inputMode={i.decimal ? "decimal" : undefined} autoComplete="off" autoCapitalize={i.name === "ticker" ? "characters" : undefined} maxLength={i.name === "note" ? 300 : 40} className="field" /></div>))}
      <button className="button" disabled={busy}>{busy ? "Saving" : button}</button>
      <div className="sm:col-span-2 lg:col-span-4"><Result state={state} /></div>
    </form>
  );
}

export function HoldingForm({ ticker, quantity, cost }: { ticker?: string; quantity?: number; cost?: number }) {
  return <Editor action={saveHolding} fixed={ticker} button={ticker ? "Save" : "Add holding"} inputs={[
    { name: "ticker", label: "Ticker", placeholder: "TSCO.L", required: true }, { name: "quantity", label: "Shares you own in total", value: quantity, decimal: true, required: true },
    { name: "cost", label: "Total paid in £, optional", value: cost, decimal: true }]} />;
}

export function WatchForm({ ticker, target, note, currency }: { ticker?: string; target?: number; note?: string; currency?: string }) {
  return <Editor action={saveWatch} fixed={ticker} button={ticker ? "Save" : "Add to watchlist"} inputs={[
    { name: "ticker", label: "Ticker", placeholder: "TSCO.L", required: true }, { name: "target", label: currency ? `Price you'd pay in ${unitName(currency)}, optional` : "Price you'd pay, optional. Use pence if it's priced in pence", value: target === undefined ? undefined : typed(target, currency ?? null), decimal: true },
    { name: "note", label: "Why, optional", value: note }]} />;
}

/** Asks once more before removing, without a browser pop-up. */
export function Remove({ ticker, list, name }: { ticker: string; list: "sell" | "unwatch"; name: string }) {
  const [asked, ask] = useState(false);
  const [state, run, busy] = useActionState(removeItem, {});
  return (
    <form action={run} className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2">
      <input type="hidden" name="ticker" value={ticker} /><input type="hidden" name="list" value={list} />
      {asked ? <><span className="text-sm">Remove {name}?</span><button className="min-h-11 px-2 text-sm text-loss underline underline-offset-4" disabled={busy}>Yes, remove</button><button type="button" onClick={() => ask(false)} className="min-h-11 px-2 text-sm underline underline-offset-4">Keep</button></>
        : <button type="button" onClick={() => ask(true)} className="min-h-11 text-sm text-soft underline underline-offset-4 hover:text-ink">Remove {name}</button>}
      <Result state={state} />
    </form>
  );
}

export function WatchButton({ ticker }: { ticker: string }) {
  const [state, run, busy] = useActionState(saveWatch, {});
  return <form action={run}><input type="hidden" name="ticker" value={ticker} /><input type="hidden" name="target" value="" /><button disabled={busy} className="min-h-11 text-sm underline underline-offset-4 disabled:opacity-60">{busy ? "Saving" : "Add to watchlist"}</button><Result state={state} /></form>;
}
