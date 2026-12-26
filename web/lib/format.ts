/** Several currencies use "$", so only US dollars get it alone. Others show as NT$, CA$ and so on. */
const PLAIN = ["GBP", "USD", "EUR"];

export const money = (value: number, currency: string | null, digits = 2) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency ?? "GBP", currencyDisplay: PLAIN.includes(currency ?? "GBP") ? "narrowSymbol" : "symbol", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

export const percent = (value: number, digits = 1) =>
  new Intl.NumberFormat("en-GB", { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: "exceptZero" }).format(value);

export const share = (value: number) => `${(value * 100).toFixed(1)}%`;

export const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** How to write a number. Plain data, so it can be passed to charts in the browser. */
export type Unit = { kind: "money" | "perShare"; currency: string } | { kind: "percent" | "times" | "count" };

export function big(value: number, symbol = ""): string {
  const size = Math.abs(value);
  const [divide, suffix] = size >= 1e12 ? [1e12, "tn"] : size >= 1e9 ? [1e9, "bn"] : size >= 1e6 ? [1e6, "m"] : [1, ""];
  const digits = suffix && size / divide < 100 ? 1 : 0;
  return `${value < 0 ? "-" : ""}${symbol}${(size / divide).toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}${suffix}`;
}

export const symbolFor = (currency: string) => money(0, currency, 0).replace("0", "");

export function show(value: number, unit: Unit): string {
  switch (unit.kind) {
    case "money": return big(value, symbolFor(unit.currency));
    case "perShare": return money(value, unit.currency);
    case "percent": return `${(value * 100).toFixed(1)}%`;
    case "times": return `${value.toFixed(1)}x`;
    case "count": return big(value);
  }
}
