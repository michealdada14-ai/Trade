"""Stock screener using Yahoo's free screening service."""
from typing import List

from .ai import Screen
from .data import DataError, major_units, num

EXCHANGES = {"UK": ("gb", ["LSE"]), "US": ("us", ["NMS", "NYQ"])}
LIMITS = [("min_revenue_growth", "gt", "totalrevenues1yrgrowth.lasttwelvemonths", "sales growth above {:g}%"),
          ("min_eps_growth", "gt", "epsgrowth.lasttwelvemonths", "earnings per share growth above {:g}%"),
          ("min_return_on_capital", "gt", "returnontotalcapital.lasttwelvemonths", "return on capital above {:g}%"),
          ("max_debt_to_equity", "lt", "totaldebtequity.lasttwelvemonths", "debt below {:g}% of equity"),
          ("min_dividend_yield", "gt", "forward_dividend_yield", "dividend yield above {:g}%")]


def describe(s: Screen) -> List[str]:
    out = [f"{s.region} listed"] + ([s.sector] if s.sector else [])
    if s.min_market_cap_bn:
        out.append(f"worth over {s.min_market_cap_bn:g}bn")
    if s.max_market_cap_bn:
        out.append(f"worth under {s.max_market_cap_bn:g}bn")
    if s.max_pe:
        out.append(f"P/E below {s.max_pe:g}")
    out += [text.format(getattr(s, key)) for key, _, _, text in LIMITS if getattr(s, key) is not None]
    return out + (["positive free cash flow"] if s.positive_free_cash_flow else [])


def build_query(s: Screen):
    from yfinance import EquityQuery as Q
    region, exchanges = EXCHANGES[s.region]
    parts = [Q("eq", ["region", region]), Q("is-in", ["exchange", *exchanges]),
             Q("gt", ["intradaymarketcap", (s.min_market_cap_bn or 0.3) * 1e9])]
    if s.max_market_cap_bn:
        parts.append(Q("lt", ["intradaymarketcap", s.max_market_cap_bn * 1e9]))
    if s.sector:
        parts.append(Q("eq", ["sector", s.sector]))
    if s.max_pe:
        parts.append(Q("btwn", ["peratio.lasttwelvemonths", 0.1, s.max_pe]))
    for key, op, name, _ in LIMITS:
        if getattr(s, key) is not None:
            parts.append(Q(op, [name, getattr(s, key)]))
    if s.positive_free_cash_flow:
        parts.append(Q("gt", ["leveredfreecashflow.lasttwelvemonths", 0]))
    return Q("and", parts)


def run(s: Screen, size: int = 20) -> List[dict]:
    import yfinance as yf
    try:
        quotes = yf.screen(build_query(s), sortField="intradaymarketcap", sortAsc=False, size=size)["quotes"]
    except Exception as e:
        raise DataError(f"The screener didn't respond ({type(e).__name__}). Try again in a minute.") from e
    out = []
    for q in quotes:
        price, ccy = major_units(num(q.get("regularMarketPrice")) or 0, q.get("currency") or "")
        out.append({"Ticker": q["symbol"], "Company": q.get("longName") or q.get("shortName") or "", "Price": f"{price:,.2f} {ccy}",
                    "Value (bn)": round((num(q.get("marketCap")) or 0) / 1e9, 1), "P/E": num(q.get("trailingPE")),
                    "Dividend %": num(q.get("dividendYield"))})
    return out
