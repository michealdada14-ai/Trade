export const money = (value: number, currency: string | null, digits = 2) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency ?? "GBP", currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

export const percent = (value: number, digits = 1) =>
  new Intl.NumberFormat("en-GB", { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: "exceptZero" }).format(value);

export const share = (value: number) => `${(value * 100).toFixed(1)}%`;

export const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
