import type { Match } from "../data/types";

/** Matches what people type, such as "B&M", "bme b&m" or "M&S", against company names and tickers. */
const FILLER = new Set(["and", "the", "of", "plc", "group", "inc", "ltd", "limited", "holdings", "corp", "corporation", "co", "company"]);
const words = (text: string) => text.toLowerCase().normalize("NFKD").replace(/['’]s\b/g, "").replace(/[\u0300-\u036f'’.]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
const core = (text: string) => { const all = words(text); const kept = all.filter((w) => !FILLER.has(w)); return kept.length ? kept : all; };
const base = (ticker: string) => ticker.toLowerCase().replace(/\..*$/, "");

/** Higher is better, and 0 means no match. */
export function closeness(query: string, { ticker, name }: Pick<Match, "ticker" | "name">): number {
  const wanted = core(query);
  const short = base(ticker);
  if (!wanted.length) return 0;
  if (ticker.includes(".") && query.trim().toLowerCase() === ticker.toLowerCase()) return 6;
  if (wanted.length === 1 && wanted[0] === short) return 5;
  const parts = core(name);
  const joined = wanted.join("");
  // Single letters must be a whole word, or "B&M" would match every name with a B and an M.
  const fits = (w: string) => w === short || parts.some((p) => p === w || (w.length > 1 && (p.startsWith(w) || w === `${p}s`)));
  if (wanted.some((w) => w.length > 1) && parts.join("").startsWith(joined)) return 4;
  if (wanted.every(fits)) return wanted.includes(short) ? 4 : 3;
  if (query.includes("&") && wanted.every((w) => w.length === 1) && parts.map((p) => p[0]).join("") === joined) return 3; // M&S
  return joined.length > 3 && parts.join("").includes(joined) ? 1 : 0;
}

const MAIN = /^(LSE|London|NASDAQ|Nasdaq|NYSE|New York)/;
/** Best matches first, then the UK and US main markets before foreign copies of the same share. London wins a tie, because this site is for a UK investor. */
export function merge(query: string, listed: Match[], found: Match[], most = 15): Match[] {
  const uk = (m: Match) => (m.ticker.endsWith(".L") ? 0 : 1);
  const place = (m: Match) => (m.ticker.endsWith(".L") || MAIN.test(m.exchange) ? 0 : 1);
  const all = new Map<string, { m: Match; score: number }>();
  for (const m of listed) { const score = closeness(query, m); if (score) all.set(m.ticker, { m, score }); }
  for (const m of found) if (!all.has(m.ticker)) all.set(m.ticker, { m, score: closeness(query, m) });
  return [...all.values()].sort((a, b) => place(a.m) - place(b.m) || b.score - a.score || uk(a.m) - uk(b.m)).slice(0, most).map((x) => x.m);
}
