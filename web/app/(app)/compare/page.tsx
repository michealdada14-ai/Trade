import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { CompareTable } from "@/components/compare-table";
import { PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { Ticker } from "@/lib/portfolio";
import { loadReport } from "@/lib/report";

export const metadata: Metadata = { title: "Compare" };
const MOST = 4;

/** A ticker if it's exact, otherwise the first company the search finds. */
async function resolve(text: string): Promise<string | null> {
  const ticker = Ticker.safeParse(text);
  if (ticker.success && (await data.quote(ticker.data))) return ticker.data;
  return (await data.search(text)).find((m) => m.kind === "Company")?.ticker ?? null;
}

export default async function Compare({ searchParams }: { searchParams: Promise<{ t?: string | string[]; add?: string | string[] }> }) {
  const query = await searchParams;
  const chosen = String(query.t ?? "").split(",").filter((t) => Ticker.safeParse(t).success);
  const adding = String(query.add ?? "").trim().slice(0, 40);
  const added = adding ? await resolve(adding).catch(() => undefined) : null;
  const tickers = [...new Set([...chosen, ...(added ? [added] : [])].map((t) => t.toUpperCase()))].slice(0, MOST);
  const loaded = await Promise.all(tickers.map(async (t) => ({ t, report: await loadReport(t).catch(() => "failed" as const) })));
  const reports = loaded.flatMap((l) => (l.report && l.report !== "failed" ? [l.report] : []));
  const missing = loaded.filter((l) => !l.report).map((l) => l.t);
  const failed = loaded.filter((l) => l.report === "failed").map((l) => l.t);
  const kept = reports.map((r) => r.company.ticker);
  const error = adding && added === undefined ? "The search didn't respond. Try again in a moment." : failed.length ? `${failed.join(", ")} didn't load. Try again in a moment.` : adding && !added ? `No company matches “${adding}”.` : missing.length ? `${missing.join(", ")} can't be compared. Funds and companies without accounts are left out.` : null;
  return (
    <>
      <PageHead title="Compare">Put up to {MOST} companies side by side.</PageHead>
      {kept.length < MOST ? (
        <Form action="/compare" className="max-w-xl">
          <input type="hidden" name="t" value={kept.join(",")} />
          <label htmlFor="add" className="mb-1 block text-sm text-soft">{kept.length ? "Add another company" : "First company"}</label>
          <div className="flex gap-2"><input key={kept.join()} id="add" name="add" required maxLength={40} autoComplete="off" placeholder="Nvidia or NVDA" aria-describedby={error ? "add-error" : undefined} className="field" /><button className="button shrink-0">Add</button></div>
        </Form>) : <p className="text-soft">That&apos;s the most you can compare at once. Remove one to add another.</p>}
      {error && <p id="add-error" role="alert" className="mt-2 text-sm text-loss">{error}</p>}
      {kept.length > 0 && <ul className="mt-4 flex flex-wrap gap-2">{reports.map((r) => <li key={r.company.ticker}><Link href={`/compare?t=${kept.filter((t) => t !== r.company.ticker).join(",")}`} className="inline-flex min-h-11 items-center gap-2 border border-line px-3 text-sm hover:border-brand">{r.company.name}<span className="text-soft">Remove</span></Link></li>)}</ul>}
      {reports.length === 1 && <p className="mt-6 text-soft">Add one more to compare.</p>}
      {reports.length > 1 && <Panel title="Side by side" className="mt-6"><CompareTable reports={reports} /></Panel>}
    </>
  );
}
