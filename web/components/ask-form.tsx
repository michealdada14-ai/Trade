"use client";

import { startTransition, useActionState, useState } from "react";
import { askAnalyst } from "@/lib/analyst-actions";

const QUESTIONS = ["Is this a good long-term investment?", "Is today's price justified?", "Why has its profitability changed?", "What could cause this company to fail?", "How does it compare with its rivals?", "What happens if its growth slows?"];

/** Submitted by hand, so what you typed stays put if something goes wrong. */
export function AskForm({ ticker = "", costs }: { ticker?: string; costs: { mode: string; name: string; about: string }[] }) {
  const [state, run, busy] = useActionState(askAnalyst, {});
  const [question, setQuestion] = useState(QUESTIONS[0] ?? "");
  return (
    <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); startTransition(() => run(form)); }} className="space-y-4 p-4">
      <div className="max-w-xs"><label htmlFor="ask-ticker" className="mb-1 block text-sm text-soft">Ticker</label><input id="ask-ticker" name="ticker" defaultValue={ticker} required maxLength={12} placeholder="NVDA" autoComplete="off" autoCapitalize="characters" className="field" /></div>
      <div>
        <label htmlFor="ask-question" className="mb-1 block text-sm text-soft">Question</label>
        <textarea id="ask-question" name="question" value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={400} rows={2} className="field h-auto py-2" />
        <div className="mt-2 flex flex-wrap gap-2">{QUESTIONS.map((q) => <button key={q} type="button" onClick={() => setQuestion(q)} aria-pressed={q === question} className={`min-h-11 border px-3 text-left text-sm ${q === question ? "border-brand bg-raised" : "border-line text-soft hover:text-ink"}`}>{q}</button>)}</div>
      </div>
      <fieldset><legend className="mb-1 text-sm text-soft">Depth</legend>
        <div className="grid gap-2 sm:grid-cols-2">{costs.map((c, i) => <label key={c.mode} className="flex min-h-11 cursor-pointer items-start gap-3 border border-line p-3 has-checked:border-brand has-checked:bg-raised"><input type="radio" name="mode" value={c.mode} defaultChecked={i === 0} className="mt-1 accent-brand" /><span>{c.name}<span className="block text-sm text-soft">{c.about}</span></span></label>)}</div>
      </fieldset>
      <button className="button" disabled={busy}>{busy ? "Working" : "Ask"}</button>
      <p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{busy ? "This can take a minute or two. If you leave, the answer is still saved here." : state.error}</p>
    </form>
  );
}

export function AskAgain({ ticker, mode, question }: { ticker: string; mode: string; question: string }) {
  const [state, run, busy] = useActionState(askAnalyst, {});
  return (
    <form action={run}><input type="hidden" name="ticker" value={ticker} /><input type="hidden" name="mode" value={mode} /><input type="hidden" name="question" value={question} /><input type="hidden" name="again" value="yes" />
      <button disabled={busy} className="min-h-11 text-sm underline underline-offset-4 disabled:opacity-60">{busy ? "Working" : "Ask again with today's figures (costs again)"}</button>
      <p role="status" className="text-sm text-loss empty:hidden">{state.error}</p></form>
  );
}
