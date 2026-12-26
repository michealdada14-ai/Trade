import "server-only";
import type { DataProvider } from "./types";
import { yahoo } from "./yahoo";

/** The one place that chooses a data service. Swap it here and nothing else needs to change. */
export const data: DataProvider = yahoo;

/** Today's rate. */
export async function rate(from: string, to: string): Promise<number> {
  if (from === to) return 1;
  const value = (await data.exchange(from, to)).at(-1)?.value;
  if (!value) throw new Error(`No exchange rate from ${from} to ${to}`);
  return value;
}
