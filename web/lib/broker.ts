import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { fromCode, identify, parseCash, parsePositions, type Position, samePrice } from "./broker-parse";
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
  throw new Failed(response.status === 401 ? "refused" : response.status === 403 ? "permission" : response.status === 429 ? "busy" : "unavailable");
}

type Account = { positions: Position[]; cash: number | null; at: string };
/** Trading 212 limits how often it can be asked, so a reply is shared for a minute. Failures aren't kept. */
const account = () => unstable_cache(async (): Promise<Account> => {
  const [positions, cash] = await Promise.all([view("positions").then(parsePositions), view("account/summary").then(parseCash).catch(() => null)]);
  return { positions, cash, at: new Date().toISOString() };
}, ["t212-1", String(Math.floor(Date.now() / 60_000))], { revalidate: 60 })();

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
  } catch (error) {
    const trouble = error instanceof Error && ["refused", "permission", "busy"].includes(error.message) ? (error.message as Trouble) : "unavailable";
    console.error("Trading 212 failed:", trouble);
    return { trouble };
  }
});

export const TROUBLE: Record<Trouble, string> = {
  refused: "Trading 212 refused the key. Check both settings in Vercel, or create a new key.",
  permission: "The Trading 212 key isn't allowed to view your portfolio. Create one with the portfolio and account data permissions.",
  busy: "Trading 212 is limiting requests. Try again in a minute.",
  unavailable: "Trading 212 didn't respond. Try again in a few minutes.",
};
