/** Slows down password guessing. Held in memory, so each server instance counts separately. */
const WINDOW = 15 * 60_000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; until: number }>();

export function isBlocked(visitor: string, now = Date.now()): boolean {
  const f = failures.get(visitor);
  return !!f && f.until > now && f.count >= MAX_FAILURES;
}

export function recordFailure(visitor: string, now = Date.now()): void {
  if (failures.size > 1000) for (const [k, f] of failures) if (f.until <= now) failures.delete(k);
  const f = failures.get(visitor);
  failures.set(visitor, f && f.until > now ? { ...f, count: f.count + 1 } : { count: 1, until: now + WINDOW });
}

export const clearFailures = (visitor: string) => failures.delete(visitor);
