type Day = { date: string; portfolio: number; benchmark: number };
export type Growth = { portfolio: number; benchmark: number };

export const monthOf = (now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit" }).format(now).slice(0, 7);
export function monthBefore(month: string): string { const [y = 0, m = 1] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7); }
export const monthName = (month: string) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

/** Growth over one calendar month, from the last price before it began. null if the prices don't cover it. */
export function monthGrowth(history: Day[], month: string): Growth | null {
  const start = history.findLast((d) => d.date < `${month}-01`);
  const end = history.findLast((d) => d.date.startsWith(month));
  return start && end && start.portfolio > 0 && start.benchmark > 0 ? { portfolio: end.portfolio / start.portfolio - 1, benchmark: end.benchmark / start.benchmark - 1 } : null;
}

const signed = (v: number) => `${v < 0 ? "-" : "+"}${Math.abs(v * 100).toFixed(1)}%`;
/** Sent on the first weekday check of a new month. */
export const monthMessage = (month: string, growth: Growth | null, todo: number) => ({
  key: `month:${month}`, title: `Your ${monthName(month)} check-in`, href: "/checkin",
  body: `${growth ? `Your shares: ${signed(growth.portfolio)}. The S&P 500 fund: ${signed(growth.benchmark)}. ` : ""}${todo ? `${todo} ${todo === 1 ? "thing needs" : "things need"} a look. ` : "Nothing needs doing. "}It takes five minutes.`,
});
