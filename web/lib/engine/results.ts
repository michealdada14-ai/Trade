import { z } from "zod";
import type { Report } from "../report";

/** What a company looked like at its last results, so the next ones can be compared with it. */
export const Mark = z.object({ quarter: z.string(), end: z.string(), quality: z.number().nullable(), serious: z.array(z.string()), watch: z.array(z.string()) });
export type Mark = z.infer<typeof Mark>;
export const Result = z.object({ ticker: z.string(), name: z.string(), date: z.string(), verdict: z.enum(["better", "steady", "worse"]), lines: z.array(z.string()) });
export type Result = z.infer<typeof Result>;

export const markOf = ({ company, years, quality, risks }: Report): Mark => {
  const titles = (level: string) => risks.filter((r) => r.level === level).map((r) => r.title);
  return { quarter: company.snapshot?.origin.updated ?? "", end: years.at(-1)?.end ?? "", quality: quality.total, serious: titles("serious"), watch: titles("watch") };
};

/** Only later figures count, so a source that briefly shows old ones can't set this off. */
export const isNewer = (before: Mark, now: Mark) => now.quarter > before.quarter || now.end > before.end;

const NOTABLE = 5; // points
export function compare(before: Mark, now: Mark, growth: number | null): Pick<Result, "verdict" | "lines"> {
  const old = [...before.serious, ...before.watch];
  const all = [...now.serious, ...now.watch];
  const worse = now.serious.filter((t) => !before.serious.includes(t));
  const added = now.watch.filter((t) => !old.includes(t));
  const cleared = old.filter((t) => !all.includes(t));
  const moved = before.quality === null || now.quality === null ? 0 : now.quality - before.quality;
  const lines = [
    growth === null ? "" : `Sales in the latest period were ${growth < 0 ? "down" : "up"} ${Math.abs(growth * 100).toFixed(1)}% on a year earlier.`,
    before.quality === null || now.quality === null ? "" : moved === 0 ? `Its business score is still ${now.quality} out of 100.` : `Its business score went from ${before.quality} to ${now.quality} out of 100.`,
    worse.length ? `New serious ${worse.length === 1 ? "warning" : "warnings"}: ${worse.join("; ")}.` : "",
    added.length ? `New to watch: ${added.join("; ")}.` : "",
    cleared.length ? `Cleared: ${cleared.join("; ")}.` : "",
    worse.length || added.length || cleared.length ? "" : "Its warnings haven't changed.",
  ].filter(Boolean);
  const bad = worse.length > 0 || moved <= -NOTABLE;
  const good = moved >= NOTABLE || before.serious.some((t) => !now.serious.includes(t));
  return { verdict: bad ? "worse" : good ? "better" : "steady", lines };
}
export const VERDICT = { better: "looking better", steady: "much the same", worse: "looking worse" } as const;
export const MEANS = {
  better: "The business got stronger on these rules. That isn't a reason to buy by itself, so check the price too.",
  steady: "Nothing here changes the picture, good or bad. Whatever you thought of it before the results still stands.",
  worse: "Something got weaker. One poor set of results can be a blip, so read what changed before you decide anything.",
} as const;
