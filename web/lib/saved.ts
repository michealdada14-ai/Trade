import { z } from "zod";
import { type Owned, OwnedList, Ticker } from "./portfolio";

/** What you save on the site: your holdings and your watchlist. */
export const Watched = z.object({ ticker: Ticker, target: z.number().positive().optional(), note: z.string().max(300).optional(), added: z.string() });
export type Watched = z.infer<typeof Watched>;
/** What you usually invest each month in pounds, and the share of your portfolio you want in funds. */
export const Plan = z.object({ monthly: z.number().min(1).max(1_000_000), core: z.number().min(0).max(1) });
export type Plan = z.infer<typeof Plan>;
export const Saved = z.object({ version: z.literal(1), holdings: OwnedList, watchlist: z.array(Watched).max(100), plan: Plan.optional() });
export type Saved = z.infer<typeof Saved>;
export const NOTHING: Saved = { version: 1, holdings: [], watchlist: [] };

/** Puts an item in the list, replacing any with the same ticker without moving it. */
const put = <T extends { ticker: string }>(list: T[], item: T): T[] => (list.some((x) => x.ticker === item.ticker) ? list.map((x) => (x.ticker === item.ticker ? item : x)) : [...list, item]);
const drop = <T extends { ticker: string }>(list: T[], ticker: string): T[] => list.filter((x) => x.ticker !== ticker);

export const change = {
  own: (s: Saved, item: Owned): Saved => ({ ...s, holdings: put(s.holdings, item) }),
  sell: (s: Saved, ticker: string): Saved => ({ ...s, holdings: drop(s.holdings, ticker) }),
  watch: (s: Saved, item: Watched): Saved => ({ ...s, watchlist: put(s.watchlist, { ...item, added: s.watchlist.find((w) => w.ticker === item.ticker)?.added ?? item.added }) }),
  plan: (s: Saved, plan: Plan): Saved => ({ ...s, plan }),
  unwatch: (s: Saved, ticker: string): Saved => ({ ...s, watchlist: drop(s.watchlist, ticker) }),
};

/** Larger files are compressed on their way here, which marks their version label. Storage only accepts the unmarked one, so without this a file could never be saved again once it grew. */
export const plainTag = (etag: string) => etag.replace(/^W\//, "").replace(/-(gzip|br|zstd|deflate)"$/, '"');
