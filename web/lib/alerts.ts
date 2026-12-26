import "server-only";
import { cache } from "react";
import { generateVAPIDKeys, sendNotification, WebPushError } from "web-push";
import { data } from "./data";
import { type Alert, AlertBook, bundle, type Candidate, decide, decideParts, type Device, NO_ALERTS } from "./engine/alerts";
import { callOf, ratingOf, suggest } from "./engine/ideas";
import { loadMine, loadWatched, partings, type Suggestion } from "./my-ideas";
import { newIdeas } from "./new-ideas";
import { factsOf, loadReport } from "./report";
import { canSave, readSaved, storedFile } from "./store";

const file = storedFile("alerts.json", (text) => (text === null ? NO_ALERTS : AlertBook.parse(JSON.parse(text))));
export const readAlerts = cache(file.read);

/** The key that proves notifications come from this site. It's made once and kept in private storage. */
export async function publicKey(): Promise<string> {
  const saved = (await file.read()).keys;
  if (saved) return saved.publicKey;
  const made = generateVAPIDKeys();
  await file.change((book) => (book.keys ? book : { ...book, keys: made }));
  return (await file.read()).keys?.publicKey ?? made.publicKey;
}

/** The first device starts afresh, so it hears about anything that's already at its price. */
export const addDevice = (device: Device) => file.change((b) => ({ ...b, sent: b.devices.length ? b.sent : {}, devices: [...b.devices.filter((d) => d.endpoint !== device.endpoint), device].slice(-10) }));
export const removeDevice = (endpoint: string) => file.change((b) => ({ ...b, devices: b.devices.filter((d) => d.endpoint !== endpoint) }));

/** Sends to every device. Returns how many it reached, and the devices that have since turned notifications off. */
export async function send(book: AlertBook, message: Omit<Alert, "key">, tag: string): Promise<{ reached: number; gone: string[] }> {
  const { keys } = book;
  if (!keys) return { reached: 0, gone: [] };
  const vapidDetails = { subject: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "example.com"}`, ...keys };
  const gone: string[] = [];
  const results = await Promise.all(book.devices.map((d) => sendNotification({ endpoint: d.endpoint, keys: d.keys }, JSON.stringify({ ...message, tag }), { vapidDetails, TTL: 86_400, urgency: "high", timeout: 10_000 }).then(() => true, (error: unknown) => {
    const status = error instanceof WebPushError ? error.statusCode : 0;
    if (status === 404 || status === 410) gone.push(d.endpoint);
    console.error("A notification failed:", status || "no reply");
    return false;
  })));
  return { reached: results.filter(Boolean).length, gone };
}

const asCandidate = ({ report, idea, held }: Suggestion, kind: Candidate["kind"]): Candidate[] => {
  const facts = factsOf(report);
  const call = callOf(idea, facts, Boolean(held));
  return call.price === null ? [] : [{ ticker: facts.ticker, name: facts.name, currency: facts.currency, price: facts.price, limit: call.price, kind, answer: `${call.answer}, ${ratingOf(call, facts, idea.label)}/10`, cheap: facts.cheap }];
};

/** What you own, what you watch, and the suggestions. The search for new companies is slow, so it runs once a day and those it finds are followed in between. */
async function gather(book: AlertBook, today: string) {
  const [{ state }, mine] = await Promise.all([readSaved(), loadMine()]);
  const owned = mine.holdings.map((h) => h.ticker);
  const watchlist = state.watchlist.filter((w) => !owned.includes(w.ticker));
  const watched = await loadWatched(owned, mine.weights, mine.total);
  const answers = new Map([...mine.mine, ...watched].map((s) => [s.report.company.ticker, callOf(s.idea, factsOf(s.report), Boolean(s.held)).answer]));
  const targets = await Promise.all(state.watchlist.filter((w) => w.target !== undefined).map(async (w): Promise<Candidate | null> => {
    const quote = await data.quote(w.ticker).catch(() => null);
    return quote && w.target ? { ticker: quote.ticker, name: quote.name, currency: quote.quotedIn, price: quote.price.value, limit: w.target, kind: "target", answer: answers.get(quote.ticker) ?? "Can't say" } : null;
  }));

  const skip = [...owned, ...state.watchlist.map((w) => w.ticker)];
  const judge = (report: Suggestion["report"]) => asCandidate({ report, idea: suggest(factsOf(report), mine.weights[report.company.ticker] ?? 0, mine.total) }, "idea");
  let ideas: Candidate[] = [];
  let found = book.found;
  const unread: AlertBook["ideas"] = []; // didn't load this time, so they're kept for the next check
  if (found !== today) {
    try {
      const [large, small] = [await newIdeas(skip, false), await newIdeas(skip, true)];
      ideas = [...large.reports, ...small.reports].flatMap(judge);
      found = today;
    } catch (error) { console.error("The search for new companies failed:", error instanceof Error ? error.message : "unknown"); }
  }
  if (found !== today || book.found === today) {
    ideas = (await Promise.all(book.ideas.filter((i) => !skip.includes(i.ticker)).map(async (idea) => {
      const { ticker, limit } = idea;
      const quote = await data.quote(ticker).catch(() => null);
      if (!quote) { unread.push(idea); return []; }
      if (quote.price.value > limit * 1.05) return [{ ticker, name: quote.name, currency: quote.quotedIn, price: quote.price.value, limit, kind: "idea" as const, answer: "" }];
      const report = await loadReport(ticker).catch(() => null); // close enough to matter, so it's scored again first
      if (report) return judge(report);
      unread.push(idea);
      return [];
    }))).flat();
  }
  const list = [...mine.mine.flatMap((s) => asCandidate(s, "own")), ...watched.flatMap((s) => asCandidate(s, "watch")), ...targets.filter((t) => t !== null), ...ideas];
  const failed = mine.missing + mine.skipped.length + (watchlist.length - watched.length) + targets.filter((t) => t === null).length;
  const parts = (await partings(mine.mine)).map(({ report, held, part }) => ({ ticker: report.company.ticker, weight: held?.weight ?? 0, part }));
  return { list, parts, ideas: [...ideas.map(({ ticker, limit }) => ({ ticker, limit })), ...unread], found, failed: failed + unread.length };
}

/** One background check. A repeat of the same run does nothing. */
export async function checkPrices(run?: string): Promise<{ checked: number; alerts: number; reached: number }> {
  if (!canSave()) return { checked: 0, alerts: 0, reached: 0 };
  const book = await file.read();
  if (run && book.last?.run === run) return { checked: 0, alerts: 0, reached: 0 };
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const { list, parts, ideas, found, failed } = await gather(book, today);
  const prices = decide(list, book.sent, today);
  const leaving = decideParts(parts, prices.sent, today);
  const [alerts, sent] = [[...leaving.alerts, ...prices.alerts], leaving.sent];
  const results = [];
  for (const message of bundle(alerts)) results.push(await send(book, { title: message.title, body: message.body, href: message.href }, message.key));
  const reached = results.reduce((sum, r) => sum + r.reached, 0);
  const gone = results.flatMap((r) => r.gone);
  // If you have a device but nothing got through, they count as unsent and the next check tries again.
  const lost = alerts.length > 0 && book.devices.length > gone.length && reached === 0;
  const closest = [...new Map(list.map((c) => [c.ticker, c])).values()].sort((a, b) => a.price / a.limit - b.price / b.limit).slice(0, 6).map(({ ticker, name, price, limit, currency }) => ({ ticker, name, price, limit, currency }));
  await file.change((b) => ({
    ...b, sent: lost ? b.sent : sent, found, devices: b.devices.filter((d) => !gone.includes(d.endpoint)),
    ideas: ideas.slice(0, 40),
    log: lost ? b.log : [...alerts.map(({ title, body, href }) => ({ title, body, href, at: now.toISOString() })), ...b.log].slice(0, 40),
    last: { at: now.toISOString(), checked: new Set(list.map((c) => c.ticker)).size, failed, run, closest },
  }));
  return { checked: list.length, alerts: alerts.length, reached };
}
