"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { askAnalyst, prepareQuestion } from "@/lib/analyst-actions";

const QUESTIONS = ["Is this a good long-term investment?", "Is today's price justified?", "Why has its profitability changed?", "What could cause this company to fail?", "Which political, legal or leadership issues matter most, and what do they mean for me?", "How does it compare with its rivals?", "What happens if its growth slows?"];

/** Two ways to ask: on this site, paid from API credit, or in your own Claude app, which uses your Claude plan. `costs` is empty when the paid way is off.
 * Submitted by hand, so what you typed stays put if something goes wrong. */
export function AskForm({ ticker = "", costs }: { ticker?: string; costs: { mode: string; name: string; about: string }[] }) {
  const [state, run, busy] = useActionState(askAnalyst, {});
  const [ready, prepare, preparing] = useActionState(prepareQuestion, {});
  const [question, setQuestion] = useState(QUESTIONS[0] ?? "");
  const paid = costs.length > 0;
  return (
    <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); const free = (e.nativeEvent as SubmitEvent).submitter?.dataset.free !== undefined; startTransition(() => (free ? prepare : run)(form)); }} className="space-y-4 p-5">
      <div className="max-w-xs"><label htmlFor="ask-ticker" className="mb-1 block text-sm text-soft">Ticker</label><input id="ask-ticker" name="ticker" defaultValue={ticker} required maxLength={12} placeholder="NVDA" autoComplete="off" autoCapitalize="characters" className="field" /></div>
      <div>
        <label htmlFor="ask-question" className="mb-1 block text-sm text-soft">Question</label>
        <textarea id="ask-question" name="question" value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={400} rows={2} className="field h-auto py-3" />
        <div className="mt-2 flex flex-wrap gap-2">{QUESTIONS.map((q) => <button key={q} type="button" onClick={() => setQuestion(q)} aria-pressed={q === question} className="chip">{q}</button>)}</div>
      </div>
      {paid && <fieldset><legend className="mb-1 text-sm text-soft">Depth</legend>
        <div className="grid gap-2 sm:grid-cols-2">{costs.map((c, i) => <label key={c.mode} className="flex min-h-11 press cursor-pointer items-start gap-3 rounded-2xl border border-line p-4 has-checked:border-ink has-checked:bg-raised"><input type="radio" name="mode" value={c.mode} defaultChecked={i === 0} className="mt-1 accent-brand" /><span>{c.name}<span className="block text-sm text-soft">{c.about}</span></span></label>)}</div>
      </fieldset>}
      <div className="flex flex-wrap gap-2">
        {paid && <button className="button" disabled={busy || preparing}>{busy ? "Working" : "Ask"}</button>}
        <button data-free className="button-quiet" disabled={busy || preparing}>{preparing ? "Getting the figures" : "Ask in my Claude app"}</button>
      </div>
      <p className="text-sm text-soft">{paid && "Ask uses your API credit and saves the answer here. "}Ask in my Claude app copies the question and figures for you to paste into Claude, so it uses your Claude plan instead.</p>
      <p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{busy ? "This can take a minute or two. If you leave, the answer is still saved here." : state.error}</p>
      <Paste key={ready.text} text={ready.text} error={ready.error} />
    </form>
  );
}

/** Copying happens on its own tap, because phones only allow it then. */
function Paste({ text, error }: { text?: string; error?: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.scrollIntoView({ block: "center" }), []);
  if (!text) return <p role="status" className="text-sm text-loss empty:hidden">{error}</p>;
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied("yes"), () => setCopied("no"));
  return (
    <div ref={box} role="status" className="space-y-3 rounded-2xl border border-line p-4">
      <p>Ready. Copy it, open Claude, then paste it into a new chat.</p>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={copy} className="button">{copied === "yes" ? "Copied" : "Copy"}</button><a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer" className="button-quiet">Open Claude<span className="sr-only"> (opens in a new tab)</span></a></div>
      {copied === "no" && <><p className="text-sm text-loss">Copying was blocked. Select this text and copy it yourself.</p><textarea readOnly aria-label="Question and figures" value={text} rows={6} className="field h-auto py-3 text-sm" /></>}
      <p className="text-sm text-soft">It has the company&apos;s public figures only, never what you own. The answer stays in Claude and isn&apos;t saved here.</p>
    </div>
  );
}

export function AskAgain({ ticker, mode, question }: { ticker: string; mode: string; question: string }) {
  const [state, run, busy] = useActionState(askAnalyst, {});
  return (
    <form action={run}><input type="hidden" name="ticker" value={ticker} /><input type="hidden" name="mode" value={mode} /><input type="hidden" name="question" value={question} /><input type="hidden" name="again" value="yes" />
      <button disabled={busy} className="min-h-11 text-sm link disabled:opacity-60">{busy ? "Working" : "Ask again with today's figures (costs again)"}</button>
      <p role="status" className="text-sm text-loss empty:hidden">{state.error}</p></form>
  );
}
