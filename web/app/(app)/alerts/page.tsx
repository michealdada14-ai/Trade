import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { AlertSwitch } from "@/components/alert-switch";
import { PageHead, Panel } from "@/components/ui";
import { publicKey, readAlerts } from "@/lib/alerts";
import { deviceFrom } from "@/lib/auth/device";
import { levelOf } from "@/lib/engine/alerts";
import { day, money } from "@/lib/format";
import { canSave } from "@/lib/store";

export const metadata: Metadata = { title: "Alerts" };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default async function Alerts() {
  if (!canSave()) return <><PageHead title="Alerts" /><p className="notice">Alerts need private storage, which isn&apos;t set up here.</p></>;
  const key = await publicKey();
  const { devices, log, last } = await readAlerts();
  const phone = ["iPhone", "iPad"].includes(deviceFrom((await headers()).get("user-agent")));
  return (
    <>
      <PageHead title="Alerts">A message on your phone when a share gets to a good price, or when it may be time to sell one.</PageHead>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Notifications"><AlertSwitch publicKey={key} phone={phone} devices={devices.map(({ endpoint, name, added }) => ({ endpoint, name, added: day(added) }))} /></Panel>
        <Panel title="What you'll hear about">
          <ul className="list-disc space-y-2 p-5 pl-9 text-sm">
            <li>A company you own or watch reaches its recommended price, or is within 3% of it.</li>
            <li>A company on your <Link href="/watchlist" className="link">watchlist</Link> reaches the price you set, or is within 3% of it.</li>
            <li>A company you don&apos;t own, from <Link href="/suggestions" className="link">Suggestions</Link>, gets close to its price.</li>
            <li>It may be time to <Link href="/suggestions#part" className="link">sell, trim or rethink</Link> something you own.</li>
            <li>A company you own or watch reports results, with <Link href="/checkin#results" className="link">what changed</Link>.</li>
            <li>Your <Link href="/checkin" className="link">monthly check-in</Link> is ready, at the start of each month.</li>
          </ul>
          <p className="border-t border-line p-5 text-sm text-soft">Prices are checked about once an hour from 8am to 9pm on weekdays, and a separate search for new companies and funds never messages you. What it finds is on <Link href="/finds" className="link">Finds</Link>. You get one alert when a share is close and one when it gets there. Selling alerts come once, then again after three months if nothing has changed. Results usually show up a few days after they're announced, because the free data takes time to catch up. Prices can be delayed, so check Trading 212 before you buy. {last ? `Last checked ${when(last.at)}: ${last.checked} companies with a price to watch for${last.failed ? `, and ${last.failed} that didn't load` : ""}.` : "Nothing has been checked yet."}</p>
        </Panel>
        <Panel title="Recent alerts">
          {log.length === 0 ? <p className="p-5 text-soft">None yet.</p> : <ul className="divide-y divide-line">{log.map((a) => <li key={a.at + a.title} className="px-5 py-3"><p className="font-medium"><Link href={a.href} className="link">{a.title}</Link></p><p className="mt-1 text-sm">{a.body}</p><p className="mt-1 text-xs text-soft">{when(a.at)}</p></li>)}</ul>}
        </Panel>
        {last && last.closest.length > 0 && <Panel title="Closest to their price" note="At the last check">
          <ul className="divide-y divide-line">{last.closest.map((c) => <li key={c.ticker} className="flex items-baseline justify-between gap-4 px-5 py-3"><Link href={`/analyse/${c.ticker}`} className="link min-w-0">{c.name}</Link><p className="shrink-0 text-right text-sm"><span className="num">{money(c.price, c.currency)}</span><span className="block text-soft">{levelOf(c.price, c.limit) === "met" ? "At its price" : `${((1 - c.limit / c.price) * 100).toFixed(1)}% to fall`}</span></p></li>)}</ul>
        </Panel>}
      </div>
    </>
  );
}
