import { day, money } from "../format";
import type { Report } from "../report";
import { strengths } from "./highlights";
import type { Call, Idea } from "./ideas";

export type Pointers = { good: string[]; bad: string[]; know: string[] };
type Around = { today: string; weight: number; owned: boolean; event?: string | null };

/** The things about this one company worth knowing before you act on its rating. Every line comes from its own figures. */
export function pointers(report: Report, call: Call, idea: Idea, { today, weight, owned, event }: Around): Pointers {
  const { company, metrics, years, risks, verdict } = report;
  const fallen = 1 - company.price.value / Math.max(...company.history.map((p) => p.value), company.price.value);
  const line = ({ title, evidence }: { title: string; evidence: string }) => `${title}. ${evidence}`;
  const bad = risks.filter((r) => r.level !== "fine");
  const soon = company.results && company.results.date >= today && Date.parse(company.results.date) - Date.parse(today) <= 21 * 86_400_000 ? company.results : null;
  const first = bad.find((r) => r.level === "serious");
  const know = [
    call.tone === "yes" && fallen > 0.5 ? `The price is ${Math.round(fallen * 100)}% below its high of the last few years, so other investors are worried about something. Find out what before you buy.`
      : verdict?.tooGood && "It looks unusually cheap. That often means other investors know about a problem, so find out why before you buy.",
    event && `In the news: ${event}. The rating doesn't take this into account.`,
    soon && `It reports results ${soon.estimate ? "around" : "on"} ${day(soon.date)}. The price can jump either way, so there's no harm in waiting to read them.`,
    call.tone === "no" && first && `Look again once this has cleared up: ${first.title.charAt(0).toLowerCase()}${first.title.slice(1)}.`,
    call.tone === "yes" && "You could buy in two or three parts over a few months, in case it gets cheaper.",
    idea.room !== null && idea.room >= 1 && call.tone === "yes" && `Up to about ${money(idea.room, "GBP")}${owned ? " more" : ""} keeps it within your limit for one company.`,
    !owned && weight >= 0.001 && `You already own a little through your funds. It's ${(weight * 100).toFixed(1)}% of your portfolio.`,
    company.price.currency === "GBP" ? company.exchange && "UK shares usually cost 0.5% extra in stamp duty when you buy." : "It isn't priced in pounds, so the exchange rate affects what you make, and Trading 212 charges a small currency fee.",
  ];
  return { good: strengths(metrics, years, company.profile.industry).slice(0, 3).map(line), bad: bad.slice(0, 3).map(line), know: know.filter((k): k is string => typeof k === "string" && k !== "").slice(0, 5) };
}
