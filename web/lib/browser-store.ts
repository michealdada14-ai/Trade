/** Small preferences kept in this browser only. Storage can be blocked, so nothing depends on it. */
const listeners = new Set<() => void>();
const memory = new Map<string, string>();

export function read(key: string): string | null {
  try { return localStorage.getItem(`longview:${key}`) ?? memory.get(key) ?? null; } catch { return memory.get(key) ?? null; }
}

export function write(key: string, value: string | null): void {
  if (value === null) memory.delete(key); else memory.set(key, value);
  try {
    if (value === null) localStorage.removeItem(`longview:${key}`); else localStorage.setItem(`longview:${key}`, value);
  } catch { /* kept in memory for this visit */ }
  listeners.forEach((tell) => tell());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function visits(raw: string | null): Record<string, number> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).filter((e): e is [string, number] => Number.isFinite(e[1]))) : {};
  } catch { return {}; }
}
