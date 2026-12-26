"""Company facts from Yahoo Finance, normalised to one currency. Unofficial source, so odd values are flagged."""
import datetime as dt
import math
from dataclasses import dataclass, field
from typing import Dict, List, Optional


class DataError(RuntimeError):
    pass


@dataclass
class Facts:
    ticker: str
    name: str
    kind: str                       # EQUITY, ETF, ...
    price: float                    # major units (pounds, not pence)
    currency: str
    as_of: str
    market_cap: Optional[float] = None
    shares: Optional[float] = None  # market cap / price, so it matches the quoted share or ADR
    revenue: Optional[float] = None  # trailing 12 months, in the price currency
    dividend_yield: float = 0.0     # fraction
    metrics: Dict[str, object] = field(default_factory=dict)
    years: List[dict] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


def num(x) -> Optional[float]:
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def major_units(price: float, currency: str):
    """London quotes are usually in pence (GBp / GBX)."""
    if currency in ("GBp", "GBX"):
        return price / 100, "GBP"
    return price, currency


def last_close(ticker: str) -> Optional[float]:
    import yfinance as yf
    h = yf.Ticker(ticker).history(period="7d")
    closes = h["Close"].dropna() if "Close" in h else []
    return float(closes.iloc[-1]) if len(closes) else None


def fx_rate(src: str, dst: str) -> Optional[float]:
    return 1.0 if src == dst else last_close(f"{src}{dst}=X")


def build_facts(ticker: str, info: dict, years: List[dict], fx=fx_rate) -> Facts:
    raw = num(info.get("currentPrice")) or num(info.get("regularMarketPrice"))
    if not raw or not info.get("currency"):
        raise DataError(f"Couldn't find a price for '{ticker}'. UK shares need .L on the end, e.g. TSCO.L.")
    price, ccy = major_units(raw, info["currency"])
    f = Facts(ticker=ticker, name=info.get("longName") or info.get("shortName") or ticker,
              kind=info.get("quoteType") or "UNKNOWN", price=price, currency=ccy, as_of=dt.date.today().isoformat())
    stamp = num(info.get("regularMarketTime"))
    if stamp:
        f.as_of = dt.datetime.fromtimestamp(stamp, dt.timezone.utc).date().isoformat()
    if f.kind != "EQUITY":
        return f

    f.market_cap = num(info.get("marketCap"))
    f.shares = f.market_cap / price if f.market_cap else num(info.get("sharesOutstanding"))
    f.dividend_yield = min(max((num(info.get("dividendYield")) or 0) / 100, 0), 0.08)

    fin = info.get("financialCurrency") or ccy
    rate = fx(fin, ccy)
    revenue = num(info.get("totalRevenue"))
    if revenue and rate:
        f.revenue = revenue * rate
    elif revenue:
        f.warnings.append(f"No {fin}/{ccy} exchange rate available, so no fair value could be calculated.")
    else:
        f.warnings.append("Revenue is missing from the data feed, so no fair value could be calculated.")
    if fin != ccy:
        f.warnings.append(f"Accounts are in {fin} but the share trades in {ccy}; revenue was converted.")

    f.years = [y for y in years if any(v is not None for k, v in y.items() if k != "year_end")]
    f.metrics = {"accounts_currency": fin, "sector": info.get("sector"), "industry": info.get("industry")}
    for key in ("trailingPE", "forwardPE", "priceToBook", "revenueGrowth", "grossMargins", "operatingMargins",
                "profitMargins", "returnOnEquity", "freeCashflow", "totalCash", "totalDebt", "beta",
                "fiftyTwoWeekLow", "fiftyTwoWeekHigh"):
        f.metrics[key] = num(info.get(key))

    pe = f.metrics["trailingPE"]
    if pe is not None and 0 < pe < 3:
        f.warnings.append(f"The reported P/E of {pe:.2f} is implausibly low, probably a data error or one-off gain.")
    counts = [y["diluted_shares"] for y in f.years if y.get("diluted_shares")]
    if len(counts) >= 2:
        growth = (counts[0] / counts[-1]) ** (1 / (len(counts) - 1)) - 1
        if growth > 0.10:
            f.warnings.append(f"Heavy dilution: average share count grew about {growth:.0%} a year. "
                              "Existing holders own a shrinking slice.")
    if counts and f.shares and f.shares > counts[0] * 1.5:
        f.warnings.append("The current share count is well above last year's average, so older per-share figures mislead.")
    if len(f.years) < 3:
        f.warnings.append("Fewer than three years of accounts are available.")
    return f


def fetch(ticker: str) -> Facts:
    import yfinance as yf
    ticker = ticker.strip().upper()
    t = yf.Ticker(ticker)
    try:
        info = t.info or {}
        years = []
        if info.get("quoteType") == "EQUITY":
            inc, cash = t.income_stmt, t.cashflow

            def cell(df, row, col):
                return num(df.at[row, col]) if row in df.index and col in df.columns else None
            years = [{"year_end": str(c.date()), "revenue": cell(inc, "Total Revenue", c),
                      "net_income": cell(inc, "Net Income", c), "free_cash_flow": cell(cash, "Free Cash Flow", c),
                      "diluted_shares": cell(inc, "Diluted Average Shares", c)} for c in inc.columns]
    except Exception as e:
        raise DataError(f"Yahoo Finance didn't respond properly for '{ticker}' ({type(e).__name__}). "
                        "Try again in a minute.") from e
    return build_facts(ticker, info, years)


def facts_text(f: Facts) -> str:
    lines = [f"{f.name} ({f.ticker}), price {f.price:.4g} {f.currency} as of {f.as_of}",
             f"Market cap {f.market_cap}, implied shares {f.shares}, trailing revenue {f.revenue} (all {f.currency})",
             f"Dividend yield {f.dividend_yield:.2%}"]
    lines += [f"{k}: {v}" for k, v in f.metrics.items()]
    lines += [f"Year {y}" for y in f.years]
    lines += [f"DATA WARNING: {w}" for w in f.warnings]
    return "\n".join(lines)
