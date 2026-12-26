"""Portfolio value, returns, income, spread and risk, all in pounds."""
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, List

import pandas as pd

from .data import fx_rate, major_units, num
from .track import BENCHMARK


def clean(rows) -> List[dict]:
    """Each holding needs a ticker and either a quantity or a value in pounds. `cost` is the total paid, in pounds."""
    out = []
    for r in rows:
        ticker = str(r.get("ticker") or "").strip().upper()
        quantity, cost, value = (num(r.get(k)) for k in ("quantity", "cost", "value"))
        if ticker and ((quantity or 0) > 0 or (value or 0) > 0):
            out.append({"ticker": ticker, "quantity": quantity, "cost": cost, "value": value})
    return out


def weights(rows: List[dict]) -> Dict[str, float]:
    total = sum(r.get("now") or r.get("value") or r.get("cost") or 0 for r in rows)
    return {r["ticker"]: (r.get("now") or r.get("value") or r.get("cost") or 0) / total for r in rows} if total else {}


def _load(row: dict) -> dict:
    import yfinance as yf
    out = {**row, "name": row["ticker"], "kind": "", "sectors": {}, "country": "Unknown", "inside": {}, "income": 0.0,
           "now": row.get("value"), "closes": None, "live": False}
    try:
        t = yf.Ticker(row["ticker"])
        i = t.info or {}
        price, ccy = major_units(num(i.get("currentPrice")) or num(i.get("regularMarketPrice")) or 0, i.get("currency") or "")
        rate = fx_rate(ccy, "GBP") if ccy else None
        if price and rate and row.get("quantity"):
            out["now"], out["live"] = price * rate * row["quantity"], True
        out["name"], out["kind"] = i.get("longName") or i.get("shortName") or row["ticker"], i.get("quoteType") or ""
        out["income"] = (out["now"] or 0) * (num(i.get("dividendYield")) or 0) / 100
        if out["kind"] == "ETF":
            out["country"] = "Inside funds"
            out["sectors"] = {k.replace("_", " ").title().replace("Realestate", "Real Estate"): v
                              for k, v in (t.funds_data.sector_weightings or {}).items()}
            top = t.funds_data.top_holdings
            out["inside"] = {str(k): float(v) for k, v in top["Holding Percent"].items()}
        else:
            out["country"], out["sectors"] = i.get("country") or "Unknown", {i.get("sector") or "Unknown": 1.0}
        closes = t.history(period="1y")["Close"].dropna()
        closes.index = closes.index.tz_localize(None).normalize()
        if ccy != "GBP":
            fx = yf.Ticker(f"{ccy}GBP=X").history(period="1y")["Close"].dropna()
            fx.index = fx.index.tz_localize(None).normalize()
            closes = closes * fx.reindex(closes.index, method="ffill").bfill()
        out["closes"] = closes
    except Exception:  # one bad holding shouldn't hide the rest
        out["problem"] = True
    out["now"] = out["now"] or row.get("cost") or 0.0
    return out


def load(rows: List[dict]) -> List[dict]:
    with ThreadPoolExecutor(2) as pool:
        return list(pool.map(_load, rows))


def risk(holdings: List[dict], benchmark: pd.Series) -> dict:
    """How today's mix would have behaved over the past year, against the S&P 500 fund."""
    w = weights(holdings)
    usable = {h["ticker"]: h["closes"] for h in holdings if h["closes"] is not None and len(h["closes"]) > 100}
    if not usable or sum(w[t] for t in usable) < 0.8:
        return {}
    frame = pd.DataFrame({**usable, "_fund": benchmark}).ffill().dropna()
    daily = frame.pct_change().dropna()
    share = pd.Series({t: w[t] for t in usable})
    mix = (daily[list(usable)] * (share / share.sum())).sum(axis=1)
    curve, fund = (1 + mix).cumprod(), (1 + daily["_fund"]).cumprod()
    return {"return": curve.iloc[-1] - 1, "fund_return": fund.iloc[-1] - 1, "swing": mix.std() * 252 ** 0.5,
            "fund_swing": daily["_fund"].std() * 252 ** 0.5, "worst_fall": (curve / curve.cummax() - 1).min(),
            "curve": pd.DataFrame({"Your mix": curve * 100, "S&P 500 fund": fund * 100})}


def benchmark() -> pd.Series:
    import yfinance as yf
    closes = yf.Ticker(BENCHMARK).history(period="1y")["Close"].dropna()
    closes.index = closes.index.tz_localize(None).normalize()
    return closes


def summary(holdings: List[dict]) -> dict:
    total = sum(h["now"] for h in holdings)
    if not total:
        return {}
    sectors, countries, companies, notes = {}, {}, {}, []
    for h in holdings:
        w = h["now"] / total
        for s, part in h["sectors"].items():
            sectors[s] = sectors.get(s, 0) + w * part
        countries[h["country"]] = countries.get(h["country"], 0) + w
        for t, part in (h["inside"] or ({h["ticker"]: 1.0} if h["kind"] == "EQUITY" else {})).items():
            companies[t] = companies.get(t, 0) + w * part
    for h in holdings:
        if h["kind"] == "EQUITY" and h["now"] / total > 0.05:
            notes.append(f"{h['name']} is {h['now'] / total:.0%} of your portfolio. One bad result there would hurt.")
        inside = companies.get(h["ticker"], 0) - h["now"] / total
        if h["kind"] == "EQUITY" and inside > 0.005:
            notes.append(f"You also own {h['name']} through your funds, so your real exposure is {companies[h['ticker']]:.1%}.")
    for s, part in sectors.items():
        if part > 0.35:
            notes.append(f"{part:.0%} of your money is in {s}, counting what's inside your funds.")
    if any(h.get("problem") for h in holdings):
        notes.append("Some holdings couldn't be fully loaded: " + ", ".join(h["ticker"] for h in holdings if h.get("problem")) + ".")
    known = [h for h in holdings if h.get("cost")]
    cost = sum(h["cost"] for h in known)
    ordered = lambda d: dict(sorted(d.items(), key=lambda x: -x[1]))
    return {"total": total, "cost": cost, "gain": sum(h["now"] for h in known) - cost, "income": sum(h["income"] for h in holdings),
            "sectors": ordered(sectors), "countries": ordered(countries), "companies": ordered(companies), "notes": notes}
