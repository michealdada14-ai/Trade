"""Ratios, trends, scores and red flags, all calculated from reported figures. No AI involved."""
from dataclasses import dataclass
from typing import Dict, List, Optional

from .data import Facts

QUALITY_WEIGHTS = {"Profitability": 0.30, "Financial health": 0.25, "Growth": 0.25, "Management efficiency": 0.20}


@dataclass
class Metric:
    group: str
    name: str
    value: str
    meaning: str
    trend: str  # Improving, Deteriorating, Stable or Not enough data


@dataclass
class Flag:
    title: str
    severity: str  # Low, Medium, High
    evidence: str


def ratio(a, b) -> Optional[float]:
    return a / b if a is not None and b is not None and b > 0 else None


def cagr(values: List[Optional[float]], years: int) -> Optional[float]:
    """Yearly growth over `years`, from a newest-first list. Undefined if either end is zero or negative."""
    if len(values) <= years or not values[0] or not values[years] or values[0] <= 0 or values[years] <= 0:
        return None
    return (values[0] / values[years]) ** (1 / years) - 1


def col(years: List[dict], key: str) -> list:
    return [y.get(key) for y in years]


def longest(values: list) -> int:
    """How many yearly steps back the oldest usable value is."""
    return max((i for i, v in enumerate(values) if v and v > 0), default=0)


def ratios(years: List[dict]) -> Dict[str, list]:
    def each(fn):
        return [fn(y) for y in years]

    def roic(y):
        ebit = y.get("operating_income")
        tax = y.get("tax_rate") if y.get("tax_rate") is not None else 0.25
        return ratio(ebit * (1 - tax) if ebit is not None else None, y.get("invested_capital"))

    def cover(y):
        return ratio(y.get("operating_income"), y.get("interest"))
    return {"op_margin": each(lambda y: ratio(y.get("operating_income"), y.get("revenue"))),
            "net_margin": each(lambda y: ratio(y.get("net_income"), y.get("revenue"))),
            "fcf_margin": each(lambda y: ratio(y.get("free_cash_flow"), y.get("revenue"))),
            "roe": each(lambda y: ratio(y.get("net_income"), y.get("equity"))),
            "roic": each(roic), "cover": each(cover),
            "debt_equity": each(lambda y: ratio(y.get("debt"), y.get("equity"))),
            "current": each(lambda y: ratio(y.get("current_assets"), y.get("current_liabilities"))),
            "stock_pay": each(lambda y: ratio(y.get("stock_pay"), y.get("revenue")))}


def trend(values: list, higher_is_better: bool = True, tolerance: float = 0.05) -> str:
    """Latest value against the average of earlier years."""
    known = [v for v in values if v is not None]
    if len(known) < 2 or values[0] is None:
        return "Not enough data"
    before = sum(known[1:]) / len(known[1:])
    change = (known[0] - before) / max(abs(before), 1e-9)
    if abs(change) <= tolerance:
        return "Stable"
    return "Improving" if (change > 0) == higher_is_better else "Deteriorating"


def big(x: Optional[float], ccy: str) -> str:
    if x is None:
        return "No data"
    for size, unit in ((1e12, "tn"), (1e9, "bn"), (1e6, "m")):
        if abs(x) >= size:
            return f"{x / size:,.1f}{unit} {ccy}"
    return f"{x:,.0f} {ccy}"


def pct(x: Optional[float]) -> str:
    return "No data" if x is None else f"{x:.1%}"


def times(x: Optional[float]) -> str:
    return "No data" if x is None else f"{x:.1f}x"


def table(f: Facts) -> List[Metric]:
    y, r, i, ccy = f.years, ratios(f.years), f.info, f.info.get("accounts_currency", "")
    out = []

    def add(group, name, value, meaning, direction="Not enough data"):
        out.append(Metric(group, name, value, meaning, direction))

    for key, label, meaning in (("revenue", "Revenue growth", "How fast sales are growing each year."),
                                ("net_income", "Net income growth", "How fast profit after all costs is growing."),
                                ("eps", "Earnings per share growth", "Profit growth for each share you own.")):
        v = col(y, key)
        n = longest(v)
        parts = [f"{pct(cagr(v, k))} over {k} year{'s' if k > 1 else ''}" for k in sorted({1, 3, n} - {0})
                 if cagr(v, k) is not None]
        add("Performance", label, ", ".join(parts) or "Not meaningful (losses or gaps)", meaning, trend(v))
    add("Performance", "Free cash flow", big(col(y, "free_cash_flow")[0] if y else None, ccy),
        "Cash left after running and investing in the business.", trend(col(y, "free_cash_flow")))
    for key, label, fmt, meaning, up in (
            ("op_margin", "Operating margin", pct, "Profit from each pound of sales before interest and tax.", True),
            ("roe", "Return on equity", pct, "Profit made on shareholders' money. High debt can inflate it.", True),
            ("roic", "Return on invested capital", pct, "Profit on all money put in. Above about 10% is good.", True),
            ("debt_equity", "Debt to equity", times, "Borrowing compared with shareholders' money. Lower is safer.", False),
            ("current", "Current ratio", times, "Short-term assets against bills due within a year. Above 1 is safer.", True)):
        add("Performance", label, fmt(r[key][0] if y else None), meaning, trend(r[key], up))
    latest = y[0] if y else {}
    add("Performance", "Cash and debt", f"{big(latest.get('cash'), ccy)} cash, {big(latest.get('debt'), ccy)} debt",
        "What it could pay back today against what it owes.")

    fcf_yield = ratio((i.get("freeCashflow") or 0) * (f.fx or 0) or None, f.market_cap)
    peg = i.get("trailingPegRatio") or i.get("pegRatio")
    for name, value, meaning in (
            ("P/E", times(i.get("trailingPE")), "Price for every £1 or $1 of last year's profit."),
            ("Forward P/E", times(i.get("forwardPE")), "Price for every £1 or $1 of expected profit."),
            ("PEG", "No data" if peg is None else f"{peg:.2f}", "P/E compared with growth. Around 1 or below is cheap."),
            ("Price to sales", times(i.get("priceToSalesTrailing12Months")), "Price for every £1 or $1 of yearly sales."),
            ("Price to book", times(i.get("priceToBook")), "Price against the accounting value of assets."),
            ("EV/EBITDA", times(i.get("enterpriseToEbitda")), "Whole company price, including debt, against core earnings."),
            ("Free cash flow yield", pct(fcf_yield), "Cash generated each year as a share of the price. Higher is cheaper.")):
        add("Valuation", name, value, meaning)
    return out


def scale(x: Optional[float], *points) -> Optional[float]:
    """Straight-line interpolation between (value, score) points."""
    if x is None:
        return None
    if x <= points[0][0]:
        return points[0][1]
    for (x0, s0), (x1, s1) in zip(points, points[1:]):
        if x <= x1:
            return s0 + (s1 - s0) * (x - x0) / (x1 - x0)
    return points[-1][1]


def mean(values) -> Optional[float]:
    known = [v for v in values if v is not None]
    return sum(known) / len(known) if known else None


def quality(years: List[dict], sector: str = "", recent_growth: Optional[float] = None) -> Dict[str, float]:
    """Scores out of 100. `years` is newest first, so passing years[1:] gives last year's view."""
    if not years:
        return {}
    r = ratios(years)
    now = {k: v[0] for k, v in r.items()}
    bank = sector == "Financial Services"  # debt is their raw material, so these ratios don't apply
    latest = years[0]
    if latest.get("equity") is not None and latest["equity"] <= 0:
        now["debt_equity"] = 5.0
    if not latest.get("debt") and latest.get("debt") is not None:
        now["cover"] = 20.0

    def growth(key):
        v = col(years, key)
        return cagr(v, min(3, longest(v)) or 1)
    counts = growth("diluted_shares")
    lossmaking = latest.get("net_income") is not None and latest["net_income"] <= 0
    g = ((0.0, 30), (0.05, 50), (0.10, 65), (0.20, 85), (0.40, 100))
    parts = {
        "Profitability": mean([scale(now["op_margin"], (-0.1, 0), (0, 20), (0.1, 50), (0.2, 75), (0.35, 100)),
                               scale(now["roe"], (-0.1, 0), (0, 20), (0.1, 50), (0.2, 80), (0.35, 100)),
                               None if bank else scale(now["fcf_margin"], (-0.1, 0), (0, 25), (0.1, 60), (0.25, 100))]),
        "Financial health": None if bank else mean([
            scale(now["debt_equity"], (0, 100), (0.5, 75), (1, 55), (2, 30), (4, 0)),
            scale(now["current"], (0.5, 10), (1, 45), (1.5, 70), (2.5, 100)),
            scale(now["cover"], (0, 0), (2, 30), (5, 60), (15, 100))]),
        "Growth": mean([scale(growth("revenue"), (-0.1, 0), *g), scale(recent_growth, (-0.1, 0), *g),
                        10 if lossmaking else scale(growth("eps"), (-0.1, 0), *g)]),
        "Management efficiency": mean([
            None if bank else scale(now["roic"], (-0.05, 0), (0, 20), (0.08, 50), (0.15, 75), (0.3, 100)),
            scale(counts, (-0.03, 100), (0, 75), (0.03, 45), (0.10, 10), (0.2, 0)),
            scale(now["stock_pay"], (0, 90), (0.03, 70), (0.1, 35), (0.25, 0))])}
    return {k: round(v) for k, v in parts.items() if v is not None}


def quality_total(parts: Dict[str, float]) -> Optional[int]:
    if len(parts) < 2:
        return None
    return round(sum(parts[k] * QUALITY_WEIGHTS[k] for k in parts) / sum(QUALITY_WEIGHTS[k] for k in parts))


def red_flags(f: Facts) -> List[Flag]:
    out, r, y = [], ratios(f.years), f.years
    if not y:
        return out
    bank = f.info.get("sector") == "Financial Services"
    now = {k: v[0] for k, v in r.items()}
    revenue, latest = col(y, "revenue"), y[0]
    if (latest.get("net_income") or 0) < 0:
        out.append(Flag("Losing money", "High", f"Net loss of {big(abs(latest['net_income']), f.info['accounts_currency'])} "
                                                f"in the year to {latest['year_end']}."))
    fcf, cash = latest.get("free_cash_flow"), latest.get("cash")
    if fcf is not None and fcf < 0 and not bank:
        runway = cash / -fcf if cash else None
        out.append(Flag("Burning cash", "High" if runway is not None and runway < 2 else "Medium",
                        "Spent more cash than it made last year" + (f", with about {runway:.1f} years of cash at that rate."
                                                                    if runway is not None else ".")))
    if not bank and (latest.get("equity") or 1) <= 0:
        out.append(Flag("Owes more than it owns", "High", f"Shareholders' equity was negative at {latest['year_end']}."))
    elif not bank and now["debt_equity"] is not None and now["debt_equity"] > 1.5:
        out.append(Flag("High debt", "High" if now["debt_equity"] > 3 else "Medium",
                        f"Debt is {now['debt_equity']:.1f}x shareholders' equity."))
    if not bank and now["cover"] is not None and 0 <= now["cover"] < 3 and latest.get("debt"):
        out.append(Flag("Interest is hard to cover", "High" if now["cover"] < 1.5 else "Medium",
                        f"Operating profit covers interest {now['cover']:.1f} times."))
    if len(revenue) > 1 and revenue[0] and revenue[1] and revenue[0] < revenue[1] * 0.98:
        out.append(Flag("Falling sales", "Medium", f"Revenue fell {1 - revenue[0] / revenue[1]:.0%} last year."))
    m = r["op_margin"]
    if len(m) > 1 and None not in m[:2] and m[0] < m[1] - 0.03:
        out.append(Flag("Shrinking margins", "Medium", f"Operating margin went from {m[1]:.1%} to {m[0]:.1%}."))
    shares = col(y, "diluted_shares")
    n = min(3, longest(shares))
    dilution = cagr(shares, n) if n else None
    if dilution is not None and dilution > 0.03:
        out.append(Flag("Shareholders being diluted", "High" if dilution > 0.10 else "Medium",
                        f"Share count has grown about {dilution:.0%} a year, so each share owns less of the company."))
    if now["stock_pay"] is not None and now["stock_pay"] > 0.10:
        out.append(Flag("Heavy share-based pay", "Medium", f"Worth {now['stock_pay']:.0%} of sales."))
    ins = f.insiders
    if ins.get("sold", 0) > 2 * ins.get("bought", 0) and ins.get("held") and ins["sold"] > 0.02 * ins["held"]:
        out.append(Flag("Insiders are selling", "Medium", f"Sold {ins['sold']:,.0f} shares and acquired {ins['bought']:,.0f} "
                                                          "in the last six months."))
    beta = f.info.get("beta")
    if beta and beta > 1.8:
        out.append(Flag("Very volatile share price", "Medium", f"Moves about {beta:.1f} times as much as the market."))
    order = {"High": 0, "Medium": 1, "Low": 2}
    return sorted(out, key=lambda x: order[x.severity])
