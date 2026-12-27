import Link from "next/link";
import { Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { HEADLINE, sureness } from "@/lib/engine/latest";
import { day } from "@/lib/format";
import { latestResults } from "@/lib/latest";
import { loadReport } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "Latest results");

const COVERS = { quarter: "The three months to", year: "The year to", twelve: "The 12 months to" } as const;
const MARK = { "1": ["✓", "text-gain", "Good sign"], "0": ["•", "text-soft", "Neutral"], "-1": ["▼", "text-loss", "Worry"] } as const;
const TONE = { good: "text-gain", mixed: "text-soft", weak: "text-loss" } as const;

export default async function Results({ params }: CompanyParams) {
  const { company } = await loadCompany({ params });
  if (company.kind === "Fund") return <p className="notice">{company.name} is a fund. It holds many companies, so it doesn&apos;t publish its own results.</p>;
  const found = await loadReport(company.ticker).then((report) => (report ? latestResults(report) : null)).catch(() => "failed" as const);
  if (found === "failed") return <p role="alert" className="notice text-loss">The latest results didn&apos;t load. Try again in a moment.</p>;
  if (!found) return <p className="notice">There aren&apos;t two sets of figures to compare for this company yet.</p>;
  const { summary, advice, owned, alone } = found;
  const old = (Date.parse(company.price.updated) - Date.parse(summary.now.end)) / 86_400_000 > 240;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {old && <p className="notice lg:col-span-2">These are the newest figures the free data has, but they&apos;re more than eight months old. The company may have reported since.</p>}
      <Panel title="What happened" note={`${COVERS[summary.kind]} ${day(summary.now.end)}`}>
        <p className={`px-5 pt-4 font-display text-2xl font-medium ${TONE[summary.verdict]}`}>{HEADLINE[summary.verdict]}</p>
        <ul className="divide-y divide-line">{summary.lines.map((l) => { const [mark, color, word] = MARK[`${l.good}`]; return (
          <li key={l.text} className="flex gap-3 px-5 py-4"><span aria-hidden="true" className={color}>{mark}</span><div><p><span className="sr-only">{word}: </span>{l.text}</p><p className="mt-1 text-sm text-soft">{l.means}</p></div></li>); })}</ul>
        {summary.kind === "twelve" && <p className="border-t border-line p-5 text-sm text-soft">The free data only gives this company&apos;s figures as 12-month totals. They&apos;re compared with the year to {day(summary.before.end)}, so the two overlap and a recent change looks smaller than it is.</p>}
      </Panel>
      <Panel title="What to do" note="From fixed rules">
        <div className="space-y-3 p-5">
          <p className="font-display text-2xl font-medium">{advice.action}</p>
          {advice.sure !== null && <p><span className="num text-3xl">{advice.sure}/10</span> <span className="text-soft">how sure: {sureness(advice.sure).toLowerCase()}</span></p>}
          <p>{advice.why}</p>
          {advice.more.length > 0 && <p className="text-sm"><span className="font-medium">Makes it surer: </span>{advice.more.join(". ")}.</p>}
          {advice.less.length > 0 && <p className="text-sm"><span className="font-medium">Makes it less sure: </span>{advice.less.join(". ")}.</p>}
          <p className="text-sm text-soft">{alone ? "Your portfolio didn't load, so this ignores what you own." : owned ? "This takes into account that you own it." : "You don't own it."}</p>
          <p><Link href={`/analyse/${company.ticker}`} className="link inline-flex min-h-11 items-center">See the full view of this company</Link></p>
        </div>
        <p className="border-t border-line p-5 text-sm text-soft"><span className="font-medium text-ink">What it means: </span>The score says how far the facts point the same way, not the chance of making money. This reads the headline figures only, not the company&apos;s own report or what its bosses said about the future, so look for their results announcement before acting. It isn&apos;t advice.</p>
      </Panel>
    </div>
  );
}
