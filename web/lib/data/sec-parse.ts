import { day } from "../format";
import type { FinancialYear, Line, Split } from "./types";

/** Reads the yearly accounts US-listed companies file with their regulator, the SEC. No network calls here, so every rule can be tested. */
/** `joined` means one filing shows this year beside the next on the same basis, so growth between them is real. */
export type Filed = FinancialYear & { joined: boolean };
export const OFFICIAL = "Official filing (SEC)";

type Fact = { start?: string; end: string; val: number; form?: string; filed: string };
type Facts = { facts?: Record<string, Record<string, { units?: Record<string, Fact[]> }>> };

/** Companies tag the same thing in different ways, and change tags over time. The first with a figure for the year is used. The last row of each is for non-US accounts. */
const TAGS = {
  revenue: ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet", "RevenuesNetOfInterestExpense", "SalesRevenueGoodsNet",
    "Revenue"],
  cost: ["CostOfRevenue", "CostOfGoodsAndServicesSold", "CostOfGoodsSold", "CostOfSales"],
  gross: ["GrossProfit"],
  operating: ["OperatingIncomeLoss", "ProfitLossFromOperatingActivities"],
  interest: ["InterestExpense", "InterestExpenseNonoperating", "InterestExpenseDebt", "FinanceCosts"],
  tax: ["IncomeTaxExpenseBenefit", "IncomeTaxExpenseContinuingOperations"],
  net: ["NetIncomeLoss", "ProfitLossAttributableToOwnersOfParent", "ProfitLoss"],
  common: ["NetIncomeLossAvailableToCommonStockholdersBasic"],
  shares: ["WeightedAverageNumberOfDilutedSharesOutstanding", "WeightedAverageNumberOfShareOutstandingBasicAndDiluted", "AdjustedWeightedAverageShares"],
  cash: ["CashAndCashEquivalentsAtCarryingValue", "CashAndCashEquivalents"],
  invested: ["ShortTermInvestments", "MarketableSecuritiesCurrent", "AvailableForSaleSecuritiesDebtSecuritiesCurrent", "AvailableForSaleSecuritiesCurrent"],
  currentAssets: ["AssetsCurrent", "CurrentAssets"],
  assets: ["Assets"],
  currentLiabilities: ["LiabilitiesCurrent", "CurrentLiabilities"],
  liabilities: ["Liabilities"],
  equity: ["StockholdersEquity", "EquityAttributableToOwnersOfParent", "Equity"],
  longDebt: ["LongTermDebtNoncurrent", "LongTermDebtAndCapitalLeaseObligations"],
  shortDebt: ["DebtCurrent"], currentDebt: ["LongTermDebtCurrent", "LongTermDebtAndCapitalLeaseObligationsCurrent"], borrowings: ["ShortTermBorrowings", "CommercialPaper"],
  operatingCash: ["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations", "CashFlowsFromUsedInOperatingActivities"],
  capex: ["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets", "PaymentsToAcquireOtherPropertyPlantAndEquipment", "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"],
  stockPay: ["ShareBasedCompensation", "AdjustmentsForSharebasedPayments"],
  dividends: ["PaymentsOfDividendsCommonStock", "PaymentsOfDividends", "DividendsPaidClassifiedAsFinancingActivities"],
  buybacks: ["PaymentsForRepurchaseOfCommonStock"],
  issued: ["ProceedsFromIssuanceOfCommonStock"],
};

const DAY = 86_400_000;
const apart = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;
const gap = (a: number, b: number) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));
const minus = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);

/** Yahoo also lists spin-offs as odd splits, such as 1281 for 1000. Those don't change how many shares a filing counts. */
const realSplit = ({ ratio }: Split) => !(ratio > 1 && ratio < 1.5 && Math.abs(ratio * 20 - Math.round(ratio * 20)) > 1e-6);

/** Every full year on file, oldest first. Share counts are adjusted for splits made after each filing. */
export function parseFacts(json: unknown, currency: string, splits: Split[]): Filed[] {
  const all = Object.assign({}, ...["ifrs-full", "us-gaap"].map((k) => (json as Facts | null)?.facts?.[k] ?? {})) as Record<string, { units?: Record<string, Fact[]> }>;
  const real = splits.filter(realSplit);
  const yearly = (tag: string, unit: string) => (all[tag]?.units?.[unit] ?? []).filter((f) => {
    if (!/^(10-K|20-F|40-F)/.test(f.form ?? "") || !Number.isFinite(f.val)) return false;
    const length = f.start ? apart(f.start, f.end) : 365;
    return length >= 350 && length <= 380;
  });
  /** Year end to value, taken from the latest filing because companies correct older figures. */
  const read = (tag: string, unit: string) => {
    const newest = new Map<string, Fact>();
    for (const f of yearly(tag, unit)) if (f.filed >= (newest.get(f.end)?.filed ?? "")) newest.set(f.end, f);
    return newest;
  };
  const tables = Object.fromEntries(Object.entries(TAGS).map(([k, tags]) => [k, tags.map((t) => read(t, k === "shares" ? "shares" : currency))])) as Record<keyof typeof TAGS, Map<string, Fact>[]>;
  const ends = [...new Set(tables.net.flatMap((t) => [...t.keys()]))].sort();
  // After selling a business, a company restates only its last few years. Older ones still include it, so they can't be compared.
  const sales = TAGS.revenue.flatMap((t) => yearly(t, currency));
  const joins = (end: string, next: string | undefined, was: number | null, now: number | null) => next === undefined || (was !== null && now !== null
    && sales.some((a) => a.end === end && gap(a.val, was) <= 0.1 && sales.some((b) => b.end === next && b.filed === a.filed && gap(b.val, now) <= 0.1)));
  const latestSales = (end: string | undefined) => (end === undefined ? null : (tables.revenue.map((t) => t.get(end)).find((f) => f !== undefined)?.val ?? null));
  return ends.map((end, i) => {
    const fact = (k: keyof typeof TAGS) => tables[k].map((t) => t.get(end)).find((f) => f !== undefined);
    const v = (k: keyof typeof TAGS) => fact(k)?.val ?? null;
    const [revenue, operatingIncome, count] = [v("revenue"), v("operating"), fact("shares")];
    const cost = v("cost") ?? minus(revenue, v("gross"));
    const gross = v("gross") ?? minus(revenue, cost);
    const netIncome = v("common") ?? v("net");
    const shares = count && count.val > 0 ? real.filter((s) => s.date > count.filed).reduce((n, s) => n * s.ratio, count.val) : null;
    const [paid, operatingCash, capex, long, cash] = [v("dividends"), v("operatingCash"), v("capex"), v("longDebt"), v("cash")];
    const short = v("shortDebt") ?? (v("currentDebt") === null && v("borrowings") === null ? null : (v("currentDebt") ?? 0) + (v("borrowings") ?? 0));
    const lines: Record<Line, number | null> = {
      revenue, costOfSales: cost, grossProfit: gross, operatingCosts: minus(gross, operatingIncome), operatingIncome, interest: v("interest"), tax: v("tax"),
      netIncome, dilutedShares: shares, eps: netIncome !== null && shares ? netIncome / shares : null,
      cash: cash === null ? null : cash + (v("invested") ?? 0), currentAssets: v("currentAssets"), totalAssets: v("assets"), currentLiabilities: v("currentLiabilities"),
      debt: long === null && short === null ? null : (long ?? 0) + (short ?? 0), totalLiabilities: v("liabilities") ?? minus(v("assets"), v("equity")), equity: v("equity"),
      operatingCashFlow: operatingCash, capex, freeCashFlow: minus(operatingCash, capex), stockPay: v("stockPay"),
      dividendsPaid: paid, buybacks: v("buybacks"), sharesIssued: v("issued"), dividendPerShare: paid !== null && shares ? paid / shares : null,
    };
    // Some years end a few days into January but belong to the year before.
    const label = `FY${new Date(Date.parse(end) - 10 * DAY).getUTCFullYear()}`;
    return { label, end, origin: { currency, period: `${label}, year to ${day(end)}`, source: OFFICIAL, updated: end, kind: "reported" }, lines, joined: joins(end, ends[i + 1], revenue, latestSales(ends[i + 1])) };
  });
}

const CHECKED: Line[] = ["revenue", "netIncome", "totalAssets", "operatingCashFlow"];
export const MOST_YEARS = 11; // enough for ten years of change

/**
 * Adds older years from official filings in front of the recent ones, and checks the recent ones against them.
 * The two sources define some lines differently, so an older line is only used if the two agree within 10% where they overlap.
 */
export function extend(recent: FinancialYear[], filed: Filed[]): FinancialYear[] {
  const match = (y: FinancialYear) => filed.find((f) => Math.abs(apart(f.end, y.end)) <= 20);
  const pairs = recent.flatMap((y) => { const f = match(y); return f ? [{ y, f }] : []; });
  const agree = (line: Line) => {
    const gaps = pairs.flatMap(({ y, f }) => { const [a, b] = [y.lines[line], f.lines[line]]; return a === null || b === null ? [] : [gap(a, b)]; }).sort((a, b) => a - b);
    return gaps.length > 0 && (gaps[Math.floor(gaps.length / 2)] ?? 1) <= 0.1;
  };
  const first = recent[0];
  if (!first || !agree("netIncome")) return recent;
  const checked = recent.map((y) => {
    const f = match(y);
    if (!f) return y;
    return { ...y, differs: CHECKED.filter((line) => { const [a, b] = [y.lines[line], f.lines[line]]; return a !== null && b !== null && gap(a, b) > 0.03; }) };
  });
  const older: FinancialYear[] = [];
  let next = first.end;
  // Stops at the first missing or unlike year, because growth rates assume no gaps.
  for (const { joined, ...f } of filed.toReversed()) {
    const years = apart(f.end, next);
    if (years < 345) continue;
    if (!joined || years > 390 || recent.length + older.length >= MOST_YEARS) break;
    older.unshift({ ...f, lines: Object.fromEntries(Object.entries(f.lines).map(([k, v]) => [k, agree(k as Line) ? v : null])) as Record<Line, number | null> });
    next = f.end;
  }
  return [...older, ...checked];
}
