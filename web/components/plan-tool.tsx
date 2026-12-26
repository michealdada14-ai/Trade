"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { BrokerLink } from "@/components/broker-link";
import { type Choice, grow, splitMoney } from "@/lib/engine/plan";
import { money } from "@/lib/format";
import { savePlan } from "@/lib/save-actions";
import { Slider } from "./slider";
import { Panel } from "./ui";

type Props = { monthly: number; core: number; funds: number; companies: number; fund: { name: string; ticker: string | null }; choices: Choice[]; canSave: boolean };
const pounds = (v: number) => money(v, "GBP", Number.isInteger(v) ? 0 : 2);

export function PlanTool({ monthly, core: wanted, funds, companies, fund, choices, canSave }: Props) {
  const [typed, type] = useState(String(monthly));
  const [core, setCore] = useState(Math.round(wanted * 100));
  const [years, setYears] = useState(15);
  const [state, run, saving] = useActionState(savePlan, {});
  const amount = Number(typed.replace(/[£,\s]/g, ""));
  const valid = Number.isFinite(amount) && amount >= 1 && amount <= 1_000_000;
  const total = funds + companies;
  const split = splitMoney(valid ? amount : 0, funds, companies, core / 100, choices);
  const lines = [...(split.fund > 0 ? [{ key: "fund", name: fund.name, ticker: fund.ticker, amount: split.fund, detail: "A fund, so you own a little of hundreds of companies." }] : []),
    ...split.companies.map(({ choice, amount: part }) => ({ key: choice.ticker, name: choice.name, ticker: choice.ticker, amount: part, detail: `${choice.why}${choice.fee ? ` About ${money(part * choice.fee, "GBP")} goes on fees or tax.` : ""}` }))];
  const why = split.reason === "funds first" ? `Funds are ${total ? ((funds / total) * 100).toFixed(0) : 0}% of your portfolio and you want ${core}%, so they come first.`
    : split.reason === "none ready" ? "There's room for companies, but none you own or watch passes every rule at today's price. The fund keeps your money working while you wait." : "There's room for companies that pass every rule at today's price. No more than half of a payment goes to any one of them.";
  return (
    <>
      <Panel title="Where your next money could go">
        <div className="grid gap-x-10 gap-y-6 p-5 lg:grid-cols-2">
          <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); startTransition(() => run(form)); }}>
            <label htmlFor="plan-amount" className="mb-1 block text-sm text-soft">Amount to invest in £</label>
            <input id="plan-amount" name="monthly" value={typed} onChange={(e) => type(e.target.value)} inputMode="decimal" autoComplete="off" maxLength={12} aria-invalid={valid ? undefined : true} className="field mb-4 max-w-56" />
            <input type="hidden" name="core" value={core} />
            <Slider id="plan-core" name="Share you want in funds" shown={`${core}%`} low={0} high={100} step={5} value={core} onChange={setCore} explain="Most single companies do worse than the market over their lifetime, so a higher share in funds is the safer choice." />
            {canSave && <div className="flex flex-wrap items-center gap-3"><button className="button-quiet" disabled={saving || !valid}>{saving ? "Saving" : "Save as my usual"}</button><p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{state.error ?? state.done}</p></div>}
          </form>
          <div aria-live="polite">
            {!valid ? <p className="text-loss">Enter an amount of £1 or more.</p> : <>
              <ul className="space-y-4">{lines.map((l) => <li key={l.key}><div className="flex items-baseline justify-between gap-4"><p>{l.name}{l.ticker && <span className="block text-xs text-soft"><BrokerLink ticker={l.ticker} /></span>}</p><p className="figure text-2xl">{pounds(l.amount)}</p></div><div aria-hidden="true" className="mt-1.5 h-2 overflow-clip rounded-full bg-raised"><div className="h-full rounded-full bg-series-1 transition-[width] duration-500" style={{ width: `${(l.amount / amount) * 100}%` }} /></div><p className="mt-1.5 text-sm text-soft">{l.detail}</p></li>)}</ul>
              <p className="mt-5 text-sm">{why}{split.reason === "split" && <> Before you buy, <Link href="/reasons" className="link">write down why</Link>.</>}</p>
            </>}
          </div>
        </div>
      </Panel>
      <Panel title="Where investing that every month could lead">
        <div className="p-5">
          <Slider id="plan-years" name="Years" shown={String(years)} low={1} high={40} step={1} value={years} onChange={setYears} explain="Starting from what you have now and adding the amount above every month." />
          {valid && <dl className="grid gap-3 sm:grid-cols-3">{([["Weak", 0.02], ["Middling", 0.05], ["Strong", 0.08]] as const).map(([name, rate]) => <div key={name} className="rounded-2xl bg-raised p-4"><dt className="text-sm text-soft">{name}, {rate * 100}% a year</dt><dd className="figure mt-1 text-2xl">{money(grow(total, amount, years, rate), "GBP", 0)}</dd></div>)}</dl>}
          {valid && <p className="mt-4 text-sm text-soft">You&apos;d have put in {money(amount * years * 12, "GBP", 0)} more of your own money. These are sums, not forecasts: real markets jump around, can lose money for years, and prices in the shops will rise too.</p>}
        </div>
      </Panel>
    </>
  );
}
