import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { NoHoldings } from "@/components/no-holdings";
import { Change, PageHead, Panel } from "@/components/ui";
import { readAlerts } from "@/lib/alerts";
import { reminders } from "@/lib/coming-up";
import { elsewhere } from "@/lib/elsewhere";
import { monthBefore, monthGrowth, monthName, monthOf } from "@/lib/engine/month";
import { MEANS, VERDICT } from "@/lib/engine/results";
import { day, money } from "@/lib/format";
import { loadMine, partings } from "@/lib/my-ideas";
import { readSaved } from "@/lib/store";

export const metadata: Metadata = { title: "Monthly check-in" };
const LOOK = { better: ["✓", "text-gain"], steady: ["•", "text-soft"], worse: ["▼", "text-loss"] } as const;

async function Money({ mine }: { mine: Awaited<ReturnType<typeof loadMine>> }) {
  const [options, plan] = await Promise.all([elsewhere(mine.mine, mine.holdings.map((h) => h.ticker), mine.weights, mine.total).catch(() => null), readSaved().then((s) => s.state.plan, () => undefined)]);
  const fund = mine.rows.find((r) => r.kind === "Fund")?.name;
  return (
    <div className="space-y-3 p-5">
      {options === null ? <p role="alert" className="text-loss">The companies didn&apos;t load. Try again in a few minutes.</p>
        : options.length ? <><p className="text-sm">A buy on these rules at today&apos;s price:</p><ul className="flex flex-wrap gap-2">{options.map((o) => <li key={o.ticker}><Link href={`/analyse/${o.ticker}`} className="chip">{o.name} <span className="num ml-1.5">{o.rating}/10</span></Link></li>)}</ul></>
        : <p className="text-sm">No single company you own or watch, or that the background search found, is a buy today.</p>}
      <p className="text-sm">{fund ? `${fund} is the steady choice` : "A broad, low-cost fund is the steady choice"} for most of your money, whatever the month looked like.</p>
      <p><Link href="/finds" className="link inline-flex min-h-11 items-center">See everything the search has found</Link></p>
      <p><Link href="/plan" className="link inline-flex min-h-11 items-center">{plan ? `Split this month's ${money(plan.monthly, "GBP", 0)}` : "Plan this month's money"}</Link></p>
    </div>
  );
}

export default async function CheckIn() {
  const mine = await loadMine();
  const now = monthOf(new Date());
  const last = monthBefore(now);
  const head = <PageHead title="Monthly check-in">Five minutes, once a month. The rest of the time you can leave your investments alone.</PageHead>;
  if (!mine.rows.length) return <>{head}<NoHoldings problem={mine.problem ?? "missing"} /></>;
  const [leaving, notes, book] = await Promise.all([partings(mine.mine), reminders(mine.companies).catch(() => []), readAlerts().catch(() => null)]);
  const since = `${last}-01`;
  const results = book?.results?.filter((r) => r.date >= since) ?? [];
  const jobs = [...leaving.map(({ part }) => ({ title: part.title, detail: part.why, href: "/suggestions#part" })), ...notes];
  return (
    <>
      {head}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="1. How it went" note="In pounds">
          <div className="divide-y divide-line">{[last, now].map((month) => { const g = monthGrowth(mine.history, month); return (
            <div key={month} className="px-5 py-4"><h3 className="text-sm text-soft">{monthName(month)}{month === now && " so far"}</h3>
              {g ? <><dl className="mt-2 grid grid-cols-2 gap-4"><div><dt className="text-sm">Your shares</dt><dd className="figure text-3xl"><Change value={g.portfolio} /></dd></div><div><dt className="text-sm">S&amp;P 500 fund</dt><dd className="figure text-3xl"><Change value={g.benchmark} /></dd></div></dl></> : <p className="mt-1 text-sm text-soft">Not enough prices yet.</p>}
            </div>); })}</div>
          <p className="border-t border-line p-5 text-sm text-soft">This assumes you held today&apos;s shares the whole time. One month says almost nothing about how good your choices are, so don&apos;t buy or sell because of it.</p>
        </Panel>
        <Panel title="2. What needs a look">
          {jobs.length === 0 ? <p className="p-5 text-soft">Nothing. Leave everything as it is.</p> : <ul className="divide-y divide-line">{jobs.map((n) => <li key={n.title} className="px-5 py-3"><p className="font-medium">{n.href ? <Link href={n.href} className="link">{n.title}</Link> : n.title}</p><p className="mt-1 text-sm text-soft">{n.detail}</p></li>)}</ul>}
        </Panel>
        <Panel title="3. Results that came in" note={`Since ${day(since)}`}>
          <div id="results" className="scroll-mt-28">
            {book === null ? <p role="alert" className="p-5 text-loss">These didn&apos;t load. Try again in a moment.</p> : results.length === 0 ? <p className="p-5 text-soft">None yet. When a company you own or watch reports, what changed will be here.</p>
              : <ul className="divide-y divide-line">{results.map((r) => { const [mark, color] = LOOK[r.verdict]; return (
                <li key={r.ticker + r.date} className="px-5 py-4"><p className="font-medium"><Link href={`/analyse/${r.ticker}`} className="link">{r.name}</Link></p><p className={`text-sm ${color}`}><span aria-hidden="true">{mark} </span>{VERDICT[r.verdict].charAt(0).toUpperCase() + VERDICT[r.verdict].slice(1)}<span className="text-soft"> · {day(r.date)}</span></p>
                  <ul className="mt-2 space-y-1 text-sm">{r.lines.map((l) => <li key={l}>{l}</li>)}</ul><p className="mt-2 text-sm"><span className="font-medium">What it means: </span>{MEANS[r.verdict]}</p><Link href={`/analyse/${r.ticker}/results`} className="link inline-flex min-h-11 items-center text-sm">Read the summary and what to do</Link></li>); })}</ul>}
          </div>
        </Panel>
        <Panel title="4. Where this month's money could go"><Suspense fallback={<Loading text="Checking what's worth buying today" className="p-5" />}><Money mine={mine} /></Suspense></Panel>
      </div>
    </>
  );
}
