import Link from "next/link";
import { money } from "@/lib/format";
import { ideaFor } from "@/lib/my-ideas";
import type { Report } from "@/lib/report";

const TONE = { yes: ["✓", "text-gain"], wait: ["▲", "text-warn"], no: ["▼", "text-loss"] } as const;

/** Buy or don't buy, and at what price. */
export async function CallCard({ report }: { report: Report }) {
  const { company } = report;
  if (company.partial || !company.snapshot) return <section className="card p-5 sm:p-7"><h2 className="text-sm text-soft">Buy or don&apos;t buy?</h2><p role="alert" className="mt-2 text-warn">Some of its figures didn&apos;t load, so there&apos;s no recommendation right now. Try again in a few minutes.</p></section>;
  const { idea, call, alone } = await ideaFor(report);
  const [mark, color] = TONE[call.tone];
  return (
    <section className="card grid gap-x-10 gap-y-6 p-5 sm:p-7 md:grid-cols-[1.5fr_1fr]">
      <div>
        <h2 className="text-sm text-soft">Buy or don&apos;t buy?</h2>
        <p className={`figure mt-2 text-4xl sm:text-5xl ${color}`}><span aria-hidden="true" className="mr-2 text-[0.6em]">{mark}</span>{call.answer}</p>
        <p className="mt-4 max-w-prose text-sm">{idea.why}</p>
        <p className="mt-2 max-w-prose text-sm"><span className="font-medium">What it means: </span>{call.means}</p>
      </div>
      <dl className="md:border-l md:border-line md:pl-10">
        <dt className="text-sm text-soft">Recommended price</dt>
        <dd className="mt-2"><span className={`figure text-4xl ${call.price === null ? "text-soft" : ""}`}>{call.price === null ? "None" : money(call.price, company.quotedIn)}</span>{call.price !== null && <span className="text-soft"> or less</span>}<span className="mt-2 block text-sm text-soft">{call.priceNote}</span></dd>
        <dt className="mt-4 text-sm text-soft">Price now</dt><dd className="num">{money(company.price.value, company.quotedIn)}</dd>
      </dl>
      <p className="border-t border-line pt-4 text-xs text-soft md:col-span-2">Worked out from fixed rules on its accounts, price and {alone ? "risks. Your portfolio didn't load, so what you already own isn't counted" : "risks, and how much you already own"}. It doesn&apos;t know about <Link href={`/analyse/${company.ticker}/events`} className="link">politics, court cases or who runs it</Link>, and it can be wrong. It isn&apos;t personal advice.</p>
    </section>
  );
}
