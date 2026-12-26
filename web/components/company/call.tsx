import Link from "next/link";
import { loadEvents } from "@/lib/events";
import { pointers } from "@/lib/engine/pointers";
import { money } from "@/lib/format";
import { ideaFor, partings } from "@/lib/my-ideas";
import type { Report } from "@/lib/report";

const TONE = { yes: ["✓", "text-gain"], wait: ["▲", "text-warn"], no: ["▼", "text-loss"] } as const;

/** The latest big official event in the last 45 days, if there is one. It never holds up the rating. */
async function latestEvent(ticker: string, name: string): Promise<string | null> {
  const since = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10);
  const [found] = await loadEvents([{ ticker, name }]).catch(() => []);
  const recent = found?.events.filter((e) => e.from !== "headline" && e.big && e.date >= since) ?? [];
  return (recent.find((e) => e.from === "checked") ?? recent[0])?.title ?? null;
}

function Points({ title, items }: { title: string; items: string[] }) {
  return items.length ? <div><h3 className="text-sm text-soft">{title}</h3><ul className="mt-2 list-disc space-y-2 pl-4 text-sm marker:text-soft">{items.map((i) => <li key={i}>{i}</li>)}</ul></div> : null;
}

/** Buy or don't buy, how strongly, and at what price. */
export async function CallCard({ report }: { report: Report }) {
  const { company } = report;
  if (company.partial || !company.snapshot) return <section className="card p-5 sm:p-7"><h2 className="text-sm text-soft">Buy or don&apos;t buy?</h2><p role="alert" className="mt-2 text-warn">Some of its figures didn&apos;t load, so there&apos;s no recommendation right now. Try again in a few minutes.</p></section>;
  const [{ idea, call, rating, weight, held, owned, alone }, event] = await Promise.all([ideaFor(report), latestEvent(company.ticker, company.name)]);
  const points = pointers(report, call, idea, { today: new Date().toISOString().slice(0, 10), weight, owned, event });
  const leave = held ? (await partings([{ report, idea, held }]))[0]?.part : undefined;
  const [mark, color] = TONE[call.tone];
  return (
    <section className="card grid gap-x-10 gap-y-6 p-5 sm:p-7 md:grid-cols-[1.5fr_1fr]">
      <div>
        <h2 className="text-sm text-soft">Would these rules buy it right now?</h2>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-1">
          {rating !== null && <p className="figure text-6xl sm:text-7xl">{rating}<span className="text-2xl text-soft">/10</span></p>}
          <p className={`figure text-3xl sm:text-4xl ${color}`}><span aria-hidden="true" className="mr-2 text-[0.6em]">{mark}</span>{call.answer}</p>
        </div>
        <p className="mt-4 max-w-prose text-sm">{idea.why}</p>
        <p className="mt-2 max-w-prose text-sm"><span className="font-medium">What it means: </span>{call.means}</p>
        {leave && <p className="mt-4 max-w-prose rounded-2xl bg-raised px-4 py-3 text-sm"><Link href="/suggestions#part" className="link font-medium">{leave.title}</Link><span className="mt-1 block">{leave.why}</span></p>}
      </div>
      <dl className="md:border-l md:border-line md:pl-10">
        <dt className="text-sm text-soft">Recommended price</dt>
        <dd className="mt-2"><span className={`figure text-4xl ${call.price === null ? "text-soft" : ""}`}>{call.price === null ? "None" : money(call.price, company.quotedIn)}</span>{call.price !== null && <span className="text-soft"> or less</span>}<span className="mt-2 block text-sm text-soft">{call.priceNote}</span></dd>
        <dt className="mt-4 text-sm text-soft">Price now</dt><dd className="num">{money(company.price.value, company.quotedIn)}</dd>
      </dl>
      <div className="grid gap-6 border-t border-line pt-5 md:col-span-2 md:grid-cols-3">
        <Points title="In its favour" items={points.good} /><Points title="Against it" items={points.bad} /><Points title="Before you decide" items={points.know} />
      </div>
      <p className="border-t border-line pt-4 text-xs text-soft md:col-span-2">8 or 9 is a buy, 5 to 7 means wait, and 1 to 4 is a no. Nothing gets 10, because rules can&apos;t see everything. Worked out from fixed rules on its accounts, price and {alone ? "risks. Your portfolio didn't load, so what you already own isn't counted" : "risks, and how much you already own"}. It doesn&apos;t know about <Link href={`/analyse/${company.ticker}/events`} className="link">politics, court cases or who runs it</Link>, and it can be wrong. It isn&apos;t personal advice.</p>
    </section>
  );
}
