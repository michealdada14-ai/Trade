import "server-only";
import { data } from "./data";
import { isDue } from "./engine/reasons";
import type { Note } from "./portfolio";
import { readReasons } from "./reasons";
import { canSave, readSaved } from "./store";

type Company = { ticker: string; name: string };
export type Coming = Company & { date: string; estimate: boolean };

/** When companies you own or watch next report their results, soonest first. */
export async function comingUp(owned: Company[]): Promise<Coming[]> {
  const today = new Date().toISOString().slice(0, 10);
  const { state } = await readSaved();
  const watched = state.watchlist.filter((w) => !owned.some((o) => o.ticker === w.ticker)).slice(0, 20);
  const all = await Promise.all([...owned, ...watched].map(async (c) => {
    const results = (await data.details(c.ticker).catch(() => null))?.results;
    if (!results || results.date < today) return null;
    return { ticker: c.ticker, name: "name" in c ? c.name : ((await data.quote(c.ticker).catch(() => null))?.name ?? c.ticker), ...results };
  }));
  return all.filter((c) => c !== null).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
}

/** Reminders about the reasons you've written, or haven't. */
export async function reminders(owned: Company[]): Promise<Note[]> {
  if (!canSave()) return [];
  const list = await readReasons().then((r) => r.list, () => null);
  if (!list) return [];
  const today = new Date().toISOString().slice(0, 10);
  const none = owned.filter((o) => !list.some((r) => r.ticker === o.ticker));
  return [
    ...list.filter((r) => isDue(r, today)).map((r) => ({ title: `Check your reasons for ${r.name}`, detail: "It's been six months since you last read them.", href: `/reasons#${r.ticker}` })),
    ...(none.length ? [{ title: "Write down why you own your shares", detail: `Nothing saved yet for ${none.map((n) => n.name).join(", ")}. It takes a minute each, and helps most when prices fall.`, href: "/reasons" }] : []),
  ];
}
