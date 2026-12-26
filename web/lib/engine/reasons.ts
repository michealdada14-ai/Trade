import { z } from "zod";
import { Ticker } from "../portfolio";

/** Why you own a share, written down before you can forget or change the story. Prices are in the share's own currency. */
const Then = z.object({ price: z.number().positive(), quality: z.number().nullable(), attractiveness: z.number().nullable() });
const Words = { why: z.string().trim().min(1).max(600), wrong: z.string().trim().min(1).max(600) };
export const Reason = z.object({
  ticker: Ticker, name: z.string(), quotedIn: z.string(), ...Words, written: z.string(), checked: z.string(), then: Then,
  before: z.array(z.object({ ...Words, until: z.string() })).max(10),
});
export type Reason = z.infer<typeof Reason>;
export const Reasons = z.object({ version: z.literal(1), list: z.array(Reason).max(200) });
export type Reasons = z.infer<typeof Reasons>;
export const NO_REASONS: Reasons = { version: 1, list: [] };

export const REVIEW_DAYS = 182;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
export const isDue = (r: Reason, today: string) => daysBetween(r.checked, today) >= REVIEW_DAYS;

/** Changing your reasons keeps the old ones, so you can see if the story keeps moving. The starting price and scores never change. */
export function write(s: Reasons, next: Omit<Reason, "before" | "checked">): Reasons {
  const old = s.list.find((r) => r.ticker === next.ticker);
  if (!old) return { ...s, list: [...s.list, { ...next, checked: next.written, before: [] }] };
  const same = old.why === next.why && old.wrong === next.wrong;
  const changed: Reason = { ...old, name: next.name, why: next.why, wrong: next.wrong, checked: next.written, before: same ? old.before : [{ why: old.why, wrong: old.wrong, until: next.written }, ...old.before].slice(0, 10) };
  return { ...s, list: s.list.map((r) => (r === old ? changed : r)) };
}
export const confirm = (s: Reasons, ticker: string, today: string): Reasons => ({ ...s, list: s.list.map((r) => (r.ticker === ticker ? { ...r, checked: today } : r)) });
export const forget = (s: Reasons, ticker: string): Reasons => ({ ...s, list: s.list.filter((r) => r.ticker !== ticker) });
