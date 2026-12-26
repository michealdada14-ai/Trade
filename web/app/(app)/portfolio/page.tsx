import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BrokerLink } from "@/components/broker-link";
import { Shares } from "@/components/company/shares";
import { Dial } from "@/components/company/score";
import { PortfolioSource } from "@/components/portfolio-source";
import { NoHoldings } from "@/components/no-holdings";
import { HoldingForm, Remove } from "@/components/save-forms";
import { Change, PageHead, Panel } from "@/components/ui";
import { money, percent, share } from "@/lib/format";
import { loadPortfolio } from "@/lib/holdings";
import { summarise } from "@/lib/portfolio";
import { loadReport } from "@/lib/report";
import { lookInside } from "@/lib/look-inside";
import { canSave } from "@/lib/store";

export const metadata: Metadata = { title: "Portfolio" };

export default async function Portfolio() {
  const { problem, holdings, income, from, updated } = await loadPortfolio();
  const editable = canSave() && !from.linked && !from.trouble;
  const add = editable && <Panel title="Add a holding"><HoldingForm /></Panel>;
  if (!holdings.length) return <><PageHead title="Portfolio" />{problem === "invalid" && <div className="mb-4"><NoHoldings problem={problem} /></div>}{!problem && <p className="mb-4 text-soft">You haven&apos;t added any holdings yet.</p>}{add || (problem === "missing" && <NoHoldings problem={problem} />)}</>;
  const { total, gain, gainPercent, rows, missing } = summarise(holdings);
  const [{ companies, sectors, seen }, reports] = await Promise.all([lookInside(rows), Promise.all(rows.map((h) => (h.kind === "Company" ? loadReport(h.ticker).catch(() => null) : null)))]);
  return (
    <>
      <PageHead title="Portfolio" />
      <div className="-mt-4 mb-6"><PortfolioSource from={from} updated={updated} /></div>
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {([["Value", missing === rows.length ? "Unavailable" : money(total, "GBP"), missing === rows.length ? "No prices loaded. Try again in a few minutes" : missing ? `${missing} prices didn't load, so this is too low` : from.cash === null ? "Not counting cash" : `Plus ${money(from.cash, "GBP")} in cash`], ["Gain", gain === null ? (missing ? "Unavailable" : "No costs added") : money(gain, "GBP"), gainPercent === null ? "" : `${percent(gainPercent)} on what you paid`], ["Dividends", income ? money(income, "GBP") : missing === rows.length ? "Unavailable" : "None", "What these shares paid over the last 12 months"]] as const).map(([k, v, n]) => <div key={k} className="card p-5 max-sm:first:col-span-2"><dt className="text-sm text-soft">{k}</dt><dd className="figure my-2 text-3xl sm:text-4xl">{v}</dd><dd className="text-xs text-soft">{n}</dd></div>)}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="What you own" note="Totals in pounds" className="lg:col-span-2">
          <ul className="divide-y divide-line">{rows.map((h, i) => { const r = reports[i]; return (
            <li key={h.ticker}>
              <div className="grid grid-cols-[1fr_auto] gap-x-4 px-5 py-3 items-center gap-y-2 sm:grid-cols-[1.8fr_1fr_1fr_1fr]">
                <div>{h.known === false ? h.name : <Link href={`/analyse/${h.ticker}`} className="link">{h.name}</Link>}<p className="text-xs text-soft">{h.known === false ? h.ticker : <BrokerLink ticker={h.ticker} />} · {h.quantity.toLocaleString("en-GB", { maximumFractionDigits: 4 })} shares</p>{h.each && <p className="text-xs text-soft">Now <span className="num">{money(h.each.price, h.each.quotedIn)}</span>{h.each.paid !== null && <>, average paid <span className="num">{money(h.each.paid, h.each.quotedIn)}</span></>}</p>}</div>
                <div className="text-right"><p className="num">{h.value === null ? "No price" : money(h.value, "GBP")}</p><p className="text-sm">{h.gain === null ? <span className="text-soft">{h.value === null ? "–" : "No cost added"}</span> : <Change value={h.gain} />}</p></div>
                <p className="text-sm text-soft sm:text-right"><span className="num text-ink">{h.weight === null ? "–" : share(h.weight)}</span> of portfolio</p>
                <div className="flex justify-end gap-4 text-xs text-soft">{r && ([["Quality", r.quality], ["Price", r.attractiveness]] as const).map(([name, score]) => <p key={name} className="flex flex-col items-center gap-1"><Dial score={score} size="size-11" text="text-sm text-ink" />{name}</p>)}</div>
              </div>
              {editable && <details><summary className="flex gap-1.5 min-h-11 cursor-pointer items-center px-5 text-sm text-soft hover:text-ink">Edit or remove<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary><HoldingForm ticker={h.ticker} quantity={h.quantity} cost={h.cost ?? undefined} /><Remove ticker={h.ticker} list="sell" name={h.name} /></details>}
            </li>); })}</ul>
        </Panel>
        <div className="flex flex-wrap gap-3 lg:col-span-2"><Link href="/suggestions" className="button">See suggestions</Link><Link href="/activity" className="button-quiet">See trades and dividends</Link></div>
        <Panel title="Biggest companies, including inside funds"><Shares rows={companies} /></Panel>
        <Panel title="By sector, including inside funds"><Shares rows={sectors} /></Panel>
        <p className="text-sm text-soft lg:col-span-2">Funds only publish their ten largest holdings here, so the company list covers {share(seen)} of your portfolio.</p>
        {add && <div className="lg:col-span-2">{add}</div>}
      </div>
    </>
  );
}
