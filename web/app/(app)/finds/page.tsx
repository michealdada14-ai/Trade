import type { Metadata } from "next";
import Link from "next/link";
import { BrokerLink } from "@/components/broker-link";
import { WatchButton } from "@/components/save-forms";
import { PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { FUNDS, type FundKind, kindOf } from "@/lib/engine/search";
import { money } from "@/lib/format";
import { loadPortfolio } from "@/lib/holdings";
import { inTurns } from "@/lib/new-ideas";
import { readSearch } from "@/lib/search";
import { canSave, readSaved } from "@/lib/store";

export const metadata: Metadata = { title: "Finds" };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const SHOWN = 15;

export default async function Finds() {
  const [search, portfolio, watched] = await Promise.all([readSearch().catch(() => null), loadPortfolio().catch(() => null), readSaved().then((s) => s.state.watchlist.map((w) => w.ticker), () => [] as string[])]);
  const head = <PageHead title="Finds">The site searches day and night for companies and funds that could be worth buying. It doesn&apos;t message you about them, so look whenever you like.</PageHead>;
  if (!search) return <>{head}<p role="alert" className="notice text-loss">The finds didn&apos;t load. Try again in a moment.</p></>;
  const owned = portfolio?.holdings.map((h) => h.ticker) ?? [];
  const names = new Set<string>();
  const list = search.finds.filter((f) => !owned.includes(f.ticker) && !names.has(f.name) && names.add(f.name)).slice(0, SHOWN);
  // Prices move after a check, so each one is compared with its recommended price again now.
  const rows = (await inTurns(list, 5, async (f) => ({ ...f, now: await data.quote(f.ticker).then((q) => q?.price.value ?? null, () => null) }))).filter((f) => f.now === null || f.now <= f.limit);
  const mine = new Map(portfolio?.holdings.flatMap((c): [FundKind, string][] => { const kind = c.kind === "Fund" ? kindOf(c.name) : null; return kind ? [[kind, c.name]] : []; }) ?? []);
  const done = search.total - search.queue.length;
  return (
    <>
      {head}
      <div className="grid gap-4">
        <Panel title="Companies that could be bought" note="From fixed rules">
          {rows.length === 0 ? <p className="p-5 text-soft">{search.last ? "Nothing passes every check at today's price. That's normal, because the rules are strict." : "The first search hasn't run yet. It starts within the hour."}</p> : (
            <ul className="divide-y divide-line">{rows.map((f) => (
              <li key={f.ticker} className="grid gap-x-8 gap-y-3 px-5 py-5 sm:grid-cols-[1fr_auto]">
                <div>
                  <p className="font-display text-xl font-medium"><Link href={`/analyse/${f.ticker}`} className="link">{f.name}</Link></p>
                  <p className="mt-1 text-sm"><BrokerLink ticker={f.ticker} /></p>
                  {f.cheap && <p className="mt-2 max-w-2xl text-sm text-warn"><span aria-hidden="true">▲ </span>It looks unusually cheap, which often means there&apos;s a problem. Find out why first.</p>}
                  {f.cycles && <p className="mt-2 max-w-2xl text-sm text-warn"><span aria-hidden="true">▲ </span>Its profits depend on the price of things like oil, gold or metals. It can look cheapest just before those prices fall, so don&apos;t rely on the rating alone.</p>}
                  <p className="mt-2 text-xs text-soft">Scored {when(f.at)}</p>
                  {canSave() && !watched.includes(f.ticker) && <WatchButton ticker={f.ticker} />}
                </div>
                <dl className="grid grid-cols-3 gap-6 text-sm sm:text-right">
                  <div><dt className="text-soft">Rating</dt><dd className="num text-lg">{f.rating}/10</dd></div>
                  <div><dt className="text-soft">{f.now === null ? "Price then" : "Price now"}</dt><dd className="num text-lg">{money(f.now ?? f.price, f.currency)}</dd></div>
                  <div><dt className="text-soft">Pay up to</dt><dd className="num text-lg">{money(f.limit, f.currency)}</dd></div>
                </dl>
              </li>))}</ul>)}
          <p className="border-t border-line p-5 text-sm text-soft"><span className="font-medium text-ink">What it means: </span>Each one has a good business score, no serious warnings and a price at or below what the site thinks it&apos;s worth paying. The rules can&apos;t see everything, so read its Risks page before you buy.</p>
        </Panel>
        <Panel title="Funds that could be bought" note="UK-listed ETFs">
          {search.funds.length === 0 ? <p className="p-5 text-soft">{search.last ? "The fund list didn't load at the last check. It will try again within the hour." : "The first search hasn't run yet. It starts within the hour."}</p> : (
            <ul className="divide-y divide-line">{(Object.keys(FUNDS) as FundKind[]).filter((k) => search.funds.some((f) => f.kind === k)).map((kind) => (
              <li key={kind} className="px-5 py-5">
                <h3 className="font-display text-xl font-medium">{FUNDS[kind].title}</h3>
                <p className="mt-1 max-w-2xl text-sm text-soft">{FUNDS[kind].means}</p>
                {mine.has(kind) && <p className="mt-2 max-w-2xl text-sm">You already own one of these: {mine.get(kind)}. A second would mostly repeat it.</p>}
                <ul className="mt-3 space-y-3">{search.funds.filter((f) => f.kind === kind).map((f) => (
                  <li key={f.ticker} className="text-sm"><p><Link href={`/analyse/${f.ticker}`} className="link">{f.name}</Link></p>
                    <p className="flex flex-wrap items-center gap-x-4 text-soft"><BrokerLink ticker={f.ticker} /><span>{f.fee === null ? "Yearly cost not listed" : <>Costs <span className="num">{f.fee.toFixed(2)}%</span> a year</>}</span><span>Trading since {f.since}</span></p></li>))}</ul>
              </li>))}</ul>)}
          <p className="border-t border-line p-5 text-sm text-soft"><span className="font-medium text-ink">What it means: </span>These are the cheapest large, established funds that follow a whole market and are priced in pounds. Nobody can say when a fund is at a good price, so they have no rating. Most people pick one or two and add a set amount each month. Check the cost in Trading 212, because the free data can be out of date.</p>
        </Panel>
        <Panel title="How the search is going">
          <dl className="grid gap-5 p-5 sm:grid-cols-3">
            <div><dt className="text-sm text-soft">This round</dt><dd className="num text-lg">{done.toLocaleString("en-GB")} of {search.total.toLocaleString("en-GB")}</dd></div>
            <div><dt className="text-sm text-soft">Full rounds finished</dt><dd className="num text-lg">{search.laps}</dd></div>
            <div><dt className="text-sm text-soft">Last check</dt><dd className="text-lg">{search.last ? when(search.last.at) : "Not yet"}</dd></div>
          </dl>
          <p className="border-t border-line p-5 text-sm text-soft">It scores about 20 companies an hour, which is a pace the free data allows, and a full round takes a few days. It covers profitable UK and US companies worth over 100 million that aren&apos;t very expensive or heavily in debt. Then it starts again, so new results and prices are picked up. {search.last && search.last.failed > 0 && `${search.last.failed} didn't load at the last check.`}</p>
        </Panel>
      </div>
    </>
  );
}
