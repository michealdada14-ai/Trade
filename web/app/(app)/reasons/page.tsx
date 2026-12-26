import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrokerLink } from "@/components/broker-link";
import { Forget, ReasonForm, StillTrue } from "@/components/reason-forms";
import { Change, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { isDue, type Reason } from "@/lib/engine/reasons";
import { day, money } from "@/lib/format";
import { loadPortfolio } from "@/lib/holdings";
import { readReasons } from "@/lib/reasons";
import { loadReport } from "@/lib/report";
import { canSave } from "@/lib/store";

export const metadata: Metadata = { title: "My reasons" };

const fold = "flex min-h-11 cursor-pointer items-center gap-1.5 px-5 text-sm text-soft hover:text-ink";
const Turn = () => <ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" />;

async function Written({ reason: r, own, today }: { reason: Reason; own: boolean; today: string }) {
  const [quote, report] = await Promise.all([data.quote(r.ticker).catch(() => null), loadReport(r.ticker).catch(() => null)]);
  const score = (then: number | null, now: number | null | undefined) => `${then ?? "–"} then, ${now ?? "–"} now`;
  return (
    <>
      {isDue(r, today) && <p className="mx-5 mb-2 rounded-2xl bg-raised px-4 py-3 text-warn">It&apos;s been six months. Read both answers again before you do anything else.</p>}
      <dl className="space-y-4 px-5 py-3">
        <div><dt className="text-sm text-soft">Why {own ? "you own it" : "you want it"}</dt><dd className="whitespace-pre-wrap">{r.why}</dd></div>
        <div><dt className="text-sm text-soft">What would prove you wrong</dt><dd className="whitespace-pre-wrap">{r.wrong}</dd></div>
      </dl>
      <dl className="grid gap-x-6 gap-y-3 px-5 pb-4 text-sm sm:grid-cols-3">
          <div><dt className="text-soft">Price since {day(r.written)}</dt><dd>{money(r.then.price, r.quotedIn)} then{quote ? <>, {money(quote.price.value, r.quotedIn)} now <Change value={quote.price.value / r.then.price - 1} /></> : ". Today's didn't load"}</dd></div>
          <div><dt className="text-soft">Business score</dt><dd>{score(r.then.quality, report?.quality.total)}</dd></div>
          <div><dt className="text-soft">Price score</dt><dd>{score(r.then.attractiveness, report?.attractiveness.total)}</dd></div>
      </dl>
      <div className="px-5 pb-4"><StillTrue ticker={r.ticker} /></div>
      {r.before.length > 0 && <details className="border-t border-line"><summary className={fold}>What you said before<Turn /></summary><ul className="space-y-4 px-5 pb-5 text-sm">{r.before.map((b, i) => <li key={i}><p className="text-soft">Until {day(b.until)}</p><p className="whitespace-pre-wrap">{b.why}</p><p className="whitespace-pre-wrap text-soft">Wrong if: {b.wrong}</p></li>)}</ul></details>}
      <details className="border-t border-line"><summary className={fold}>Change or delete<Turn /></summary><ReasonForm ticker={r.ticker} why={r.why} wrong={r.wrong} /><Forget ticker={r.ticker} name={r.name} /></details>
    </>
  );
}

export default async function MyReasons() {
  const head = <PageHead title="My reasons">Write down why you own each company, and what would change your mind. When the price drops, read this first. Only you can see it.</PageHead>;
  if (!canSave()) return <>{head}<p className="notice">Saving isn&apos;t set up here.</p></>;
  const [{ holdings }, { list }] = await Promise.all([loadPortfolio(), readReasons()]);
  const today = new Date().toISOString().slice(0, 10);
  const owned = holdings.filter((h) => h.kind === "Company" && h.known !== false);
  const others = list.filter((r) => !owned.some((h) => h.ticker === r.ticker));
  const cards = [...owned.map((h) => ({ ticker: h.ticker, name: h.name, own: true, reason: list.find((r) => r.ticker === h.ticker) })), ...others.map((r) => ({ ticker: r.ticker, name: r.name, own: false, reason: r }))];
  return (
    <>
      {head}
      <div className="grid gap-4">
        {cards.map(({ ticker, name, own, reason }) => (
          <section key={ticker} id={ticker} className="card min-w-0 scroll-mt-28 lg:scroll-mt-4">
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 pb-2 pt-5"><h2><Link href={`/analyse/${ticker}`} className="link">{name}</Link></h2><p className="text-xs text-soft"><BrokerLink ticker={ticker} /> · {own ? "you own it" : "you don't own it"}</p></header>
            {reason ? <Written reason={reason} own={own} today={today} /> : <ReasonForm ticker={ticker} />}
          </section>))}
        <Panel title="Before you buy something new"><p className="px-5 pt-2 text-soft">Answer these first. If you can&apos;t fill in the second one, you&apos;re not ready to buy.</p><ReasonForm /></Panel>
      </div>
    </>
  );
}
