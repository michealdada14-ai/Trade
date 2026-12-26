"""Company facts from Yahoo Finance. Unofficial source, so odd values are flagged and every figure is dated."""
import datetime as dt
import math
import re
from concurrent.futures import ThreadPoolExecutor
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
    fx: Optional[float] = None      # accounts currency -> price currency
    dividend_yield: float = 0.0     # fraction
    info: Dict[str, object] = field(default_factory=dict)
    years: List[dict] = field(default_factory=list)      # newest first, in the accounts currency
    pe_history: List[dict] = field(default_factory=list)
    estimates: List[dict] = field(default_factory=list)
    news: List[dict] = field(default_factory=list)
    filings: List[dict] = field(default_factory=list)
    ratings: List[dict] = field(default_factory=list)
    insiders: Dict[str, float] = field(default_factory=dict)
    events: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


INFO_KEYS = ("trailingPE", "forwardPE", "priceToBook", "priceToSalesTrailing12Months", "enterpriseToEbitda",
             "trailingPegRatio", "pegRatio", "revenueGrowth", "grossMargins", "operatingMargins", "profitMargins",
             "returnOnEquity", "freeCashflow", "totalCash", "totalDebt", "ebitda", "currentRatio", "beta",
             "fiftyTwoWeekLow", "fiftyTwoWeekHigh", "targetMeanPrice", "numberOfAnalystOpinions")
ROWS = {"income": {"revenue": "Total Revenue", "operating_income": "Operating Income", "ebitda": "EBITDA",
                   "net_income": "Net Income", "interest": "Interest Expense", "eps": "Diluted EPS",
                   "tax_rate": "Tax Rate For Calcs", "diluted_shares": "Diluted Average Shares"},
        "balance": {"equity": "Stockholders Equity", "debt": "Total Debt", "invested_capital": "Invested Capital",
                    "cash": "Cash Cash Equivalents And Short Term Investments", "current_assets": "Current Assets",
                    "current_liabilities": "Current Liabilities"},
        "cash": {"free_cash_flow": "Free Cash Flow", "stock_pay": "Stock Based Compensation"}}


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
    f.dividend_yield = min(max((num(info.get("dividendYield")) or 0) / 100, 0), 0.15)
    if f.kind != "EQUITY":
        return f

    f.market_cap = num(info.get("marketCap"))
    f.shares = f.market_cap / price if f.market_cap else num(info.get("sharesOutstanding"))
    fin = info.get("financialCurrency") or ccy
    f.fx = fx(fin, ccy)
    revenue = num(info.get("totalRevenue"))
    if not revenue and years and years[0].get("revenue"):
        revenue = years[0]["revenue"]
        f.warnings.append(f"Recent sales weren't available, so the year to {years[0]['year_end']} was used.")
    if revenue and f.fx:
        f.revenue = revenue * f.fx
    elif revenue:
        f.warnings.append(f"No {fin}/{ccy} exchange rate available, so no fair value could be calculated.")
    else:
        f.warnings.append("Revenue is missing from the data feed, so no fair value could be calculated.")
    if fin != ccy:
        f.warnings.append(f"Accounts are in {fin} but the share trades in {ccy}; figures were converted for valuation.")

    f.info = {"accounts_currency": fin, **{k: info.get(k) for k in ("sector", "industry", "country")},
              "summary": (info.get("longBusinessSummary") or "")[:1500], **{k: num(info.get(k)) for k in INFO_KEYS}}
    f.years = [y for y in years if y.get("revenue") is not None or y.get("net_income") is not None]

    pe = f.info["trailingPE"]
    if pe is not None and 0 < pe < 3:
        f.warnings.append(f"The reported P/E of {pe:.2f} is implausibly low, probably a data error or one-off gain.")
    counts = [y["diluted_shares"] for y in f.years if y.get("diluted_shares")]
    if counts and f.shares and f.shares > counts[0] * 1.5:
        f.warnings.append("The current share count is well above last year's average, so older per-share figures mislead.")
    if len(f.years) < 3:
        f.warnings.append("Fewer than three years of accounts are available.")
    return f


def statement_years(income, balance, cash) -> List[dict]:
    frames = {"income": income, "balance": balance, "cash": cash}

    def cell(df, row, col):
        return num(df.at[row, col]) if row in df.index and col in df.columns else None
    return [{"year_end": str(c.date()), **{k: cell(frames[part], row, c) for part, rows in ROWS.items()
                                           for k, row in rows.items()}} for c in income.columns]


def parse_news(items: list) -> List[dict]:
    """Yahoo has two news formats. Undated or unlinked items are dropped."""
    out, seen = [], set()
    for item in items or []:
        c = item.get("content") or item
        url = item.get("link") or ((c.get("canonicalUrl") or {}).get("url"))
        stamp = num(item.get("providerPublishTime"))
        date = dt.datetime.fromtimestamp(stamp, dt.timezone.utc).date().isoformat() if stamp else str(c.get("pubDate") or "")[:10]
        title = c.get("title")
        if title and date and str(url).startswith("https://") and title not in seen:
            seen.add(title)
            out.append({"title": title, "date": date, "url": url, "summary": (c.get("summary") or "")[:300],
                        "source": item.get("publisher") or (c.get("provider") or {}).get("displayName") or "Unknown"})
    return sorted(out, key=lambda n: n["date"], reverse=True)[:8]


def _news(t, f):
    import yfinance as yf
    name = f.name.split(",")[0].replace(" plc", "").replace(" PLC", "")
    for query in (f.ticker, name):
        found = yf.Search(query, max_results=1, news_count=15).news or []
        words = {f.ticker.split(".")[0].lower(), name.split()[0].lower()}
        f.news = parse_news([n for n in found if words & set(re.findall(r"[a-z0-9]+", str(n.get("title")).lower()))])
        if len(f.news) >= 2:
            break


def _estimates(t, f):
    rev, eps = t.revenue_estimate, t.earnings_estimate
    for period, label in (("0y", "This year"), ("+1y", "Next year")):
        row = {"period": label}
        for name, df in (("revenue", rev), ("eps", eps)):
            if period in df.index:
                row[name], row[f"{name}_growth"] = num(df.at[period, "avg"]) or None, num(df.at[period, "growth"])
        if row.get("revenue") or row.get("eps"):
            f.estimates.append(row)


def _filings(t, f):
    f.filings = [{"date": str(x["date"]), "type": x["type"], "title": x.get("title", ""), "url": x["edgarUrl"]}
                 for x in (t.sec_filings or [])[:6] if str(x.get("edgarUrl")).startswith("https://")]


def _ratings(t, f):
    df = t.upgrades_downgrades
    f.ratings = [{"date": str(i.date()), "firm": str(r["Firm"]), "rating": str(r["ToGrade"]), "action": str(r["Action"])}
                 for i, r in df.head(5).iterrows()] if df is not None and len(df) else []


def _insiders(t, f):
    df = t.insider_purchases
    if df is not None and len(df):
        values = {str(r.iloc[0]): num(r.iloc[1]) for _, r in df.iterrows()}
        f.insiders = {"bought": values.get("Purchases") or 0, "sold": values.get("Sales") or 0,
                      "held": values.get("Total Insider Shares Held") or 0}


def _events(t, f):
    cal = t.calendar or {}
    for key in ("Earnings Date", "Ex-Dividend Date", "Dividend Date"):
        value = cal.get(key)
        for d in value if isinstance(value, list) else [value]:
            if isinstance(d, dt.date) and d >= dt.date.today():
                f.events.append(f"{key}: {d:%d %b %Y}" + (" (estimated)" if key == "Earnings Date"
                                                          and cal.get("Is Earnings Date Estimate") else ""))


def _pe_history(t, f):
    closes = t.history(period="5y", interval="1mo")["Close"].dropna()
    closes.index = closes.index.tz_localize(None)
    for y in f.years:
        when = dt.datetime.fromisoformat(y["year_end"])
        near = closes[closes.index <= when]
        if y.get("eps") and y["eps"] > 0 and f.fx and len(near):
            price, _ = major_units(float(near.iloc[-1]), t.info["currency"])
            f.pe_history.append({"year_end": y["year_end"], "pe": price / (y["eps"] * f.fx)})


def fetch(ticker: str, extras: bool = True) -> Facts:
    import yfinance as yf
    ticker = ticker.strip().upper()
    t = yf.Ticker(ticker)
    try:
        info = t.info or {}
        if info.get("quoteType") == "EQUITY" and not info.get("totalRevenue"):  # Yahoo sometimes sends a partial reply
            t = yf.Ticker(ticker)
            info = {**info, **{k: v for k, v in (t.info or {}).items() if v is not None}}
        years = statement_years(t.income_stmt, t.balance_sheet, t.cashflow) if info.get("quoteType") == "EQUITY" else []
    except Exception as e:
        raise DataError(f"Yahoo Finance didn't respond properly for '{ticker}' ({type(e).__name__}). "
                        "Try again in a minute.") from e
    f = build_facts(ticker, info, years)
    if extras and f.kind == "EQUITY":
        parts = {"news": _news, "analyst forecasts": _estimates, "filings": _filings, "analyst ratings": _ratings,
                 "insider trades": _insiders, "upcoming dates": _events, "past valuations": _pe_history}
        with ThreadPoolExecutor(2) as pool:
            jobs = {name: pool.submit(fn, t, f) for name, fn in parts.items()}
        failed = [name for name, job in jobs.items() if job.exception()]
        if failed:
            f.warnings.append(f"Couldn't load: {', '.join(failed)}.")
    return f


def fetch_peers(tickers: List[str], limit: int = 4) -> List[dict]:
    """Headline figures only. Tickers come from the AI, so anything Yahoo doesn't recognise is dropped."""
    import yfinance as yf

    def one(ticker):
        try:
            i = yf.Ticker(ticker).info or {}
        except Exception:
            return None
        if i.get("quoteType") != "EQUITY" or not num(i.get("marketCap")):
            return None
        return {"ticker": ticker, "name": i.get("shortName") or ticker, **{k: num(i.get(k)) for k in (
            "revenueGrowth", "earningsGrowth", "operatingMargins", "returnOnEquity", "forwardPE", "debtToEquity")}}
    clean = list(dict.fromkeys(t.strip().upper() for t in tickers if t.strip()))[:limit]
    with ThreadPoolExecutor(3) as pool:
        return [p for p in pool.map(one, clean) if p]
