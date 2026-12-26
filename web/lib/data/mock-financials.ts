import { random } from "./random";
import type { FinancialYear, Line, Origin, Profile } from "./types";

/** Invented accounts that still add up: assets always equal liabilities plus equity, and cash follows the cash flows. */
const LAST_YEAR = 2025;
const UPDATED = "2026-03-12";
const M = 1e6;

type Shape = {
  currency: string; years: number; revenue: number; growth: number; bumps: number; // revenue in millions, latest year
  gross: [first: number, last: number]; operating: [first: number, last: number];
  shares: number; shareGrowth: number; payout: number; capex: number; depreciation: number; stockPay: number;
  cash: number; debt: [first: number, last: number]; other: number; assets: number; // as a share of revenue
  bank?: boolean;
};

const SHAPES: Record<string, Shape> = {
  HLXN: { currency: "USD", years: 11, revenue: 26_400, growth: 0.21, bumps: 0.1, gross: [0.55, 0.66], operating: [0.17, 0.38], shares: 1200, shareGrowth: -0.005, payout: 0.12, capex: 0.07, depreciation: 0.05, stockPay: 0.05, cash: 0.42, debt: [0.5, 0.22], other: 0.24, assets: 1.1 },
  ORBD: { currency: "USD", years: 6, revenue: 310, growth: 0.38, bumps: 0.2, gross: [0.05, 0.12], operating: [-0.9, -0.38], shares: 210, shareGrowth: 0.24, payout: 0, capex: 0.14, depreciation: 0.07, stockPay: 0.12, cash: 0.45, debt: [0.2, 0.55], other: 0.4, assets: 1.6 },
  CASC: { currency: "USD", years: 11, revenue: 9_200, growth: 0.15, bumps: 0.03, gross: [0.72, 0.79], operating: [0.12, 0.26], shares: 420, shareGrowth: 0.004, payout: 0, capex: 0.03, depreciation: 0.04, stockPay: 0.11, cash: 0.5, debt: [0.35, 0.28], other: 0.45, assets: 1.4 },
  MERI: { currency: "USD", years: 11, revenue: 17_100, growth: 0.06, bumps: 0.03, gross: [0.56, 0.53], operating: [0.21, 0.18], shares: 610, shareGrowth: -0.01, payout: 0.42, capex: 0.05, depreciation: 0.045, stockPay: 0.015, cash: 0.18, debt: [0.4, 0.52], other: 0.32, assets: 1.3 },
  "ALBN.L": { currency: "GBP", years: 11, revenue: 31_200, growth: 0.032, bumps: 0.015, gross: [0.075, 0.071], operating: [0.029, 0.034], shares: 2300, shareGrowth: -0.012, payout: 0.5, capex: 0.021, depreciation: 0.02, stockPay: 0.001, cash: 0.05, debt: [0.24, 0.19], other: 0.19, assets: 0.62 },
  "NRTH.L": { currency: "GBP", years: 11, revenue: 24_300, growth: 0.035, bumps: 0.22, gross: [0.33, 0.35], operating: [0.12, 0.14], shares: 900, shareGrowth: -0.015, payout: 0.45, capex: 0.09, depreciation: 0.085, stockPay: 0.002, cash: 0.14, debt: [0.5, 0.36], other: 0.35, assets: 1.5 },
  "THMS.L": { currency: "GBP", years: 11, revenue: 8_400, growth: 0.04, bumps: 0.04, gross: [0, 0], operating: [0.3, 0.38], shares: 3100, shareGrowth: -0.02, payout: 0.45, capex: 0, depreciation: 0, stockPay: 0.004, cash: 0, debt: [0, 0], other: 0, assets: 30, bank: true },
  "KEST.L": { currency: "GBP", years: 11, revenue: 1_350, growth: 0.09, bumps: 0.03, gross: [0.5, 0.54], operating: [0.17, 0.21], shares: 160, shareGrowth: 0, payout: 0.35, capex: 0.045, depreciation: 0.04, stockPay: 0.008, cash: 0.16, debt: [0.1, 0.12], other: 0.24, assets: 1.1 },
};

const TAX = 0.22;
const INTEREST = 0.045;
const tidy = (millions: number) => Math.round(millions * 10) / 10;

function build(ticker: string, s: Shape): FinancialYear[] {
  const next = random(`${ticker}-accounts`);
  const noise = (size: number) => (next() - 0.5) * 2 * size;
  const revenues = [s.revenue];
  for (let i = 1; i < s.years; i++) revenues.unshift((revenues[0] ?? 0) / (1 + s.growth + noise(s.bumps)));

  let before: { cash: number; debt: number; equity: number } | undefined;
  return revenues.map((raw, i) => {
    const along = i / (s.years - 1);
    const mix = ([a, b]: [number, number]) => a + (b - a) * along;
    const last = i === s.years - 1;
    const revenue = tidy(raw);
    const operatingIncome = tidy(revenue * (mix(s.operating) + (last ? 0 : noise(Math.abs(s.operating[1]) * 0.12))));
    const debt = tidy(revenue * mix(s.debt));
    const interest = tidy(debt * INTEREST);
    const tax = tidy(Math.max(0, operatingIncome - interest) * TAX);
    const netIncome = tidy(operatingIncome - interest - tax);
    const shares = tidy(s.shares / (1 + s.shareGrowth) ** (s.years - 1 - i));
    const dividendsPaid = tidy(Math.max(0, netIncome) * s.payout);
    const stockPay = tidy(revenue * s.stockPay);
    const values: Partial<Record<Line, number | null>> = {
      revenue, operatingIncome, tax, netIncome, dilutedShares: shares, stockPay, dividendsPaid,
    };

    if (s.bank) {
      const equity = tidy(before ? before.equity + netIncome + stockPay - dividendsPaid - tidy(netIncome * 0.4) : revenue * 1.9);
      const totalAssets = tidy(revenue * s.assets);
      Object.assign(values, {
        operatingCosts: tidy(revenue - operatingIncome), equity, totalAssets, totalLiabilities: tidy(totalAssets - equity),
        buybacks: before ? tidy(netIncome * 0.4) : 0, sharesIssued: 0,
      });
      before = { cash: 0, debt: 0, equity };
    } else {
      const costOfSales = tidy(revenue * (1 - mix(s.gross)));
      const operatingCashFlow = tidy(netIncome + revenue * s.depreciation + stockPay);
      const capex = tidy(revenue * s.capex);
      const freeCashFlow = tidy(operatingCashFlow - capex);
      const cash = tidy(revenue * s.cash);
      // Whatever cash is left over buys back shares. A shortfall is covered by issuing new ones.
      const spare = before ? tidy(before.cash + freeCashFlow - dividendsPaid + debt - before.debt - cash) : 0;
      const buybacks = Math.max(0, spare);
      const sharesIssued = Math.max(0, -spare);
      const otherLiabilities = tidy(revenue * s.other);
      const equity = tidy(before ? before.equity + netIncome + stockPay - dividendsPaid - buybacks + sharesIssued
        : revenue * s.assets - debt - otherLiabilities);
      const totalLiabilities = tidy(debt + otherLiabilities);
      Object.assign(values, {
        costOfSales, grossProfit: tidy(revenue - costOfSales), operatingCosts: tidy(revenue - costOfSales - operatingIncome), interest,
        cash, currentAssets: tidy(cash + revenue * 0.16), currentLiabilities: tidy(otherLiabilities * 0.75 + debt * 0.1), debt,
        totalLiabilities, equity, totalAssets: tidy(totalLiabilities + equity), operatingCashFlow, capex, freeCashFlow, buybacks, sharesIssued,
      });
      before = { cash, debt, equity };
    }

    const amount = (line: Line) => { const v = values[line]; return v === null || v === undefined ? null : Math.round(v * M); };
    const year = LAST_YEAR - (s.years - 1 - i);
    return {
      label: `FY${year}`, end: `${year}-12-31`,
      origin: { currency: s.currency, period: `FY${year}, to 31 Dec ${year}`, source: "Sample accounts", updated: last ? UPDATED : `${year + 1}-03-12`, kind: "sample" },
      lines: {
        revenue: amount("revenue"), costOfSales: amount("costOfSales"), grossProfit: amount("grossProfit"), operatingCosts: amount("operatingCosts"),
        operatingIncome: amount("operatingIncome"), interest: amount("interest"), tax: amount("tax"), netIncome: amount("netIncome"),
        dilutedShares: amount("dilutedShares"), eps: Math.round((netIncome / shares) * 1000) / 1000,
        cash: amount("cash"), currentAssets: amount("currentAssets"), totalAssets: amount("totalAssets"), currentLiabilities: amount("currentLiabilities"),
        debt: amount("debt"), totalLiabilities: amount("totalLiabilities"), equity: amount("equity"),
        operatingCashFlow: amount("operatingCashFlow"), capex: amount("capex"), freeCashFlow: amount("freeCashFlow"), stockPay: amount("stockPay"),
        dividendsPaid: amount("dividendsPaid"), buybacks: amount("buybacks"), sharesIssued: amount("sharesIssued"),
        dividendPerShare: Math.round((dividendsPaid / shares) * 1000) / 1000,
      },
    };
  });
}

const ACCOUNTS = new Map(Object.entries(SHAPES).map(([ticker, shape]) => [ticker, build(ticker, shape)]));
export const mockFinancials = (ticker: string): FinancialYear[] => ACCOUNTS.get(ticker) ?? [];

const origin: Origin = { currency: null, period: "FY2025", source: "Sample accounts", updated: UPDATED, kind: "sample" };
const profile = (makesMoney: string, dependsOn: string, ...segments: [name: string, share: number, note: string][]): Profile =>
  ({ makesMoney, dependsOn, origin, segments: segments.map(([name, share, note]) => ({ name, share, note })) });

export const PROFILES: Record<string, Profile> = {
  HLXN: profile("Designs chips and sells them to server and car makers. Other companies do the manufacturing.", "Data centre spending, and a small number of large buyers.", ["Data centre", 0.68, "Chips for servers"], ["Automotive", 0.2, "Chips for driver assistance"], ["Licensing", 0.12, "Fees for using its designs"]),
  ORBD: profile("Builds small satellites under fixed-price contracts and sells the images they collect.", "Winning government contracts, and raising money until it makes a profit.", ["Satellite building", 0.74, "Fixed-price contracts"], ["Images and data", 0.26, "Subscriptions"]),
  CASC: profile("Charges a monthly fee for each person using its accounting software.", "Customers renewing each year and adding more users.", ["Subscriptions", 0.91, "Monthly and yearly fees"], ["Setup and training", 0.09, "One-off fees"]),
  MERI: profile("Sells diagnostic machines to hospitals, then the supplies each machine needs.", "Hospital budgets, and approval from medical regulators.", ["Test supplies", 0.57, "Repeat purchases"], ["Machines", 0.31, "Larger, irregular orders"], ["Servicing", 0.12, "Yearly contracts"]),
  "ALBN.L": profile("Sells groceries at very low margins, so it relies on volume and tight cost control.", "Household spending and price competition with other supermarkets.", ["Supermarkets", 0.72, "Large shops"], ["Convenience", 0.17, "Small local shops"], ["Online", 0.11, "Home delivery"]),
  "NRTH.L": profile("Sells the oil, gas and electricity it produces at market prices.", "Oil and gas prices, which it can't control, and energy regulation.", ["Oil", 0.51, "Sold at market prices"], ["Gas", 0.33, "Sold at market prices"], ["Wind power", 0.16, "Mostly fixed-price contracts"]),
  "THMS.L": profile("Earns the gap between interest charged on loans and interest paid to savers.", "Interest rates, house prices and how many borrowers fail to repay.", ["Mortgages", 0.58, "Home loans"], ["Personal banking", 0.24, "Cards, loans and accounts"], ["Business banking", 0.18, "Loans to small firms"]),
  "KEST.L": profile("Sells precision sensors to factories, with paid calibration and repairs afterwards.", "Factories investing in new equipment.", ["Sensors", 0.7, "Equipment sales"], ["Calibration and repair", 0.3, "Repeat service income"]),
};
