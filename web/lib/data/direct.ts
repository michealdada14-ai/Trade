import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/** The background search reads hundreds of companies a day that nobody opens. Inside this, replies are kept only until it finishes, so they don't use up the site's saved-page allowance. */
const memory = new AsyncLocalStorage<Map<string, Promise<unknown>>>();
export const withoutSaving = <T>(run: () => Promise<T>): Promise<T> => memory.run(new Map(), run);
export function once<T>(key: string, run: () => Promise<T>): Promise<T> | null {
  const kept = memory.getStore();
  if (!kept) return null;
  const reply = (kept.get(key) as Promise<T> | undefined) ?? run();
  kept.set(key, reply);
  return reply;
}
