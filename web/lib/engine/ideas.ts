import { MAX_COMPANY } from "../portfolio";

/** Suggestions from fixed rules, using the two scores, the suggested price and how much you already own. */
export type Facts = {
  name: string; ticker: string; quality: number | null; attractiveness: number | null; serious: number;
  price: number; entry: number | null; // in the share's own currency
};
export type Idea = { label: "Consider more" | "Consider" | "Wait for a lower price" | "Rethink" | "Above your limit" | "Keep watching" | "Not enough data"; why: string; room: number | null };

const GOOD = 55;
const WEAK = 40;

/** `weight` counts shares held through funds too. `total` is your portfolio in pounds. `room` is how much more would still be within your limit for one company. */
export function suggest(f: Facts, weight: number, total: number): Idea {
  const spare = Math.max(0, (MAX_COMPANY - weight) * total);
  const share = `${(weight * 100).toFixed(1)}%`;
  const owned = weight > 0;
  const warned = f.serious ? ` It also has ${f.serious} serious ${f.serious === 1 ? "warning" : "warnings"}.` : "";
  if (f.quality === null || f.attractiveness === null) {
    return weight > MAX_COMPANY ? { label: "Above your limit", why: `It's ${share} of your portfolio, and there isn't enough data to score it.${warned}`, room: null }
      : { label: "Not enough data", why: `One of its scores is missing, so there's no suggestion.${warned}`, room: null };
  }
  if (f.quality < WEAK && f.attractiveness < WEAK) return { label: "Rethink", why: `It scores weak as a business and at today's price${weight > MAX_COMPANY ? `, and it's ${share} of your portfolio` : ""}. Check that your reason for owning it still holds before adding more.${warned}`, room: null };
  if (weight > MAX_COMPANY) return { label: "Above your limit", why: `It's ${share} of your portfolio, counting your funds. The guide is ${MAX_COMPANY * 100}% or less, so avoid adding more.${warned}`, room: null };
  if (f.quality < GOOD) return { label: "Keep watching", why: `The business doesn't score well enough to suggest buying${owned ? " more" : ""}.${warned}`, room: null };
  if (f.serious) return { label: "Keep watching", why: `The business scores well, but it has ${f.serious} serious ${f.serious === 1 ? "warning" : "warnings"}. Read ${f.serious === 1 ? "it" : "them"} on its Risks page first.`, room: null };
  if (f.entry === null) return { label: "Keep watching", why: "It's a good business, but there's no fair value to compare the price with.", room: null };
  if (f.price > f.entry) return { label: "Wait for a lower price", why: `It's a good business, but the price would need to fall about ${Math.ceil((1 - f.entry / f.price) * 100)}% to reach the suggested entry.`, room: null };
  if (f.attractiveness < GOOD) return { label: "Wait for a lower price", why: "It's a good business and below the suggested entry, but it doesn't score well enough on expected returns and risk.", room: null };
  return { label: owned ? "Consider more" : "Consider", why: `It scores well as a business and at today's price.${owned ? ` It's ${share} of your portfolio, counting your funds.` : ""}`, room: spare };
}

const ORDER: Idea["label"][] = ["Rethink", "Above your limit", "Consider more", "Consider", "Wait for a lower price", "Keep watching", "Not enough data"];
export const byUrgency = (a: Idea, b: Idea) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label);
