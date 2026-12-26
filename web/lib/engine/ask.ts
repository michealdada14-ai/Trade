import type { Screen } from "@/lib/data/types";

/** Turns plain English into screener rules with fixed patterns. No AI, so it's free and gives the same answer every time. */
const SECTORS: [RegExp, string][] = [
  [/tech|software|chip|semiconductor/, "Technology"], [/health|pharma|drug|medical/, "Healthcare"], [/energy|oil|gas\b/, "Energy"], [/bank|financ|insur/, "Financial Services"],
  [/supermarket|staple|grocer|food|everyday|defensive/, "Consumer Defensive"], [/retail|leisure|car maker|consumer/, "Consumer Cyclical"], [/industrial|defen[cs]e|aerospace|space/, "Industrials"],
  [/utilit|electric|water compan/, "Utilities"], [/property|real estate|reit/, "Real Estate"], [/mining|miner|material|chemical/, "Basic Materials"], [/media|telecom|communication/, "Communication Services"],
];
const MORE = "(?:above|over|more than|at least|greater than|higher than|of|>|from)";
const LESS = "(?:below|under|less than|at most|lower than|up to|<)";
const NUMBER = "\\s*[£$]?\\s*(\\d+(?:\\.\\d+)?)\\s*(%|percent|bn|billion|tn|trillion|m\\b|million)?";
const SCALE: Record<string, number> = { bn: 1e9, billion: 1e9, tn: 1e12, trillion: 1e12, m: 1e6, million: 1e6 };

export function understand(question: string): { screen: Screen; rules: string[] } {
  let text = ` ${question.toLowerCase().replace(/,(?=\d{3})/g, "")} `;
  const screen: Screen = { market: "both" };
  const rules: string[] = [];
  const take = (pattern: string): RegExpMatchArray | null => { const m = text.match(new RegExp(pattern)); if (m) text = text.replace(m[0], " "); return m; };
  const number = (topic: string, direction: string) => {
    const m = take(`(?:${topic})[a-z\\s]*?${direction}${NUMBER}`) ?? take(`${direction}${NUMBER}\\s*(?:a year\\s*)?(?:${topic})`);
    return m?.[1] ? Number(m[1]) * (SCALE[m[2] ?? ""] ?? 1) : undefined;
  };
  const set = (key: Exclude<keyof Screen, "market" | "sector" | "industry">, value: number | undefined, say: (v: number) => string) => {
    if (value === undefined || screen[key] !== undefined) return;
    screen[key] = value;
    rules.push(say(value));
  };

  const [uk, us] = [/\b(uk|british|britain|london|ftse)\b/.test(text), /\b(us|usa|american|america|nasdaq|nyse)\b/.test(text)];
  if (uk !== us) { screen.market = uk ? "UK" : "US"; rules.push(`${screen.market} shares`); }

  set("maxPE", number("p\\/e|pe ratio|\\bpe\\b|price to earnings", LESS), (v) => `P/E below ${v}`);
  set("minYield", number("dividends?|yield(?:ing)?|income", MORE), (v) => `dividend yield above ${v}%`);
  set("minReturn", number("return on equity|roe|returns?", MORE), (v) => `return on equity above ${v}%`);
  set("minMargin", number("margins?", MORE), (v) => `profit margin above ${v}%`);
  set("minGrowth", number("growth|growing|sales|revenue", MORE), (v) => `sales growth above ${v}%`);
  set("maxDebt", number("debt", LESS), (v) => `debt below ${v}% of equity`);
  const size = (m: RegExpMatchArray | null) => (m?.[1] && m[2] && SCALE[m[2]] ? Number(m[1]) * (SCALE[m[2]] ?? 1) : undefined);
  set("minSize", size(take(`${MORE}${NUMBER}`)), (v) => `worth more than ${v / 1e9}bn`);
  set("maxSize", size(take(`${LESS}${NUMBER}`)), (v) => `worth less than ${v / 1e9}bn`);

  const word = (pattern: RegExp) => pattern.test(text);
  if (word(/\b(cheap|undervalued|bargain|value)\b/)) set("maxPE", 15, (v) => `P/E below ${v}`);
  if (word(/\b(low|little|no|without)( or no)? debt\b|debt.free/)) set("maxDebt", 50, (v) => `debt below ${v}% of equity`);
  if (word(/\bhigh.{0,12}(dividend|yield)/)) set("minYield", 4, (v) => `dividend yield above ${v}%`);
  else if (word(/dividend|\bincome\b/)) set("minYield", 1, (v) => `dividend yield above ${v}%`);
  if (word(/\b(fast|high|quick|rapid|strong)[a-z- ]{0,12}grow/)) set("minGrowth", 20, (v) => `sales growth above ${v}%`);
  else if (word(/\bgrow(ing|th)\b/)) set("minGrowth", 8, (v) => `sales growth above ${v}%`);
  if (word(/\b(quality|good compan|great compan)/)) set("minReturn", 15, (v) => `return on equity above ${v}%`);
  if (word(/\b(profitable|profit.making)\b/)) set("minMargin", 0, () => "making a profit");
  if (word(/\bhigh.{0,8}margin/)) set("minMargin", 20, (v) => `profit margin above ${v}%`);
  if (word(/\b(small|smaller)\b/)) set("maxSize", 2e9, () => "worth less than 2bn");
  if (word(/\b(large|big|biggest|largest|giant)\b/)) set("minSize", 50e9, () => "worth more than 50bn");
  if (word(/\bmid.?(size|cap)/)) { set("minSize", 2e9, () => "worth more than 2bn"); set("maxSize", 20e9, () => "worth less than 20bn"); }
  const sector = SECTORS.find(([pattern]) => pattern.test(text))?.[1];
  if (sector) { screen.sector = sector; rules.push(`in ${sector.toLowerCase()}`); }
  return { screen, rules };
}
