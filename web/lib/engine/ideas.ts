import { money } from "../format";
import { type Holding, MAX_COMPANY } from "../portfolio";

/** Suggestions from fixed rules, using the two scores, the suggested price and how much you already own. */
export type Facts = {
  name: string; ticker: string; quality: number | null; attractiveness: number | null; serious: number;
  price: number; entry: number | null; currency: string | null; // prices are in the share's own currency
  cheap?: boolean; // so far below fair value, or its own high, that something may be wrong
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

export type Call = { answer: "Buy" | "Buy more" | "Don't buy yet" | "Don't buy more yet" | "Don't buy" | "Don't buy more" | "Can't say"; tone: "yes" | "wait" | "no"; price: number | null; priceNote: string; means: string };

/** Would the rules buy it right now, out of 10? Nothing gets 10, because rules can't see everything. 8 or 9 is a buy, 5 to 7 means wait, and 4 or less is a no, so it always agrees with the answer. */
export function ratingOf({ tone, answer }: Call, f: Facts, label: Idea["label"]): number | null {
  const [q, a] = [f.quality ?? 0, f.attractiveness ?? 0];
  if (answer === "Can't say") return null;
  if (tone === "yes") return 8 + Number(!f.cheap && q >= 75 && a >= 75);
  if (tone === "wait") {
    if (f.entry === null || f.price <= f.entry) return 5;
    const fall = 1 - f.entry / f.price;
    return fall <= 0.1 ? 7 : fall <= 0.25 ? 6 : 5;
  }
  if (label === "Above your limit") return 4;
  return 4 - Number(q < WEAK) - Number(a < WEAK) - Number(f.serious >= 3);
}

/** The suggestion as a plain answer, so the Overview and Suggestions pages can't disagree. There's only a price when price is what decides it. */
export function callOf({ label }: Idea, f: Facts, owned: boolean): Call {
  const more = owned ? " more" : "";
  if (label === "Not enough data") return { answer: "Can't say", tone: "wait", price: null, priceNote: "Some figures are missing, so any price would be a guess.", means: "The free data has gaps, so these rules can't judge it. Don't take this as a yes or a no." };
  if (label === "Consider" || label === "Consider more") return { answer: owned ? "Buy more" : "Buy", tone: "yes", price: f.entry, priceNote: "Today's price is at or below this.", means: "It passes every check these rules make. Before you put money in, read its Risks page and make sure you'd be happy to hold it for at least five years." };
  if (label === "Hold" || label === "Wait for a lower price") {
    const wait = { answer: owned ? "Don't buy more yet" as const : "Don't buy yet" as const, tone: "wait" as const };
    const keep = owned ? "Keep what you have. " : "";
    if (f.entry === null) return { ...wait, price: null, priceNote: "There's no fair value estimate to base one on.", means: `${keep}The business looks good, but these rules can't tell whether the price is fair.` };
    if (f.price <= f.entry) return { ...wait, price: null, priceNote: "The price is already low enough. The expected return and risk are what hold it back.", means: `${keep}It isn't expensive, but the likely reward doesn't look big enough for the risk.` };
    const fall = Math.ceil((1 - f.entry / f.price) * 100);
    return { ...wait, price: f.entry, priceNote: `The price would need to fall about ${fall}% first.${fall > 35 ? " That's a big gap. This estimate is cautious, so it may never get there." : ""}`, means: `${keep}It's a good business at too high a price. Paying less gives you more room if things go wrong.` };
  }
  if (label === "Above your limit") return { answer: "Don't buy more", tone: "no", price: null, priceNote: "The amount you already hold is the problem, not the price.", means: "Too much of your money already rides on this one company, so put new money somewhere else." };
  if (f.quality !== null && f.quality >= GOOD && f.serious === 0) return { answer: `Don't buy${more} yet` as Call["answer"], tone: "wait", price: null, priceNote: "There's no fair value estimate to base one on.", means: "The business looks good, but these rules can't tell whether the price is fair." };
  const reason = f.quality !== null && f.quality >= GOOD ? "serious warnings" : "business";
  return { answer: `Don't buy${more}` as Call["answer"], tone: "no", price: null, priceNote: `The ${reason} ${reason === "business" ? "is" : "are"} the problem, so a lower price alone wouldn't make it a buy.`, means: `${reason === "business" ? "The business isn't strong enough yet." : "Something serious needs checking first."} ${owned ? "This doesn't mean you must sell, but ask yourself whether you'd buy it today." : "Check again after its next results."}` };
}
