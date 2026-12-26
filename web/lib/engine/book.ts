import { z } from "zod";

/** The analyst's account book: what was spent, and every saved report. No network calls here, so the limits can be tested. */
export const SOURCES = ["Business", "Scores", "Measures", "Accounts", "Valuation", "Forecast", "Risks", "Events", "Rivals", "News"] as const;
const Point = z.object({ text: z.string(), source: z.enum(SOURCES) });
export const Reply = z.object({ answer: z.string().min(1), strengths: z.array(Point), concerns: z.array(Point), watch: z.array(Point), missing: z.string() });
export type Reply = z.infer<typeof Reply>;

export const MODES = {
  quick: { name: "Quick", model: "claude-haiku-5-5", input: 0.1, output: 0.5, most: 6000 },
  deep: { name: "Deep", model: "claude-opus-5-6", input: 4, output: 20, most: 8000 },
} as const; // prices are US dollars for a million tokens
export type Mode = keyof typeof MODES;

const Run = z.object({ id: z.string(), key: z.string(), at: z.string(), cost: z.number().nonnegative(), held: z.boolean() });
const Report = z.object({ id: z.string(), key: z.string(), at: z.string(), ticker: z.string(), name: z.string(), mode: z.enum(["quick", "deep"]), question: z.string(), reply: Reply, unmatched: z.array(z.string()), cost: z.number() });
export type AnalystReport = z.infer<typeof Report>;
export const Book = z.object({ version: z.literal(1), runs: z.array(Run), reports: z.array(Report) });
export type Book = z.infer<typeof Book>;
export const EMPTY: Book = { version: 1, runs: [], reports: [] };

export const PER_DAY = 20;
const KEEP = 60;
const MINUTES = 6; // longer than any request can take

export const costOf = (mode: Mode, input: number, output: number) => (input * MODES[mode].input + output * MODES[mode].output) / 1e6;
/** The most one request could cost. Counting a token for every two characters overstates it on purpose. */
export const mostFor = (mode: Mode, characters: number) => costOf(mode, characters / 2, MODES[mode].most);
export const spentIn = (book: Book, month: string) => book.runs.filter((r) => r.at.startsWith(month)).reduce((sum, r) => sum + r.cost, 0);
/** The same question about the same company, ignoring capitals and spacing. */
export const keyFor = (ticker: string, mode: Mode, question: string) => `${ticker}|${mode}|${question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`;
export const savedFor = (book: Book, key: string) => book.reports.find((r) => r.key === key) ?? null;

export class Refused extends Error {}

/** Sets the full possible cost aside before asking, so two requests at once can't pass the limit together. */
export function reserve(book: Book, run: { id: string; key: string; most: number }, limit: number, now: Date): Book {
  const at = now.toISOString();
  if (book.runs.some((r) => r.held && r.key === run.key && now.getTime() - Date.parse(r.at) < MINUTES * 60_000)) throw new Refused("That question is already being answered. Refresh this page in a minute.");
  if (book.runs.filter((r) => r.at.startsWith(at.slice(0, 10))).length >= PER_DAY) throw new Refused(`You've reached today's limit of ${PER_DAY} questions.`);
  if (spentIn(book, at.slice(0, 7)) + run.most > limit) throw new Refused("This could go over your monthly limit, so nothing was sent. Saved reports still open for free.");
  const recent = new Date(now.getTime() - 100 * 86_400_000).toISOString();
  return { ...book, runs: [...book.runs.filter((r) => r.at > recent), { id: run.id, key: run.key, at, cost: run.most, held: true }] };
}
/** Swaps the amount set aside for the real cost. Zero means nothing was charged. */
export const settle = (book: Book, id: string, cost: number, report?: AnalystReport): Book => ({
  ...book, runs: book.runs.map((r) => (r.id === id ? { ...r, cost, held: false } : r)),
  reports: report ? [report, ...book.reports.filter((r) => r.key !== report.key)].slice(0, KEEP) : book.reports,
});

const numbers = (text: string) => [...text.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => ({ raw: m[0], value: Number(m[0].replaceAll(",", "")), digits: m[0].split(".")[1]?.length ?? 0 }));
/** Figures in the reply that aren't in what was sent, allowing for rounding. Years and small counts are ignored. */
export function unmatched(reply: Reply, facts: string): string[] {
  const known = numbers(facts).map((n) => n.value);
  const text = [reply.answer, ...[...reply.strengths, ...reply.concerns, ...reply.watch].map((p) => p.text), reply.missing].join("\n");
  return [...new Set(numbers(text).filter(({ value, digits }) => {
    if (digits === 0 && (value <= 10 || (value >= 1990 && value <= 2060))) return false;
    return !known.some((k) => Math.abs(k - value) <= 0.5 / 10 ** digits + 1e-9);
  }).map((n) => n.raw))];
}
