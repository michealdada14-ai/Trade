import { z } from "zod";
import { money } from "../format";
import type { Part } from "./part";
import { Mark, Result } from "./results";

/** Which price alerts to send, and when to stay quiet. No network calls here. */
export const NEAR = 0.03; // "almost there" means it needs to fall 3% or less
const RESET = 1.06; // once it's this far above the price again, a later fall is news
const REPEAT_DAYS = 90;

export type Candidate = {
  ticker: string; name: string; currency: string | null; price: number;
  limit: number; // the price to pay, or less
  kind: "own" | "watch" | "idea" | "target"; // `target` is a price you set yourself
  answer: string; cheap?: boolean;
};
export type Alert = { key: string; title: string; body: string; href: string; quiet?: boolean }; // quiet ones are listed on the site but never sent to your phone

const Level = z.enum(["near", "met", "review", "trim", "sell"]);
const Sent = z.record(z.string(), z.object({ level: Level, date: z.string() }));
export type Sent = z.infer<typeof Sent>;
export const Device = z.object({ endpoint: z.string().max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }), name: z.string().max(60), added: z.string() });
export type Device = z.infer<typeof Device>;
export const AlertBook = z.object({
  keys: z.object({ publicKey: z.string(), privateKey: z.string() }).optional(), devices: z.array(Device), sent: Sent,
  log: z.array(z.object({ title: z.string(), body: z.string(), href: z.string(), at: z.string() })),
  ideas: z.array(z.object({ ticker: z.string(), limit: z.number() })), found: z.string().optional(),
  marks: z.record(z.string(), Mark).optional(), results: z.array(Result).optional(), month: z.string().optional(), // the last month a check-in was sent for, or started from
  last: z.object({ at: z.string(), checked: z.number(), failed: z.number(), run: z.string().optional(), closest: z.array(z.object({ ticker: z.string(), name: z.string(), price: z.number(), limit: z.number(), currency: z.string().nullable() })) }).optional(),
});
export type AlertBook = z.infer<typeof AlertBook>;
export const NO_ALERTS: AlertBook = { devices: [], sent: {}, log: [], ideas: [] };

/** Notifications can only go to the companies that run phones and browsers, never to an address somebody made up. */
const SERVICES = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
export function isPushService(endpoint: string): boolean {
  try { const url = new URL(endpoint); return url.protocol === "https:" && !url.port && !url.username && SERVICES.test(url.hostname); } catch { return false; }
}

export const levelOf = (price: number, limit: number) => (price <= limit ? "met" as const : 1 - limit / price <= NEAR ? "near" as const : null);

function word(c: Candidate, level: "near" | "met"): Omit<Alert, "key"> {
  const now = money(c.price, c.currency);
  const wanted = money(c.limit, c.currency);
  const href = `/analyse/${c.ticker}`;
  const gap = `It needs to fall about ${Math.max(0.1, (1 - c.limit / c.price) * 100).toFixed(1)}% more.`;
  const odd = c.cheap ? " It looks unusually cheap, which often means there's a problem, so find out why." : "";
  if (c.kind === "target") return level === "met" ? { title: `${c.name} has reached your price`, body: `It's ${now}, and you wanted ${wanted} or less. The site's answer: ${c.answer}. Check why it's this cheap.`, href } : { title: `${c.name} is almost at your price`, body: `It's ${now}, and you wanted ${wanted}. ${gap}`, href };
  if (level === "near") return { title: `${c.name} is almost at the recommended price`, body: `It's ${now}, and the recommended price is ${wanted}. ${gap}${c.kind === "idea" ? " You don't own it." : ""}`, href };
  if (c.kind === "idea") return { title: `New find: ${c.name}`, body: `It passes every check at ${now}. Recommended price: ${wanted} or less.${odd || " Read its risks before you decide."}`, href };
  return { title: `${c.name} is at the recommended price`, body: `It's ${now}, and the recommended price is ${wanted} or less. The site's answer: ${c.answer}.${odd || " Check why it's this cheap first."}`, href };
}

/** One alert when it gets close, one when it gets there, then nothing until it has moved away and come back. */
export function decide(list: Candidate[], sent: Sent, today: string): { alerts: Alert[]; sent: Sent } {
  const old = new Date(Date.parse(today) - REPEAT_DAYS * 86_400_000).toISOString().slice(0, 10);
  const next: Sent = Object.fromEntries(Object.entries(sent).filter(([, s]) => s.date > old));
  const alerts: Alert[] = [];
  for (const c of list) {
    if (!(c.price > 0) || !(c.limit > 0)) continue;
    const key = `${c.kind === "target" ? "target" : "price"}:${c.ticker}`;
    const level = levelOf(c.price, c.limit);
    if (c.price > c.limit * RESET) delete next[key];
    if (!level || next[key]?.level === "met" || next[key]?.level === level) continue;
    next[key] = { level, date: today };
    alerts.push({ key, ...word(c, level), ...(c.kind === "idea" && { quiet: true }) });
  }
  return { alerts, sent: next };
}

const RANK = ["review", "trim", "sell"];
const TRIM_FROM = 0.1; // a little over the limit shows on the site, but isn't worth a message
/** Something you own that it may be time to part with. One alert each, and another only if it gets more serious or three months pass. */
export function decideParts(list: { ticker: string; weight: number; part: Part }[], sent: Sent, today: string): { alerts: Alert[]; sent: Sent } {
  const next: Sent = { ...sent };
  const alerts = list.flatMap(({ ticker, weight, part }): Alert[] => {
    const key = `part:${ticker}`;
    if (part.level === "trim" && weight < TRIM_FROM) return [];
    if (RANK.indexOf(next[key]?.level ?? "") >= RANK.indexOf(part.level)) return [];
    next[key] = { level: part.level, date: today };
    return [{ key, title: part.title, body: `${part.alert} Tap to see why, and where the money could go instead.`, href: "/suggestions#part" }];
  });
  return { alerts, sent: next };
}

/** A few alerts go one by one. More than three become a single message, so your phone isn't flooded. */
export const bundle = (alerts: Alert[]): Alert[] => (alerts.length <= 3 ? alerts : [{ key: "many", title: `${alerts.length} alerts`, body: alerts.map((a) => a.title).join(". ").slice(0, 300), href: "/alerts" }]);
