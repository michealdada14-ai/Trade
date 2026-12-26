import { MAX_COMPANY } from "../portfolio";
import type { Facts, Position } from "./ideas";

/** When to think about selling something you own. A fall in price is never a reason by itself, because good companies fall too. */
export type Part = { level: "sell" | "trim" | "review"; title: string; why: string; alert: string; means: string; amount: number | null }; // `amount` is in pounds

const WEAK = 40;
const GOOD = 55;
const DROP = 20; // points off the business score since you wrote down why you own it
const DEAR = 2; // times the estimated fair value

export function partWith(f: Facts, weight: number, total: number, position: Position, more: { fair?: number | null; qualityThen?: number | null } = {}): Part | null {
  const { quality: q, attractiveness: a, serious } = f;
  const size = `${(weight * 100).toFixed(1)}%`;
  const worth = position.quantity * f.price * position.pounds;
  const over = weight > MAX_COMPANY ? Math.min(worth, (weight - MAX_COMPANY) * total) : null;
  const warnings = `${serious} serious ${serious === 1 ? "warning" : "warnings"}`;
  if (q !== null && a !== null && q < WEAK && a < WEAK && serious >= 2) return {
    level: "sell", title: `Think about selling ${f.name}`, amount: null,
    why: `It scores ${q} out of 100 as a business and ${a} on price, and it has ${warnings}.${over === null ? "" : ` It's also ${size} of your portfolio.`}`,
    alert: `It scores ${q} out of 100 as a business and ${a} on price, and it has ${warnings}.`,
    means: "The rules find little here to support holding it for years. Forget what you paid and ask: if you had this money in cash today, would you buy this? If not, it could do more for you elsewhere.",
  };
  if (over !== null) return {
    level: "trim", title: `Think about selling some ${f.name}`, amount: over,
    why: `It's ${size} of your portfolio, counting your funds. The guide is ${MAX_COMPANY * 100}% or less.${serious ? ` It also has ${warnings}.` : ""}`,
    alert: "It's grown past your guide for one company.",
    means: "This is about spreading your risk, not a verdict on the company. You could also leave it alone and put new money into other things until it's a smaller part.",
  };
  const fallen = q !== null && more.qualityThen != null && more.qualityThen - q >= DROP;
  const dear = a !== null && a < WEAK && Boolean(more.fair) && f.price > (more.fair ?? Infinity) * DEAR;
  const why = q === null ? null
    : fallen ? `Its business score was ${more.qualityThen} when you wrote down your reasons, and it's ${q} now.`
    : q < WEAK ? `It scores only ${q} out of 100 as a business${serious ? `, with ${warnings}` : ""}.`
    : q < GOOD && serious >= 3 ? `It has ${warnings} and a middling business score of ${q}.`
    : dear ? "Its price is more than twice what it might be worth on a cautious estimate." : null;
  return why === null ? null : {
    level: "review", title: `Check you still want ${f.name}`, why, alert: why, amount: null,
    means: dear && !fallen && (q ?? 0) >= GOOD ? "A good company can stay expensive for years, so this isn't a reason to rush out. Decide what would make you sell." : "It isn't a clear sell, but the case for keeping it has weak spots. Read its warnings and decide whether your reason for owning it is still true.",
  };
}
const ORDER = ["sell", "trim", "review"];
export const byNeed = (a: Part, b: Part) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level);
