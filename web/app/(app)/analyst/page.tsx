import type { Metadata } from "next";
import Link from "next/link";
import { AskAgain, AskForm } from "@/components/ask-form";
import { TopUp } from "@/components/top-up";
import { PageHead, Panel } from "@/components/ui";
import { analystOn, monthlyLimit, readBook } from "@/lib/analyst";
import { type AnalystReport, EMPTY, MODES, PER_DAY, type Reply, SOURCES, spentIn } from "@/lib/engine/book";
import { day } from "@/lib/format";
import { Ticker } from "@/lib/portfolio";

export const metadata: Metadata = { title: "AI analyst" };
export const maxDuration = 300; // seconds, because a deep answer can take a few minutes

const WHERE: Record<(typeof SOURCES)[number], string> = { Business: "", Scores: "/scores", Measures: "/health", Accounts: "/statements", Valuation: "/valuation", Forecast: "/forecast", Risks: "/risks", Events: "/events", Rivals: "/rivals", News: "/news" };
const dollars = (v: number) => (v > 0 && v < 0.01 ? "under 1 cent" : `$${v.toFixed(2)}`);

function Points({ title, items, ticker }: { title: string; items: Reply["strengths"]; ticker: string }) {
  if (!items.length) return null;
  return <section className="border-t border-line p-5"><h3 className="mb-2 font-medium">{title}</h3><ul className="space-y-3">{items.map((p) => <li key={p.text}>{p.text} <Link href={`/analyse/${ticker}${WHERE[p.source]}`} className="whitespace-nowrap text-sm text-soft link hover:text-ink">See {p.source.toLowerCase()}</Link></li>)}</ul></section>;
}

function Answer({ report: r, on }: { report: AnalystReport; on: boolean }) {
  return (
    <Panel title={r.question} note={`${r.name} · ${day(r.at.slice(0, 10))}`} className="max-w-3xl">
      <p className="p-5 text-lg">{r.reply.answer}</p>
      <Points title="In its favour" items={r.reply.strengths} ticker={r.ticker} />
      <Points title="Concerns" items={r.reply.concerns} ticker={r.ticker} />
      <Points title="Things to watch" items={r.reply.watch} ticker={r.ticker} />
      {r.reply.missing.trim() && <section className="border-t border-line p-5"><h3 className="mb-2 font-medium">What the figures can&apos;t show</h3><p>{r.reply.missing}</p></section>}
      {r.unmatched.length > 0 && <p role="note" className="border-t border-line p-5 text-sm text-loss">Check these before relying on them, because they aren&apos;t in the figures Claude was given: {r.unmatched.join(", ")}.</p>}
      <div className="border-t border-line p-5 text-sm text-soft"><p>Written by Claude ({MODES[r.mode].name.toLowerCase()}) from this site&apos;s figures on {day(r.at.slice(0, 10))}. It cost {dollars(r.cost)} and is free to reopen. AI can be wrong, and this is research, not advice.</p>{on && <AskAgain ticker={r.ticker} mode={r.mode} question={r.question} />}</div>
    </Panel>
  );
}

export default async function Analyst({ searchParams }: { searchParams: Promise<{ t?: string | string[]; report?: string | string[] }> }) {
  const query = await searchParams;
  const book = await readBook().catch(() => null);
  const { runs, reports } = book ?? EMPTY;
  const on = analystOn() && book !== null;
  const open = reports.find((r) => r.id === query.report);
  const now = new Date().toISOString();
  const spent = spentIn({ version: 1, runs, reports }, now.slice(0, 7));
  const today = runs.filter((r) => r.at.startsWith(now.slice(0, 10))).length;
  return (
    <>
      <PageHead title="AI analyst">Ask Claude about a company, using only the figures on this site. Ask here with your API credit, or in your own Claude app with your Claude plan.</PageHead>
      {book === null && <p role="alert" className="mb-4 notice text-loss">Your saved reports and spending didn&apos;t load, so asking here is paused. Try again in a moment.</p>}
      <div className="grid gap-4">
        {open && <Answer key={open.id} report={open} on={on} />}
        {query.report && !open && book && <p className="notice">That report isn&apos;t saved any more.</p>}
        <Panel title={open ? "Ask something else" : "Ask a question"} note={on ? `${dollars(spent)} of $${monthlyLimit().toFixed(2)} used this month · ${today} of ${PER_DAY} questions today` : undefined} className="max-w-3xl">
          <AskForm key={open?.id ?? "new"} ticker={open?.ticker ?? (Ticker.safeParse(query.t).data ?? "")} costs={on ? [{ mode: "quick", name: "Quick", about: "Usually well under 1 cent" }, { mode: "deep", name: "Deep", about: "Better reasoning, usually 5 to 15 cents" }] : []} />
          {on && <TopUp className="border-t border-line p-5" />}
        </Panel>
        {!analystOn() && <Panel title="Answers on this site are off" className="max-w-3xl"><div className="space-y-3 p-5"><p>It needs a Claude key, which is charged separately from this site. Everything else here works without it.</p><ol className="list-decimal space-y-1 pl-5"><li>Create a key in the Claude Console and add a small amount of credit, with auto-reload off.</li><li>In Vercel, add it as a sensitive variable called <code className="num text-sm">ANTHROPIC_API_KEY</code>.</li><li>Redeploy. The limit is ${monthlyLimit().toFixed(2)} a month unless you set <code className="num text-sm">AI_MONTHLY_LIMIT</code>.</li></ol></div></Panel>}
        <Panel title="Saved reports" note="Free to reopen" className="max-w-3xl">
          {reports.length ? <ul className="divide-y divide-line">{reports.map((r) => <li key={r.id}><Link href={`/analyst?report=${r.id}`} aria-current={r.id === open?.id ? "true" : undefined} className="block px-5 py-3 hover:bg-raised"><span className="block">{r.question}</span><span className="text-xs text-soft">{r.name} · {day(r.at.slice(0, 10))} · {MODES[r.mode].name}</span></Link></li>)}</ul> : <p className="p-5 text-soft">Nothing yet. The latest 60 answers are kept here.</p>}
        </Panel>
      </div>
    </>
  );
}
