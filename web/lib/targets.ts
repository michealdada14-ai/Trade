import "server-only";
import { data } from "./data";
import { money } from "./format";
import type { Note } from "./portfolio";
import { readSaved } from "./store";

/** Watchlist companies now at or below the price you set. */
export async function targetsHit(): Promise<Note[]> {
  const { state } = await readSaved();
  const checked = await Promise.all(state.watchlist.map(async ({ ticker, target }) => {
    if (target === undefined) return null;
    const quote = await data.quote(ticker).catch(() => null);
    return quote && quote.price.value <= target
      ? { title: `${quote.name} has reached your price`, detail: `It's ${money(quote.price.value, quote.price.currency)}, and you wanted ${money(target, quote.price.currency)} or less. Check why it fell first.` } : null;
  }));
  return checked.filter((n) => n !== null);
}
