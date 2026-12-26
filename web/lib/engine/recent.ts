import type { Point } from "@/lib/data/types";

/** The last 30 days in figures: the move, the market's move over the same days, and the biggest single days. */
export function recent(prices: Point[], market: Point[] | null) {
  const last = prices.at(-1);
  if (!last) return null;
  const from = new Date(Date.parse(last.date) - 30 * 86_400_000).toISOString().slice(0, 10);
  const move = (points: Point[]) => {
    const [a, b] = [points.filter((p) => p.date <= from).at(-1), points.filter((p) => p.date <= last.date).at(-1)];
    return a && b && b.date > from ? b.value / a.value - 1 : null;
  };
  const days = prices.flatMap((p, i) => { const before = prices[i - 1]; return before && p.date > from ? [{ date: p.date, change: p.value / before.value - 1 }] : []; });
  const biggest = days.toSorted((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 3);
  return { from, move: move(prices), market: market && move(market), biggest };
}
