import { z } from "zod";

/** The background search for things worth buying. No network calls here. */
export const EACH_RUN = 20; // companies scored an hour
const RECHECK = 5; // finds looked at again each time, oldest first
const MOST = 60;

/** For judging risk: size in dollars, the worst fall in up to 5 years, how long its price history is, things to watch, and last year's dividends as a share of the price. */
const About = z.object({ size: z.number().nullable(), fall: z.number().nullable(), years: z.number(), warnings: z.number(), pays: z.number() });
export const Find = z.object({ ticker: z.string(), name: z.string(), currency: z.string().nullable(), price: z.number(), limit: z.number(), rating: z.number(), cheap: z.boolean(), cycles: z.boolean().optional(), facts: About.optional(), since: z.string(), at: z.string() });
export type Find = z.infer<typeof Find>;
export const KINDS = ["world", "developed", "us", "europe", "uk", "japan", "emerging", "small"] as const;
export type FundKind = (typeof KINDS)[number];
export const Fund = z.object({ ticker: z.string(), name: z.string(), kind: z.enum(KINDS), fee: z.number().nullable(), size: z.number(), since: z.number() });
export type Fund = z.infer<typeof Fund>;
export const Search = z.object({
  queue: z.array(z.string()), total: z.number(), started: z.string().optional(), laps: z.number(), finds: z.array(Find), funds: z.array(Fund), fundsOn: z.string().optional(),
  last: z.object({ at: z.string(), run: z.string().optional(), checked: z.number(), failed: z.number() }).optional(),
});
export type Search = z.infer<typeof Search>;
export const NO_SEARCH: Search = { queue: [], total: 0, laps: 0, finds: [], funds: [] };

/** One from each market in turn, so neither waits for the other to finish. */
export function interleave(lists: string[][]): string[] {
  const longest = Math.max(0, ...lists.map((l) => l.length));
  return [...new Set(Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat())];
}

export function nextUp(s: Search): string[] {
  const old = s.finds.filter((f) => !f.facts).slice(0, EACH_RUN); // saved before risk was noted, so these catch up first
  const again = s.finds.filter((f) => f.facts).sort((a, b) => a.at.localeCompare(b.at)).slice(0, RECHECK);
  return [...new Set([...s.queue.slice(0, EACH_RUN), ...[...old, ...again].map((f) => f.ticker)])];
}

/** `null` means it was checked and isn't a buy. A company that didn't load keeps its old entry. */
export function record(s: Search, checked: { ticker: string; find: Omit<Find, "since" | "at"> | null }[], at: string): Search {
  const seen = new Set(checked.map((c) => c.ticker));
  const since = new Map(s.finds.map((f) => [f.ticker, f.since]));
  const fresh = checked.flatMap(({ find }) => (find ? [{ ...find, since: since.get(find.ticker) ?? at, at }] : []));
  return { ...s, finds: [...s.finds.filter((f) => !seen.has(f.ticker)), ...fresh].sort((a, b) => b.rating - a.rating || a.price / a.limit - b.price / b.limit).slice(0, MOST) };
}

export type Listing = { ticker: string; name: string; currency: string; fee: number | null; size: number; since: number | null };
/** Anything that isn't a plain fund of a whole market: bets, bonds, single industries and special versions. */
const NOT_PLAIN = /hedged|short|inverse|leverag|\b[2-5]x\b|bond|gilt|treasury|corporate|liquidity|money market|overnight|commodit|gold|silver|oil|bitcoin|sector|technology|financials|health|energy|industrials|consumer|utilities|materials|property|real estate|infrastructure|artificial|robot|digital|dividend|aristocrat|momentum|quality|value|volatility|equal|factor|growth|esg|sri|social|select|ctb|pab|paris|climate|screened|sustainab|transition|islamic|shariah|enhanced|active|research|covered|income|premium|buffer|ex[- ]|china|asia|pacific|top 20|mega|defen[cs]e|swap/i;
const TYPES: [FundKind, RegExp][] = [
  ["small", /world small cap/i], ["world", /all[- ]world|all country world|\bacwi\b/i], ["developed", /(msci|developed|prime global|core).*world|developed markets/i], ["us", /s&p 500|\bmsci usa\b/i],
  ["emerging", /emerging|msci em\b/i], ["europe", /msci europe\b|developed europe|stoxx europe 600/i], ["uk", /ftse 100\b|ftse all[- ]share|\bmsci uk\b|ftse uk/i], ["japan", /msci japan|ftse japan|topix/i],
];
export const kindOf = (name: string): FundKind | null => (NOT_PLAIN.test(name) || (/small/i.test(name) && !/world small cap/i.test(name)) ? null : (TYPES.find(([, test]) => test.test(name))?.[0] ?? null));

const [BIG, OLD, FEE] = [1e9, 3, 0.35]; // pounds or dollars, years, percent a year
const PER_KIND = 2;
/** The cheapest plain funds of each market that are big, established and priced in pounds. One version of each fund. */
export function pickFunds(all: Listing[], year: number): Fund[] {
  const fit = all.flatMap((f): Fund[] => {
    const kind = kindOf(f.name);
    return kind && f.currency === "GBP" && f.size >= BIG && f.since !== null && year - f.since >= OLD && (f.fee === null || f.fee <= FEE) ? [{ ticker: f.ticker, name: f.name, kind, fee: f.fee, size: f.size, since: f.since }] : [];
  });
  const accumulates = (f: Fund) => (/acc/i.test(f.name) ? 0 : 1);
  return KINDS.flatMap((kind) => {
    const sorted = fit.filter((f) => f.kind === kind).sort((a, b) => (a.fee ?? 9) - (b.fee ?? 9) || b.size - a.size || accumulates(a) - accumulates(b));
    const seen = new Set<string>();
    return sorted.filter((f) => { const same = String(f.size); return !seen.has(same) && seen.add(same); }).slice(0, PER_KIND); // versions of one fund report the same total size
  });
}

export const FUNDS: Record<FundKind, { title: string; means: string }> = {
  world: { title: "The whole world", means: "Thousands of large companies in rich and developing countries. It's the simplest way to own a bit of everything." },
  developed: { title: "Developed countries", means: "Large companies in rich countries, mostly American. It leaves out places such as China and India." },
  us: { title: "The largest US companies", means: "A bet on America's biggest companies, with a lot in technology." },
  europe: { title: "Europe", means: "Large European companies, usually including the UK. It can balance a portfolio that's mostly American." },
  uk: { title: "The UK", means: "Mostly banks, oil, medicine and mining. It has little technology, so it behaves differently from US funds." },
  japan: { title: "Japan", means: "Japanese companies. A small addition for spreading your money, not a main holding." },
  emerging: { title: "Developing countries", means: "Places such as China, India and Taiwan. Prices swing more, so most people keep it small." },
  small: { title: "Smaller companies worldwide", means: "Companies too small for the main funds. They swing more and can lag for years." },
};
