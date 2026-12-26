import { money } from "../format";
import { type Holding, MAX_COMPANY } from "../portfolio";

/** Suggestions from fixed rules, using the two scores, the suggested price and how much you already own. */
export type Facts = {
  name: string; ticker: string; quality: number | null; attractiveness: number | null; serious: number;
  price: number; entry: number | null; currency: string | null; // prices are in the share's own currency
};
export type Idea = { label: "Consider more" | "Consider" | "Hold" | "Don't add yet" | "Wait for a lower price" | "Rethink" | "Above your limit" | "Keep watching" | "Not enough data"; why: string; room: number | null };

const GOOD = 55;
const WEAK = 40;

/** Shares you hold directly. `paid` is your average in the share's own currency, and `pounds` is what one unit of that currency is worth. */
export type Position = { quantity: number; paid: number | null; pounds: number; gain: number | null };

/** Trading 212 gives your exact average. Without it, the average is worked back from the total you paid, at today's exchange rate. */
export function positionOf(h: Holding): Position | null {
  if (h.value === null || !h.each || !(h.quantity > 0) || !(h.each.price > 0) || !(h.value > 0)) return null;
  const pounds = h.value / h.quantity / h.each.price;
  return { quantity: h.quantity, pounds, paid: h.each.paid ?? (h.cost ? h.cost / h.quantity / pounds : null), gain: h.cost ? h.value / h.cost - 1 : null };
}

/** Your new average after putting `amount` pounds in at `price`. Fees and the currency charge aren't counted. */
export function averageAfter(p: Position, amount: number, price: number): number | null {
  if (p.paid === null || !(price > 0) || !(amount >= 0)) return null;
  const bought = amount / p.pounds / price;
  return (p.quantity * p.paid + bought * price) / (p.quantity + bought);
}

/** `weight` counts shares held through funds too. `total` is your portfolio in pounds. `room` is how much more would still be within your limit for one company. */
export function suggest(f: Facts, weight: number, total: number, position: Position | null = null): Idea {
  const spare = Math.max(0, (MAX_COMPANY - weight) * total);
  const share = `${(weight * 100).toFixed(1)}%`;
  const paid = position?.paid ?? null;
  const below = paid !== null && f.price < paid;
  const warned = f.serious ? ` It also has ${f.serious} serious ${f.serious === 1 ? "warning" : "warnings"}.` : "";
  const them = f.serious === 1 ? "it" : "them";
  // A lower average feels like progress, but it only helps if the company recovers.
  const lower = below ? " Buying more would lower your average, but that only helps if the business recovers." : "";
  if (f.quality === null || f.attractiveness === null) {
    return weight > MAX_COMPANY ? { label: "Above your limit", why: `It's ${share} of your portfolio, and there isn't enough data to score it.${warned}`, room: null }
      : { label: "Not enough data", why: `One of its scores is missing, so there's no suggestion.${warned}`, room: null };
  }
  if (f.quality < WEAK && f.attractiveness < WEAK) return { label: "Rethink", why: `It scores weak as a business and at today's price${weight > MAX_COMPANY ? `, and it's ${share} of your portfolio` : ""}.${position ? ` Check that your reason for owning it still holds.${lower}` : ""}${warned}`, room: null };
  if (weight > MAX_COMPANY) return { label: "Above your limit", why: `It's ${share} of your portfolio, counting your funds. The guide is ${MAX_COMPANY * 100}% or less, so avoid adding more${below ? ", even to lower your average" : ""}.${warned}`, room: null };
  const stay = position ? "Don't add yet" : "Keep watching";
  if (f.quality < GOOD) return { label: stay, why: `The business doesn't score well enough to suggest buying${position ? " more" : ""}.${lower}${warned}`, room: null };
  if (f.serious) return { label: stay, why: `The business scores well, but it has ${f.serious} serious ${f.serious === 1 ? "warning" : "warnings"}. Read ${them} on its Risks page ${position ? "before adding" : "first"}.`, room: null };
  if (f.entry === null) return { label: position ? "Hold" : "Keep watching", why: `It's a good business, but there's no fair value to compare the price with${position ? ", so there's no suggested price to add at" : ""}.`, room: null };
  if (f.price > f.entry) {
    const fall = Math.ceil((1 - f.entry / f.price) * 100);
    if (!position) return { label: "Wait for a lower price", why: `It's a good business, but the price would need to fall about ${fall}% to reach the suggested entry.`, room: null };
    const now = paid === null ? "" : below ? " Buying today would lower your average, but you'd still be paying more than the suggested price." : " Buying today would raise your average.";
    return { label: "Hold", why: `It's a good business, so there's no reason here to sell.${now} A better point to add is ${money(f.entry, f.currency)} or less, about ${fall}% below today.`, room: spare };
  }
  if (f.attractiveness < GOOD) return { label: position ? "Hold" : "Wait for a lower price", why: "It's a good business and below the suggested entry, but it doesn't score well enough on expected returns and risk.", room: null };
  const effect = paid === null ? "" : below ? " Adding here would also lower your average." : " Adding here would raise your average, which is fine if it's still good value.";
  return { label: position ? "Consider more" : "Consider", why: `It scores well as a business and at today's price.${effect}${weight > 0 ? ` It's ${share} of your portfolio${position ? ", counting your funds" : " already, through your funds"}.` : ""}`, room: spare };
}

const ORDER: Idea["label"][] = ["Rethink", "Above your limit", "Consider more", "Consider", "Hold", "Wait for a lower price", "Don't add yet", "Keep watching", "Not enough data"];
export const byUrgency = (a: Idea, b: Idea) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label);
