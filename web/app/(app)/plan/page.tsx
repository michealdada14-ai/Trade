import type { Metadata } from "next";
import Link from "next/link";
import { NoHoldings } from "@/components/no-holdings";
import { PlanTool } from "@/components/plan-tool";
import { Change, PageHead, Panel } from "@/components/ui";
import { type History, isLinked, loadDividends, loadMovements, loadTrades } from "@/lib/broker";
import { data } from "@/lib/data";
import { againstFund, ALLOWANCE, buyingCost, CORE, paidInSince, taxYear, worstFall } from "@/lib/engine/plan";
import { day, money, share } from "@/lib/format";
import { BENCHMARK } from "@/lib/holdings";
import { loadMine, loadWatched, type Suggestion } from "@/lib/my-ideas";
import { canSave, readSaved } from "@/lib/store";

export const metadata: Metadata = { title: "Next investment" };

const itemsOf = <T,>(h: History<T>): T[] => (h.trouble === null ? h.items : []);
const inPounds = (items: { amount: number; currency: string | null }[]) => items.filter((i) => i.currency === "GBP").reduce((sum, i) => sum + i.amount, 0);

export default async function NextInvestment() {
  const mine = await loadMine();
  const { rows, total, missing, funds, weights, holdings, from, problem } = mine;
  const head = <PageHead title="Next investment">A steady plan for new money, using your own portfolio and fixed rules. It&apos;s a starting point, not advice.</PageHead>;
  if (!rows.length) return <>{head}<NoHoldings problem={problem ?? "missing"} /></>;
  if (missing) return <>{head}<p role="alert" className="notice text-loss">Some prices didn&apos;t load, so a plan based on them would be wrong. Try again in a few minutes.</p></>;

  const [watched, { state }, fund, moves, trades, dividends] = await Promise.all([
    loadWatched(holdings.map((h) => h.ticker), weights, total), readSaved(), data.quote(BENCHMARK).catch(() => null),
    isLinked() ? loadMovements() : null, isLinked() ? loadTrades() : null, isLinked() ? loadDividends() : null,
  ]);
  const ready = (s: Suggestion) => s.idea.room !== null && (s.idea.label === "Consider" || s.idea.label === "Consider more");
  const choices = [...mine.mine, ...watched].filter(ready).sort((a, b) => (b.report.attractiveness.total ?? 0) - (a.report.attractiveness.total ?? 0)).map(({ report: { company, verdict }, idea, held }) => ({
    ticker: company.ticker, name: company.name, room: idea.room ?? 0, fee: buyingCost(company.quotedIn, company.ticker),
    why: `${held ? "You own it" : "On your watchlist"}, and it's ${money(company.price.value, company.quotedIn)}, below the suggested ${money(verdict?.buyBelow ?? company.price.value, company.quotedIn)}.`,
  }));
  const mainFund = rows.find((h) => h.kind === "Fund");

  const known = moves?.trouble === null && !moves.more && !moves.unread;
  const cost = rows.reduce((sum, h) => sum + (h.cost ?? h.value ?? 0), 0);
  const earned = dividends && trades ? inPounds(itemsOf(dividends)) + itemsOf(trades).reduce((sum, t) => sum + (t.currency === "GBP" ? (t.profit ?? 0) : 0), 0) + (moves ? inPounds(itemsOf(moves).filter((m) => !/deposit|withdraw|transfer/i.test(m.what))) : 0) : 0;
  const compared = known && fund && from.linked && from.cash !== null ? againstFund(moves.items, fund.history, { value: total, cost, cash: from.cash, earned }) : null;
  const today = new Date().toISOString().slice(0, 10);
  const start = taxYear(today);
  const paid = moves?.trouble === null ? paidInSince(moves.items, start) : null;
  const ends = `${Number(start.slice(0, 4)) + 1}-04-05`;
  const days = Math.round((Date.parse(ends) - Date.parse(today)) / 86_400_000);
  const falls = (await Promise.all(rows.filter((h) => h.known !== false).map(async (h) => ({ name: h.name, fall: worstFall((await data.quote(h.ticker).catch(() => null))?.history ?? []) })))).flatMap(({ name, fall }) => (fall ? [{ name, fall }] : [])).sort((a, b) => a.fall.size - b.fall.size);

  return (
    <>
      {head}
      <div className="grid gap-4">
        <PlanTool monthly={state.plan?.monthly ?? 100} core={state.plan?.core ?? CORE} funds={funds * total} companies={(1 - funds) * total} fund={{ name: mainFund?.name ?? "A broad index fund", ticker: mainFund?.ticker ?? null }} choices={choices} canSave={canSave()} />
        <p className="px-1 text-sm text-soft">Only companies you own or have on your <Link href="/watchlist" className="link">watchlist</Link> are considered. Add ones you like there first.</p>
        <Panel title="You against your fund">
          {compared === null || compared === "incomplete" ? <p className="p-5 text-soft">{compared === "incomplete" ? "Trading 212's list of deposits doesn't add up to what you hold, so some may be missing and a comparison would be wrong." : "This needs your full list of deposits from Trading 212, which isn't available right now."}</p> : (
            <div className="p-5">
              <dl className="grid gap-3 sm:grid-cols-3">{([["You paid in", compared.paidIn, null], ["Yours is worth", compared.yours, compared.yours / compared.paidIn - 1], ["The fund alone would be", compared.fund, compared.fund / compared.paidIn - 1]] as const).map(([name, value, change]) => <div key={name} className="rounded-2xl bg-raised p-4"><dt className="text-sm text-soft">{name}</dt><dd className="figure mt-1 text-2xl">{money(value, "GBP")}</dd>{change !== null && <dd className="text-sm"><Change value={change} /></dd>}</div>)}</dl>
              <p className="mt-4">{Math.abs(compared.yours - compared.fund) < compared.paidIn * 0.005 ? "You're level with the fund." : <>Choosing your own mix has left you <span className={`num ${compared.yours > compared.fund ? "text-gain" : "text-loss"}`}>{money(Math.abs(compared.yours - compared.fund), "GBP")}</span> {compared.yours > compared.fund ? "ahead of" : "behind"} the fund so far.</>}</p>
              <p className="mt-1 text-sm text-soft">This puts every deposit since {day(compared.since)} into the S&amp;P 500 fund on the day you paid it in. Yours includes cash. A few months say little, so judge it over years.</p>
            </div>)}
        </Panel>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="ISA allowance" note={`Tax year ends ${day(ends)}`}>
            {paid === null ? <p className="p-5 text-soft">Your deposits aren&apos;t available from Trading 212 right now.</p> : (
              <div className="p-5">
                <p><span className="figure text-3xl">{money(Math.max(0, ALLOWANCE - paid), "GBP", 0)}</span> <span className="text-soft">left, with {days} {days === 1 ? "day" : "days"} to go</span></p>
                <div aria-hidden="true" className="my-3 h-2 overflow-clip rounded-full bg-raised"><div className="h-full rounded-full bg-series-1" style={{ width: `${Math.min(100, (paid / ALLOWANCE) * 100)}%` }} /></div>
                <p className="text-sm text-soft">You&apos;ve paid {money(paid, "GBP")} into Trading 212 since {day(start)}, out of {money(ALLOWANCE, "GBP", 0)}. The limit covers all your ISAs together, so take off anything you paid into others.</p>
              </div>)}
          </Panel>
          <Panel title="Before the next big fall">
            <div className="p-5">
              <p>If your portfolio fell 30%, it would drop by <span className="num">{money(total * 0.3, "GBP", 0)}</span> to <span className="num">{money(total * 0.7, "GBP", 0)}</span>. Decide now what you&apos;d do, because it&apos;s harder on the day.</p>
              <h3 className="mt-5 text-sm text-soft">Worst fall in the last five years, or since it was listed</h3>
              <dl className="mt-2 divide-y divide-line text-sm">{falls.map(({ name, fall }) => <div key={name} className="flex justify-between gap-4 py-2.5"><dt>{name}</dt><dd className="shrink-0 text-right">{fall.size < -0.99 ? <span className="num text-loss">Over 99%</span> : <Change value={fall.size} digits={0} />}<span className="block text-xs text-soft">{fall.back ? `Made back by ${day(fall.back)}` : "Not made back yet"}</span></dd></div>)}</dl>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
