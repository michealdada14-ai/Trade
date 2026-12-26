import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, Panel } from "@/components/ui";
import { type History, isLinked, loadDividends, loadMovements, loadTrades, TROUBLE } from "@/lib/broker";
import { day, money } from "@/lib/format";

export const metadata: Metadata = { title: "Activity" };

type Line = { date: string; title: string; detail?: string; amount: string };

function List<T>({ title, history, permission, empty, line }: { title: string; history: History<T>; permission: string; empty: string; line: (item: T) => Line }) {
  if (history.trouble) return <Panel title={title}><p className="p-5 text-loss">{history.trouble === "permission" ? `The key can't see this. Create one with the ${permission} permission turned on.` : TROUBLE[history.trouble]}</p></Panel>;
  const lines = history.items.map(line).sort((a, b) => b.date.localeCompare(a.date));
  const row = (l: Line, i: number) => (
    <li key={i} className="flex justify-between gap-4 px-5 py-2.5"><div className="min-w-0"><p>{l.title}</p><p className="text-xs text-soft">{day(l.date)}{l.detail && ` · ${l.detail}`}</p></div><p className="num whitespace-nowrap text-right">{l.amount}</p></li>);
  return (
    <Panel title={title} note={history.more ? `Latest ${lines.length}` : `${lines.length} in total`}>
      {lines.length === 0 && <p className="p-5 text-soft">{empty}</p>}
      <ul className="divide-y divide-line">{lines.slice(0, 10).map(row)}</ul>
      {lines.length > 10 && <details className="border-t border-line"><summary className="flex gap-1.5 min-h-11 cursor-pointer items-center px-5 text-sm text-soft hover:text-ink">Show the rest<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><ul className="divide-y divide-line">{lines.slice(10).map(row)}</ul></details>}
      {history.unread > 0 && <p className="border-t border-line p-5 text-sm text-soft">{history.unread} more couldn&apos;t be read.</p>}
    </Panel>
  );
}

/** Only pounds are added up, so nothing is mixed across currencies. */
const pounds = (items: { amount: number; currency: string }[]) => items.filter((i) => i.currency === "GBP").reduce((sum, i) => sum + i.amount, 0);

export default async function Activity() {
  if (!isLinked()) return <><PageHead title="Activity">Your trades, dividends and deposits from Trading 212.</PageHead><p className="notice">Trading 212 isn&apos;t linked yet. The steps are in <Link href="/settings" className="link">Settings</Link>.</p></>;
  const [trades, dividends, movements] = await Promise.all([loadTrades(), loadDividends(), loadMovements()]);
  const moved = movements.trouble === null ? movements.items.filter((m) => m.what === "Deposit" || m.what === "Withdrawal") : null;
  const total = (h: { more: boolean }) => (h.more ? "In the lines below only" : "Since you opened the account");
  const facts: [string, string, string][] = [
    ...(moved && movements.trouble === null ? [["Paid in, less withdrawals", money(pounds(moved), "GBP"), total(movements)] as [string, string, string]] : []),
    ...(dividends.trouble === null ? [["Dividends received", money(pounds(dividends.items), "GBP"), total(dividends)] as [string, string, string]] : []),
  ];
  return (
    <>
      <PageHead title="Activity">Your trades, dividends and deposits from Trading 212, updated every hour.</PageHead>
      {facts.length > 0 && <dl className="mb-6 grid gap-3 sm:grid-cols-2">{facts.map(([k, v, n]) => <div key={k} className="card p-5"><dt className="text-sm text-soft">{k}</dt><dd className="figure mt-1 text-3xl">{v}</dd><dd className="text-xs text-soft">{n}</dd></div>)}</dl>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <List title="Trades" history={trades} permission="orders history" empty="No trades yet." line={(t) => ({
          date: t.date, title: `${t.what} ${t.name}`, detail: `${t.quantity.toLocaleString("en-GB", { maximumFractionDigits: 4 })} at ${money(t.price, t.quotedIn)}${t.profit === null ? "" : `, ${t.profit > 0 ? "profit" : "loss"} ${money(Math.abs(t.profit), t.currency)}`}`, amount: money(t.value, t.currency),
        })} />
        <div className="grid gap-4">
          <List title="Dividends" history={dividends} permission="dividends history" empty="No dividends yet." line={(d) => ({ date: d.date, title: d.name, amount: money(d.amount, d.currency) })} />
          <List title="Deposits, withdrawals and interest" history={movements} permission="transactions history" empty="Nothing yet." line={(m) => ({ date: m.date, title: m.what, amount: money(m.amount, m.currency) })} />
        </div>
      </div>
    </>
  );
}
