import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { data } from "./data";
import { type AnalystReport, Book, costOf, EMPTY, keyFor, type Mode, MODES, mostFor, Refused, Reply, reserve, savedFor, settle, SOURCES, unmatched } from "./engine/book";
import { brief, forClaudeApp, RULES } from "./engine/brief";
import { loadEvents } from "./events";
import { loadReport } from "./report";
import { findRivals } from "./rivals";
import { canSave, storedFile } from "./store";

/** The only place that talks to Claude. It runs when you press Ask, never when a page loads. */
const key = () => process.env.ANTHROPIC_API_KEY?.trim();
/** Off without a key, or without storage, because the limit couldn't be kept. */
export const analystOn = () => Boolean(key()) && canSave();
/** US dollars a month. Anything that isn't a sensible number falls back to 1. */
export const monthlyLimit = () => { const n = Number(process.env.AI_MONTHLY_LIMIT || 1); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : 1; };

const file = storedFile("analyst.json", (text) => (text === null ? EMPTY : Book.parse(JSON.parse(text))));
export const readBook = cache(file.read);

const points = { type: "array", items: { type: "object", properties: { text: { type: "string" }, source: { type: "string", enum: [...SOURCES] } }, required: ["text", "source"], additionalProperties: false } };
const SCHEMA = {
  type: "object", properties: { answer: { type: "string" }, strengths: points, concerns: points, watch: points, missing: { type: "string" } },
  required: ["answer", "strengths", "concerns", "watch", "missing"], additionalProperties: false,
};

type Asked = { ticker: string; mode: Mode; question: string; again: boolean };

/** Loads everything the answer can use. */
async function gather(ticker: string) {
  const report = await loadReport(ticker).catch(() => { throw new Refused("The company's figures didn't load, so nothing was sent. Try again in a moment."); });
  if (!report) throw new Refused(`There are no company accounts for ${ticker}. Funds can't be analysed here.`);
  // The price service sometimes leaves out a company's details. An answer without them isn't worth having.
  if (!report.company.snapshot) throw new Refused("Some of the company's key figures didn't load, so nothing was sent or charged. Try again in a moment.");
  const [rivals, news, events] = await Promise.all([
    findRivals(report.company).then((list) => Promise.all(list.slice(0, 3).map((t) => loadReport(t).catch(() => null)))).then((all) => all.filter((r) => r !== null), () => []), data.news(ticker, report.company.name).catch(() => []),
    loadEvents([report.company]).then((all) => all[0]?.events ?? [], () => []),
  ]);
  return { report, facts: brief(report, rivals, news, events) };
}

/** The same question and figures, for you to paste into your own Claude app. Nothing is sent to Claude from here. */
export const prepare = async (ticker: string, question: string) => forClaudeApp((await gather(ticker)).facts, question);

/** Returns the report's id. Throws `Refused` with a message for you when it can't. */
export async function ask({ ticker, mode, question, again }: Asked): Promise<string> {
  if (!analystOn()) throw new Refused("The analyst isn't switched on.");
  const reportKey = keyFor(ticker, mode, question);
  const saved = savedFor(await file.read(), reportKey);
  if (saved && !again) return saved.id;

  const { report, facts } = await gather(ticker);
  const message = `<facts>\n${facts}\n</facts>\n\nQuestion: ${question}`;
  const id = randomUUID();
  await file.change((book) => reserve(book, { id, key: reportKey, most: mostFor(mode, RULES.length + message.length + 2000) }, monthlyLimit(), new Date()));

  const { model, most } = MODES[mode];
  let response: Anthropic.Message;
  try {
    // No automatic retries: each one could be charged. A refusal isn't passed to another model for the same reason.
    response = await new Anthropic({ apiKey: key(), maxRetries: 0, timeout: 240_000 }).messages.create({
      model, max_tokens: most, system: RULES, messages: [{ role: "user", content: message }],
      thinking: { type: "adaptive" }, output_config: { effort: mode === "deep" ? "medium" : "low", format: { type: "json_schema", schema: SCHEMA } },
    });
  } catch (error) {
    const status = error instanceof Anthropic.APIError ? error.status : undefined;
    console.error("Claude failed:", status ?? "no reply");
    // With an error code nothing was charged. Without one it might have been, so the full amount stays counted.
    if (status) await file.change((book) => settle(book, id, 0));
    throw new Refused(failure(status, error instanceof Error ? error.message : ""));
  }

  const cost = costOf(mode, response.usage.input_tokens + (response.usage.cache_creation_input_tokens ?? 0) + (response.usage.cache_read_input_tokens ?? 0), response.usage.output_tokens);
  const reply = response.stop_reason === "end_turn" ? read(response) : null;
  if (!reply) {
    console.error("Claude gave no usable answer:", response.stop_reason);
    await file.change((book) => settle(book, id, cost));
    throw new Refused(response.stop_reason === "refusal" ? "Claude declined to answer that question. Try wording it differently." : "Claude's answer was incomplete, so it wasn't saved. You can try again.");
  }
  const done: AnalystReport = { id, key: reportKey, at: new Date().toISOString(), ticker: report.company.ticker, name: report.company.name, mode, question, reply, unmatched: unmatched(reply, facts + question), cost };
  await file.change((book) => settle(book, id, cost, done));
  return id;
}

function read(response: Anthropic.Message): Reply | null {
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  try { return Reply.parse(JSON.parse(text)); } catch { return null; }
}

function failure(status: number | undefined, message: string): string {
  if (!status) return "Claude didn't reply in time. The most it could have cost has been counted, to be safe.";
  if (status === 402 || /credit balance/i.test(message)) return "Your Claude account is out of credit, so nothing was charged. Use the top-up link on this page to add some.";
  if (status === 401 || status === 403) return "Claude refused the key. Check ANTHROPIC_API_KEY in Vercel, or create a new one.";
  if (status === 429 || status === 529) return "Claude is busy or limiting requests. Nothing was charged. Try again in a minute.";
  return "Claude couldn't answer that. Nothing was charged. Try again in a moment.";
}
