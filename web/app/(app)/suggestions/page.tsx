import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { RiskList } from "@/components/company/risk-list";
import { IDEAS } from "@/lib/engine/plain";
import { BrokerLink } from "@/components/broker-link";
import { Dial } from "@/components/company/score";
import { AddMore } from "@/components/add-more";
import { NoHoldings } from "@/components/no-holdings";
import { PortfolioSource } from "@/components/portfolio-source";
import { WatchButton } from "@/components/save-forms";
import { Loading } from "@/components/loading";
import { Change, PageHead, Panel } from "@/components/ui";
import { byUrgency, type Idea, suggest } from "@/lib/engine/ideas";
import { money, share } from "@/lib/format";
import { type Held, loadMine, remember } from "@/lib/my-ideas";
import { newIdeas } from "@/lib/new-ideas";
import { MAX_COMPANY } from "@/lib/portfolio";
import { factsOf, type Report } from "@/lib/report";
import { canSave } from "@/lib/store";

export const metadata: Metadata = { title: "Suggestions" };

function Row({ report, idea, held, watch = false }: { report: Report; idea: Idea; held?: Held; watch?: boolean }) {
  const { company, quality, attractiveness, verdict } = report;
  const currency = company.quotedIn;
  const serious = report.risks.filter((r) => r.level === "serious");
  const adding = idea.label === "Hold" || idea.label === "Consider more";
  const entry = verdict && (!held || adding) ? verdict.buyBelow : null; // no price to add at while the advice is not to add
  return (
    <li className="grid gap-x-8 gap-y-4 px-5 py-5 sm:grid-cols-[1fr_auto]">
      <div>
        <p className="mb-2 inline-flex rounded-lg bg-raised px-2.5 py-1 text-xs">{idea.label}</p>
        <p className="font-display text-xl font-medium"><Link href={`/analyse/${company.ticker}`} className="link">{company.name}</Link></p>
        <p className="mt-1 text-sm text-soft"><BrokerLink ticker={company.ticker} className="font-medium text-ink" />{company.exchange && ` · ${company.exchange}`}</p>
        {held && held.position.paid !== null && <p className="mt-2 text-sm">You paid <span className="num">{money(held.position.paid, currency)}</span> on average{held.position.gain !== null && <>. In pounds, you&apos;re <Change value={held.position.gain} /></>}</p>}
        <p className="mt-2 max-w-2xl text-sm text-soft">{idea.why}</p>
        <p className="mt-2 max-w-2xl text-sm"><span className="font-medium">What it means: </span>{IDEAS[idea.label]}</p>
        {idea.room !== null && idea.room >= 1 && <p className="text-sm">Up to about <span className="num">{money(idea.room, "GBP")}</span> more would keep it within your {MAX_COMPANY * 100}% limit.</p>}
        {held && canSave() && <p className="mt-1 text-sm"><Link href={`/reasons#${company.ticker}`} className="link inline-flex min-h-11 items-center">Your reasons for owning it</Link></p>}
        {watch && canSave() && <WatchButton ticker={company.ticker} />}
      </div>
      {serious.length > 0 && <details className="rounded-2xl bg-raised sm:order-last sm:col-span-2"><summary className="flex min-h-11 cursor-pointer items-center gap-1.5 px-5 text-sm">{serious.length === 1 ? "What the serious warning means" : `What the ${serious.length} serious warnings mean`}<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><RiskList risks={serious} empty="" /></details>}
      <dl className="flex items-start gap-5 text-xs text-soft">
        {([["Business", quality], ["Price", attractiveness]] as const).map(([name, score]) => <div key={name} className="flex flex-col-reverse items-center gap-1"><dt>{name}</dt><dd className="text-ink"><Dial score={score} size="size-14" text="text-lg" /></dd></div>)}
        <div className="min-w-24 sm:text-right"><dt>Price now</dt><dd className="num text-sm text-ink">{money(company.price.value, currency)}</dd><dt className="mt-1.5">{held ? "Add at or below" : "Suggested entry"}</dt><dd className="num text-sm text-ink">{entry !== null ? money(entry, currency) : "None"}</dd></div>
      </dl>
      {held && adding && <AddMore ticker={company.ticker} position={held.position} price={company.price.value} entry={verdict?.buyBelow ?? null} currency={currency} weight={held.weight} total={held.total} />}
    </li>
  );
}

async function Fresh({ owned, weights, total, small }: { owned: string[]; weights: Record<string, number>; total: number; small: boolean }) {
  const result = await newIdeas(owned, small).catch(() => null);
  if (!result) return <p role="alert" className="p-5 text-loss">The search for new companies didn&apos;t respond. Try again in a few minutes.</p>;
  const rows = result.reports.map((report) => ({ report, idea: suggest(factsOf(report), weights[report.company.ticker] ?? 0, total) })).sort((a, b) => byUrgency(a.idea, b.idea)).slice(0, 8);
  after(() => remember(rows));
  if (!rows.length) return <p className="p-5 text-soft">None of the {result.tried} companies checked scored well enough.</p>;
  return <ul className="divide-y divide-line">{rows.map((r) => <Row key={r.report.company.ticker} {...r} watch />)}</ul>;
}

export default async function Suggestions({ searchParams }: { searchParams: Promise<{ size?: string | string[] }> }) {
  const small = (await searchParams).size === "small";
  const { holdings, problem, from, updated, rows, total, missing, weights, sectors, mine, skipped, funds } = await loadMine();
  if (!rows.length) return <><PageHead title="Suggestions">These are based on what you own, so add your holdings first.</PageHead><NoHoldings problem={problem ?? "missing"} /></>;
  if (missing) return <><PageHead title="Suggestions" /><p role="alert" className="notice text-loss">{missing === 1 ? "One price" : `${missing} prices`} didn&apos;t load, so suggestions based on your portfolio would be wrong. Try again in a few minutes.</p></>;
  after(() => remember(mine));
  const top = sectors[0];
  return (
    <>
      <PageHead title="Suggestions">What fixed rules make of your portfolio at today&apos;s prices. They&apos;re starting points for your own research, not advice.</PageHead>
      <div className="-mt-4 mb-6"><PortfolioSource from={from} updated={updated} /></div>
      <div className="grid gap-4">
        <Panel title="Your balance"><p className="max-w-3xl p-5">{share(funds)} of your portfolio is in funds and {share(1 - funds)} is in individual companies.{top && ` Your largest sector is ${top.name.toLowerCase()}, at ${share(top.share)} counting your funds.`}{from.cash !== null && ` You have ${money(from.cash, "GBP")} in cash.`} <Link href="/plan" className="link">Plan your next investment</Link></p></Panel>
        <Panel title="Companies you own">
          {mine.length ? <ul className="divide-y divide-line">{mine.map((r) => <Row key={r.report.company.ticker} {...r} />)}</ul> : <p className="p-5 text-soft">You don&apos;t own any individual companies that can be scored.</p>}
          {skipped.length > 0 && <p className="border-t border-line p-5 text-sm text-soft">Not included, because their accounts didn&apos;t load: {skipped.map((h) => h.name).join(", ")}.</p>}
        </Panel>
        <Panel title="Companies you don't own" note="UK and US">
          <nav aria-label="Company size" className="flex flex-wrap gap-2 px-5 pt-5">{([["Larger companies", false, "/suggestions"], ["Smaller companies", true, "/suggestions?size=small"]] as const).map(([name, is, href]) => <Link key={name} href={href} scroll={false} aria-current={is === small ? "true" : undefined} className="chip">{name}</Link>)}</nav>
          <Suspense key={String(small)} fallback={<Loading text="Scoring companies. This can take several seconds." className="p-5" />}><Fresh owned={holdings.map((h) => h.ticker)} weights={weights} total={total} small={small} /></Suspense>
          <p className="border-t border-line p-5 text-sm text-soft">These are the largest matches in each market for profitable, growing companies with moderate debt and a P/E below 25. {small && "Smaller companies are riskier and can be hard to sell. "}Use the <Link href="/screener" className="text-ink link">screener</Link> to search every company with your own rules.</p>
        </Panel>
      </div>
    </>
  );
}
