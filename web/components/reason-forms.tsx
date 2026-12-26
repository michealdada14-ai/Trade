"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { reviewReason, saveReason } from "@/lib/save-actions";

const Answer = ({ id, name, label, example, value }: { id: string; name: string; label: string; example: string; value?: string }) => (
  <div><label htmlFor={`${id}-${name}`} className="mb-1 block text-sm">{label}</label><textarea id={`${id}-${name}`} name={name} defaultValue={value} required maxLength={600} rows={3} aria-describedby={`${id}-${name}-help`} className="field h-auto py-3" /><p id={`${id}-${name}-help`} className="mt-1 text-xs text-soft">{example}</p></div>);

/** Without a ticker, it asks for one. Submitted by hand, so a mistake never wipes what you typed. */
export function ReasonForm({ ticker, why, wrong }: { ticker?: string; why?: string; wrong?: string }) {
  const [state, run, busy] = useActionState(saveReason, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.done && !ticker) form.current?.reset(); }, [state, ticker]);
  const id = ticker ?? "new";
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }} className="space-y-4 p-5">
      {ticker ? <input type="hidden" name="ticker" value={ticker} /> : <div className="max-w-xs"><label htmlFor="new-ticker" className="mb-1 block text-sm">Ticker</label><input id="new-ticker" name="ticker" required maxLength={12} placeholder="TSCO.L" autoComplete="off" autoCapitalize="characters" className="field" /></div>}
      <Answer id={id} name="why" label={ticker ? "Why do you own it?" : "Why do you want to own it?"} example="For example: sales grow over 10% a year, it has little debt, and customers find it hard to leave." value={why} />
      <Answer id={id} name="wrong" label="What would prove you wrong?" example="Imagine it's three years from now and this was a mistake. What happened? Pick something about the business, not the share price." value={wrong} />
      <button className="button" disabled={busy}>{busy ? "Saving" : "Save"}</button>
      <p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{state.error ?? state.done}</p>
    </form>
  );
}

export function StillTrue({ ticker }: { ticker: string }) {
  const [state, run, busy] = useActionState(reviewReason, {});
  return <form action={run} className="flex flex-wrap items-center gap-3"><input type="hidden" name="ticker" value={ticker} /><input type="hidden" name="what" value="confirm" /><button className="button-quiet" disabled={busy}>{busy ? "Saving" : "Still true"}</button><p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{state.error ?? state.done}</p></form>;
}

export function Forget({ ticker, name }: { ticker: string; name: string }) {
  const [asked, ask] = useState(false);
  const [state, run, busy] = useActionState(reviewReason, {});
  return (
    <form action={run} className="flex flex-wrap items-center gap-3 px-5 pb-4">
      <input type="hidden" name="ticker" value={ticker} /><input type="hidden" name="what" value="forget" />
      {asked ? <><span className="text-sm">Delete your reasons for {name}, including earlier ones?</span><button className="link min-h-11 px-2 text-sm text-loss" disabled={busy}>Yes, delete</button><button type="button" onClick={() => ask(false)} className="link min-h-11 px-2 text-sm">Keep</button></>
        : <button type="button" onClick={() => ask(true)} className="link min-h-11 text-sm text-soft hover:text-ink">Delete</button>}
      <p role="status" className="text-sm text-loss empty:hidden">{state.error}</p>
    </form>
  );
}
