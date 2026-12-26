import "server-only";
import { after } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { data } from "./data";
import { CHECKED, combine, fromHeadlines, type Happening, keep } from "./engine/events";
import type { Note } from "./portfolio";
import { canSave, storedFile } from "./store";

const Kept = z.record(z.string(), z.array(z.object({ date: z.string(), topic: z.enum(["politics", "leadership", "legal", "company"]), title: z.string(), means: z.string(), source: z.string(), url: z.string().startsWith("https://"), from: z.enum(["headline", "official", "checked"]) })));
type Book = Record<string, Happening[]>;
const file = storedFile("events.json", (text): Book => (text === null ? {} : Kept.parse(JSON.parse(text))));
const readKept = cache(() => file.read().catch(() => null));
type Named = { ticker: string; name: string };

/** Politics, people and legal events for some companies. `failed` counts sources that didn't load, so a gap never looks like good news. */
export async function loadEvents(companies: Named[]) {
  const today = new Date().toISOString().slice(0, 10);
  const kept = await readKept();
  const found = await Promise.all(companies.map(async (c) => {
    const [stories, notices] = await Promise.all([data.news(c.ticker, c.name).catch(() => null), data.notices(c.ticker).catch(() => null)]);
    const fresh = stories ? fromHeadlines(stories.filter((s) => s.named)) : [];
    const old = kept?.[c.ticker] ?? [];
    return { ...c, fresh, failed: Number(!stories) + Number(notices === null), covered: notices !== "none", events: combine(CHECKED[c.ticker] ?? [], Array.isArray(notices) ? notices : [], keep(old, fresh, today)) };
  }));
  const update = (all: Book): Book => found.reduce((book, f) => { const old = book[f.ticker] ?? []; const now = keep(old, f.fresh, today); return now === old ? book : { ...book, [f.ticker]: now }; }, all);
  if (canSave() && kept && update(kept) !== kept) after(() => file.change(update).catch((e) => console.error("Events didn't save:", e instanceof Error ? e.message.slice(0, 200) : "unknown")));
  return found;
}

/** The main official event at each company you own, if it happened in the last 45 days. */
export async function eventNotes(owned: Named[]): Promise<Note[]> {
  const since = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10);
  return (await loadEvents(owned)).flatMap((c) => {
    const recent = c.events.filter((e) => e.from !== "headline" && e.big && e.date >= since);
    const event = recent.find((e) => e.from === "checked") ?? recent[0]; // one that says what happened is more use than a bare notice
    return event ? [{ title: `${c.name}: ${event.title}`, detail: event.means, href: `/analyse/${c.ticker}/events` }] : [];
  });
}
