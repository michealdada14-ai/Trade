/** The latest results in everyday words, what to do about them, and how sure that is. No network calls here. */
export type Period = { end: string; revenue: number | null; profit: number | null; cash: number | null; shares: number | null };
export type Raw = { currency: string; quarters: Period[]; trailing: Period[]; annual: Period[]; surprises: { end: string; actual: number; estimate: number }[] };
/** `twelve` is a rolling 12 months set against the last full year, which is all the free data gives for most UK companies. */
export type Pair = { kind: "quarter" | "year" | "twelve"; now: Period; before: Period };

const days = (a: string, b: string) => (Date.parse(a) - Date.parse(b)) / 86_400_000;
const sales = (list: Period[]) => list.filter((p) => p.revenue !== null && p.revenue > 0).sort((a, b) => a.end.localeCompare(b.end));

export function choose({ quarters, trailing, annual }: Raw): Pair | null {
  const [q, t, y] = [sales(quarters), sales(trailing), sales(annual)];
  const [quarter, rolling, year] = [q.at(-1), t.at(-1), y.at(-1)];
  // Some companies only have old single quarters, so one is used only if it's at least as recent as everything else.
  const recent = quarter && (!year || days(quarter.end, year.end) >= -20) && (!rolling || days(quarter.end, rolling.end) >= -100);
  const sameLastYear = recent ? q.find((p) => Math.abs(days(quarter.end, p.end) - 365) <= 20) : undefined;
  if (quarter && sameLastYear) return { kind: "quarter", now: quarter, before: sameLastYear };
  if (rolling && year && days(rolling.end, year.end) > 45) return { kind: "twelve", now: rolling, before: year };
  const earlier = year && y.find((p) => Math.abs(days(year.end, p.end) - 365) <= 30);
  return year && earlier ? { kind: "year", now: year, before: earlier } : null;
}

export type Line = { text: string; means: string; good: -1 | 0 | 1 };
export type Verdict = "good" | "mixed" | "weak";
export const HEADLINE = { good: "Good results", mixed: "Mixed results", weak: "Weak results" } as const;
export type Summary = Pair & { verdict: Verdict; lines: Line[] };

const pct = (v: number) => `${Math.abs(v * 100) >= 10 ? Math.round(Math.abs(v * 100)) : Math.abs(v * 100).toFixed(1)}%`;

export function summarise(raw: Raw, money: (value: number) => string): Summary | null {
  const pair = choose(raw);
  if (!pair) return null;
  const { now, before, kind } = pair;
  const lines: Line[] = [];
  let points = 0;
  const then = kind === "quarter" ? "the same three months a year earlier" : kind === "year" ? "the year before" : "the last full year";
  const add = (score: number, text: string, means: string) => { points += score; lines.push({ text, means, good: score > 0 ? 1 : score < 0 ? -1 : 0 }); };

  const growth = (now.revenue ?? 0) / (before.revenue ?? 1) - 1;
  add(growth >= 0.08 ? 2 : growth >= 0.02 ? 1 : growth <= -0.02 ? -2 : 0,
    `Sales were ${money(now.revenue ?? 0)}, ${Math.abs(growth) < 0.005 ? "about the same as" : `${growth > 0 ? "up" : "down"} ${pct(growth)} on`} ${then}.`,
    growth >= 0.5 ? "That's a very big jump. Check whether it came from more demand or from buying another company." : growth >= 0.08 ? "Customers are buying a lot more from it." : growth >= 0.02 ? "It's growing, but slowly." : growth <= -0.02 ? "Customers bought less. Find out whether that's a one-off." : "It isn't really growing.");

  const [p, was] = [now.profit, before.profit];
  if (p !== null && was !== null) {
    if (p >= 0 && was > 0) { const change = p / was - 1; add(change >= 0.05 ? 1 : change <= -0.05 ? -2 : 0, `It made ${money(p)} profit, ${Math.abs(change) < 0.005 ? "about the same as before" : `${change > 0 ? "up" : "down"} ${pct(change)}`}.`, change <= -0.05 ? "Less money is left after all the bills." : change >= 0.05 ? "More money is left after all the bills." : "What's left after the bills barely changed."); }
    else if (p >= 0) add(1, `It made ${money(p)} profit, after losing ${money(-was)} before.`, "It has moved from losing money to making it.");
    else if (was >= 0) add(-2, `It lost ${money(-p)}, after making ${money(was)} before.`, "It now spends more than it earns.");
    else add(-p < -was ? 1 : -2, `It lost ${money(-p)}, ${-p < -was ? "less than" : "more than"} the ${money(-was)} before.`, -p < -was ? "Still losing money, but less of it." : "The losses are getting bigger.");
    if (p > 0 && was > 0 && now.revenue && before.revenue) {
      const [a, b] = [p / now.revenue, was / before.revenue];
      if (Math.abs(a - b) >= 0.02) add(0, `It kept ${pct(a)} of its sales as profit, against ${pct(b)} before.`, a > b ? "Each sale is earning it more." : "Each sale is earning it less, because of higher costs or lower prices.");
    }
  }
  if (now.cash !== null) add(now.cash < 0 ? -1 : 0, now.cash < 0 ? `Running the business used up ${money(-now.cash)} of cash.` : `Running the business brought in ${money(now.cash)} of cash.`, now.cash < 0 ? "It may need to borrow or sell more shares if this carries on." : "Real money came in, not just profit on paper.");
  if (now.shares && before.shares) {
    const change = now.shares / before.shares - 1;
    if (change >= 0.05) add(-1, `There are ${pct(change)} more shares than before.`, "Each share you own is now a smaller slice of the company.");
    else if (change <= -0.02) add(0, `There are ${pct(change)} fewer shares than before.`, "It bought some back, so each share is a slightly bigger slice.");
  }
  const surprise = raw.surprises.find((s) => Math.abs(days(s.end, now.end)) <= 40);
  if (kind === "quarter" && surprise && surprise.estimate !== 0) {
    const by = (surprise.actual - surprise.estimate) / Math.abs(surprise.estimate);
    add(by > 0.03 ? 1 : by < -0.03 ? -1 : 0, Math.abs(by) <= 0.03 ? "Profit per share was about what analysts expected." : `Profit per share was ${pct(by)} ${by > 0 ? "better" : "worse"} than analysts expected.`, "Share prices often move on whether results beat or miss what was expected.");
  }
  const loses = p !== null && p < 0;
  return { ...pair, lines, verdict: points >= 3 && !loses ? "good" : points >= 0 ? "mixed" : "weak" };
}

export type Situation = { verdict: Verdict; kind: Pair["kind"]; checks: number; owned: boolean; tone: "yes" | "wait" | "no"; unknown: boolean; full: boolean; part: "sell" | "trim" | "review" | null; price: string | null; cheap: boolean };
export type Advice = { action: string; why: string; sure: number | null; more: string[]; less: string[] };

/** The action comes from the rules used everywhere else on the site. The new results only confirm it, soften it or ask you to look again. */
export function advise(s: Situation): Advice {
  type Side = "buy" | "hold" | "sell" | "stay out";
  const pick = (action: string, side: Side, why: string) => ({ action, side, why });
  const weak = s.verdict === "weak";
  const chosen = s.owned
    ? s.part === "sell" ? pick("Consider selling", "sell", "The site already had serious concerns about this company before reading these results.")
      : s.part === "trim" || s.full ? pick(s.part === "trim" ? "Consider trimming" : "Hold, don't add", "hold", "A lot of your money already rides on this one company, however good the results are.")
      : s.part === "review" || weak ? pick("Hold, but check your reasons", "hold", weak ? "These results are weak. One bad report can be a blip, so check what caused it before you sell or buy." : "The site has doubts about this company, so make sure your reason for owning it still holds.")
      : s.tone === "yes" ? pick("Consider buying more", "buy", "It passes the site's checks at today's price and the results don't spoil that.")
      : s.tone === "no" ? pick("Hold, don't add", "hold", "The site wouldn't buy it today, but these results give no new reason to rush out.")
      : pick("Keep holding", "hold", "Nothing here says to act. Waiting is usually right for a long-term investor.")
    : s.unknown ? null
    : s.tone === "yes" ? (weak ? pick("Wait for the next results", "stay out", "The price looks fair, but these results are weak.") : pick("Consider buying", "buy", "It passes the site's checks at today's price and the results don't spoil that."))
    : s.tone === "wait" ? (s.price ? pick("Wait for a better price", "stay out", `The site would only buy at ${s.price} or less, whatever the results say.`) : pick("Wait", "stay out", "The site isn't ready to say buy."))
    : pick("Don't buy", "stay out", "The business or its warnings rule it out, whatever this one report says.");
  if (!chosen) return { action: "No recommendation", why: "Too many figures are missing to judge this company.", sure: null, more: [], less: [] };

  const more: string[] = [];
  const less: string[] = [];
  let sure = 6;
  const change = (by: number, text: string) => { sure += by; (by > 0 ? more : less).push(text); };
  const agrees = chosen.side === "buy" ? { good: 2, mixed: -1, weak: -2 } : chosen.side === "sell" ? { good: -2, mixed: 0, weak: 2 } : chosen.side === "stay out" ? { good: -1, mixed: 0, weak: 2 } : { good: 1, mixed: 1, weak: -1 };
  const by = agrees[s.verdict];
  if (by) change(by, `${HEADLINE[s.verdict].toLowerCase()} ${by > 0 ? "back this up" : "pull the other way"}`);
  if (s.kind !== "quarter") change(-1, s.kind === "twelve" ? "only rolling 12-month figures, so a recent change is harder to see" : "only yearly figures, so they may be old");
  if (s.checks < 3) change(-2, "several figures are missing");
  if (s.cheap && chosen.side === "buy") change(-1, "the price looks unusually cheap, which can mean trouble");
  if (s.unknown) change(-2, "the site can't score this company properly");
  // Never 10, because nobody can be certain about a share.
  return { action: chosen.action, why: chosen.why, sure: Math.min(9, Math.max(2, sure)), more: more.map(cap), less: less.map(cap) };
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const sureness = (n: number) => (n >= 8 ? "Fairly sure" : n >= 5 ? "Some doubt" : "Not sure");
