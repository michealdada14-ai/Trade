import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { fromCode, identify, type Page, parseCash, parseDividends, parseMovements, parsePositions, parseTrades, type Position, samePrice } from "./broker-parse";
import { data } from "./data";
import { byId } from "./data/yahoo";

/**
 * Reads your Trading 212 account. It only ever asks to view: there is no code here that can place, change or cancel an order.
 * On a computer, T212_URL can point to a stand-in for testing.
 */
const HOST = (process.env.VERCEL ? undefined : process.env.T212_URL) ?? "https://live.trading212.com";
const keys = () => ({ key: process.env.T212_API_KEY?.trim(), secret: process.env.T212_API_SECRET?.trim() });
export const isLinked = () => { const { key, secret } = keys(); return Boolean(key && secret); };

export type Trouble = "refused" | "permission" | "busy" | "unavailable";
class Failed extends Error { constructor(readonly trouble: Trouble) { super(trouble); } }

async function view(path: string): Promise<unknown> {
  const { key, secret } = keys();
  const response = await fetch(`${HOST}/api/v0/equity/${path}`, {
    method: "GET", headers: { authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` }, cache: "no-store", signal: AbortSignal.timeout(8_000),
  }).catch(() => { throw new Failed("unavailable"); });
  if (response.ok) return response.json();
  console.error(`Trading 212 replied ${response.status} to ${path.split("?")[0]}`);
  throw new Failed(response.status === 401 ? "refused" : response.status === 403 ? "permission" : response.status === 429 ? "busy" : "unavailable");
}

type Account = { positions: Position[]; cash: number | null; at: string };
/** Trading 212 limits how often it can be asked, so a reply is shared for a minute. Failures aren't kept. */
const saved = () => unstable_cache(async (): Promise<Account> => {
  const [positions, cash] = await Promise.all([view("positions").then(parsePositions), view("account/summary").then(parseCash).catch((error) => { if (error instanceof Failed && error.trouble === "busy") throw error; return null; })]);
  return { positions, cash, at: new Date().toISOString() };
}, ["t212-2", String(Math.floor(Date.now() / 60_000))], { revalidate: 60 })();

/** Pages opened together share one request. If another server just asked, waiting a moment usually finds its reply saved. */
let asking: { minute: number; reply: Promise<Account> } | null = null;
function account(): Promise<Account> {
  const minute = Math.floor(Date.now() / 60_000);
  if (asking?.minute === minute) return asking.reply;
  const mine = { minute, reply: patiently() };
  asking = mine;
  mine.reply.catch(() => { if (asking === mine) asking = null; });
  return mine.reply;
}
async function patiently(): Promise<Account> {
  for (const wait of [1_500, 4_000]) {
    try { return await saved(); } catch (error) {
      if (!(error instanceof Error && error.message === "busy")) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return saved();
}

async function tickerFor(p: Position): Promise<string | null> {
  const guess = fromCode(p.code);
  const [listed, quote] = await Promise.all([p.isin ? byId(p.isin).catch(() => []) : [], data.quote(guess).catch(() => null)]);
  return identify(guess, listed, samePrice(quote?.price ?? null, p));
}

export type Live = { trouble: null; positions: (Position & { ticker: string | null })[]; cash: number | null; at: string } | { trouble: Trouble };
/** null when Trading 212 isn't linked. */
export const loadBroker = cache(async (): Promise<Live | null> => {
  if (!isLinked()) return null;
  try {
    const { positions, cash, at } = await account();
    return { trouble: null, cash, at, positions: await Promise.all(positions.map(async (p) => ({ ...p, ticker: await tickerFor(p) }))) };
  } catch (error) { return { trouble: why(error, "holdings") }; }
});

/** The cache can turn errors into plain ones, so the reason travels in the message. */
function why(error: unknown, asked: string): Trouble {
  const trouble = error instanceof Error && ["refused", "permission", "busy"].includes(error.message) ? (error.message as Trouble) : "unavailable";
  console.error(`Trading 212 ${asked} failed:`, trouble);
  return trouble;
}

/** `more` means there are older lines than these. */
export type History<T> = { trouble: Trouble } | { trouble: null; items: T[]; unread: number; more: boolean };
const PAGES = 10; // of 50 lines. Trading 212 allows 20 requests a minute for each kind.

/** Shared for an hour. Trades from the last hour can be missing, but your holdings are always current. */
const past = <T,>(path: string, parse: (json: unknown) => Page<T>) => cache(async (): Promise<History<T>> => {
  const load = unstable_cache(async () => {
    const items: T[] = [];
    let unread = 0;
    let next: string | null = null;
    for (let i = 0; i < PAGES; i++) {
      let read: Page<T>;
      try { read = parse(await view(`history/${path}?limit=50${next ? `&${next}` : ""}`)); } catch (error) {
        if (!next) throw error;
        console.error(`Trading 212 ${path} stopped at page ${i + 1}`);
        break; // what has loaded is still right, and `more` says there are older lines
      }
      items.push(...read.items);
      unread += read.unread;
      if (!read.next || read.next === next) { next = null; break; }
      next = read.next;
    }
    return { items, unread, more: next !== null };
  }, ["t212-history-2", path, String(Math.floor(Date.now() / 3_600_000))], { revalidate: 3600 });
  try { return { trouble: null, ...(await load()) }; } catch (error) { return { trouble: why(error, path) }; }
});
export const loadTrades = past("orders", parseTrades);
export const loadDividends = past("dividends", parseDividends);
export const loadMovements = past("transactions", parseMovements);

export const TROUBLE: Record<Trouble, string> = {
  refused: "Trading 212 refused the key. Check both settings in Vercel, or create a new key.",
  permission: "The Trading 212 key isn't allowed to view your portfolio. Create one with the portfolio and account data permissions.",
  busy: "Trading 212 is limiting requests. Try again in a minute.",
  unavailable: "Trading 212 didn't respond. Try again in a few minutes.",
};
