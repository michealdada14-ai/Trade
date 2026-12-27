import "server-only";
import { data } from "./data";
import { type Advice, advise, type Summary, summarise } from "./engine/latest";
import { partWith } from "./engine/part";
import { big, money, symbolFor } from "./format";
import { ideaFor } from "./my-ideas";
import { factsOf, type Report } from "./report";

/** null if there aren't two periods to compare. Throws if the figures didn't load. */
export async function latestResults(report: Report): Promise<{ summary: Summary; advice: Advice; owned: boolean; alone: boolean } | null> {
  const raw = await data.latest(report.company.ticker);
  const summary = summarise(raw, (v) => big(v, symbolFor(raw.currency)));
  if (!summary) return null;
  const facts = factsOf(report);
  const { idea, call, owned, held, alone } = await ideaFor(report);
  const part = held ? partWith(facts, held.weight, held.total, held.position, { fair: report.fair }) : null;
  const advice = advise({
    verdict: summary.verdict, kind: summary.kind, checks: summary.lines.length, owned, tone: call.tone, unknown: idea.label === "Not enough data", full: idea.label === "Above your limit",
    part: part?.level ?? null, price: call.price === null ? null : money(call.price, report.company.quotedIn), cheap: Boolean(facts.cheap),
  });
  return { summary, advice, owned, alone };
}
