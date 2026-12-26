"""Fair value, forecasts, entry range and verdict. Repeatable arithmetic, with every assumption adjustable."""
from dataclasses import dataclass, field
from statistics import median
from typing import Dict, List, Optional

from pydantic import BaseModel, Field

from .data import Facts
from .metrics import Flag, cagr, col, longest, ratio, scale

YEARS = 5
REQUIRED_RETURN = 0.10  # yearly return demanded for the risk of owning a single stock
LONG_RUN_GROWTH = 0.03
LEVELS = ["Low", "Medium", "High", "Very high"]
SAFETY_MARGIN = dict(zip(LEVELS, (0.15, 0.25, 0.35, 0.50)))
MAX_POSITION = dict(zip(LEVELS, (0.08, 0.05, 0.02, 0.01)))
RISK_SCORE = dict(zip(LEVELS, (85, 65, 35, 15)))
ATTRACTIVENESS_WEIGHTS = {"Valuation": 0.55, "Business quality": 0.30, "Risk": 0.15}


class Assumptions(BaseModel):
    revenue_growth: float = Field(description="Average yearly revenue growth over 5 years as a fraction, e.g. 0.12.")
    net_margin: float = Field(description="Sustainable net profit margin in year 5 as a fraction.")
    exit_pe: float = Field(description="Price/earnings multiple the market would plausibly pay in year 5.")
    yearly_dilution: float = Field(description="Yearly change in share count as a fraction; negative for buybacks.")


@dataclass
class Result:
    quality: Optional[int]
    attractiveness: Optional[int]
    verdict: str
    risk_level: str
    max_position: float
    parts: Dict[str, float] = field(default_factory=dict)  # attractiveness components, out of 100
    fair: Dict[str, float] = field(default_factory=dict)   # bear / base / bull, value today per share
    dcf: Optional[float] = None
    label: str = "No fair value"
    upside: Optional[float] = None
    margin_of_safety: Optional[float] = None
    expected_return: Optional[float] = None
    entry_low: Optional[float] = None
    entry_high: Optional[float] = None
    growth_priced_in: Optional[float] = None
    notes: List[str] = field(default_factory=list)


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


def bounded(a: Assumptions):
    return (clamp(a.revenue_growth, -0.30, 0.60), clamp(a.net_margin, -0.50, 0.60),
            clamp(a.exit_pe, 4, 40), clamp(a.yearly_dilution, -0.05, 0.30))


def starting_assumptions(f: Facts) -> Optional[Dict[str, Assumptions]]:
    """Cautious bear/base/bull cases from past growth, analyst forecasts and today's margin."""
    revenue = col(f.years, "revenue")
    known = [cagr(revenue, min(3, longest(revenue)) or 1), f.info.get("revenueGrowth"),
             next((e.get("revenue_growth") for e in f.estimates if e["period"] == "Next year"), None)]
    known = [g for g in known if g is not None]
    past = [m for m in (ratio(y.get("net_income"), y.get("revenue")) for y in f.years) if m is not None]
    margin = f.info.get("profitMargins")
    if margin is None and past:
        margin = past[0]
    if margin and past:
        margin = min(margin, (margin + sum(past)) / (len(past) + 1))  # record margins rarely last
    if not known or not margin or margin <= 0:
        return None
    growth = clamp(median(known) * 0.6, -0.05, 0.25)  # fast growth usually fades
    pes = [p["pe"] for p in f.pe_history if p["pe"] < 80]
    pe = clamp((median(pes) + 18) / 2 if pes else 18, 10, 25)
    shares = col(f.years, "diluted_shares")
    dilution = clamp(cagr(shares, min(3, longest(shares)) or 1) or 0, -0.03, 0.10)

    def case(g, m, p):
        return Assumptions(revenue_growth=round(g, 3), net_margin=round(m, 3), exit_pe=round(p, 1),
                           yearly_dilution=round(dilution, 3))
    return {"bear": case(min(growth * 0.3, growth - 0.03), margin * 0.7, pe * 0.7), "base": case(growth, margin * 0.95, pe),
            "bull": case(max(growth * 1.4, growth + 0.03), margin * 1.1, pe * 1.2)}


def future_price(a: Assumptions, revenue_per_share: float) -> float:
    g, margin, pe, dilution = bounded(a)
    return max(0.0, revenue_per_share * ((1 + g) / (1 + dilution)) ** YEARS * margin * pe)


def fair_value(f: Facts, a: Assumptions, required: float = REQUIRED_RETURN) -> Optional[float]:
    if not f.revenue or not f.shares:
        return None
    discount = max(required - f.dividend_yield, 0.03)
    return future_price(a, f.revenue / f.shares) / (1 + discount) ** YEARS


def growth_in_year(g: float, year: int) -> float:
    """Steady for 5 years, then fading to long-run growth by year 15."""
    return g if year <= YEARS else g + (LONG_RUN_GROWTH - g) * (year - YEARS) / 10


def forecast(f: Facts, a: Assumptions, years: int = 15) -> List[dict]:
    """Revenue, profit, cash and per-share earnings in the price currency. Year 0 is the last 12 months."""
    g, margin, _, dilution = bounded(a)
    start = f.info.get("profitMargins")
    start = margin if start is None else start
    past = [c for c in (ratio(y.get("free_cash_flow"), y.get("net_income")) for y in f.years[:4]) if c is not None]
    conversion = clamp(sum(past) / len(past), 0.3, 1.2) if past else 0.8
    revenue, shares, rows = f.revenue, f.shares, []
    for year in range(years + 1):
        if year:
            revenue *= 1 + growth_in_year(g, year)
            shares *= 1 + (dilution if year <= YEARS else 0)
        m = start + (margin - start) * min(year, YEARS) / YEARS
        rows.append({"year": year, "revenue": revenue, "profit": revenue * m, "eps": revenue * m / shares,
                     "fcf": revenue * m * conversion})
    return rows


def dcf_value(f: Facts, a: Assumptions, required: float = REQUIRED_RETURN) -> Optional[float]:
    """Second opinion: add up 15 years of discounted cash flow plus a terminal value."""
    if not f.revenue or not f.shares or not (f.years and (f.years[0].get("free_cash_flow") or 0) > 0) or bounded(a)[1] <= 0:
        return None
    rows = forecast(f, a)
    total = sum(r["fcf"] / (1 + required) ** r["year"] for r in rows[1:])
    total += rows[-1]["fcf"] * (1 + LONG_RUN_GROWTH) / (required - LONG_RUN_GROWTH) / (1 + required) ** rows[-1]["year"]
    net_cash = ((f.info.get("totalCash") or 0) - (f.info.get("totalDebt") or 0)) * f.fx
    diluted = f.shares * (1 + bounded(a)[3]) ** YEARS
    return max(0.0, (total + net_cash) / diluted)


def sensitivity(f: Facts, a: Assumptions) -> List[dict]:
    """Fair value for different growth rates and exit multiples."""
    _, _, pe, _ = bounded(a)
    pes = [clamp(pe * k, 4, 40) for k in (0.75, 1, 1.25)]
    return [{"Growth a year": f"{g:.0%}", **{f"P/E {p:.0f}": fair_value(f, a.model_copy(update={"revenue_growth": g, "exit_pe": p}))
                                             for p in pes}} for g in (0, 0.05, 0.10, 0.15, 0.20, 0.30)]


def risk_floor(flags: List[Flag]) -> str:
    """The AI can call a company riskier than the figures suggest, but not safer."""
    high = sum(x.severity == "High" for x in flags)
    return LEVELS[min(3, high + 1)] if high else ("Medium" if flags else "Low")


def evaluate(f: Facts, quality: Optional[int], cases: Optional[Dict[str, Assumptions]], flags: List[Flag],
             risk_level: str = "Low", confidence: str = "Medium", severe: bool = False, suitable: bool = True) -> Result:
    risk = max(risk_level, risk_floor(flags), key=LEVELS.index)
    r = Result(quality, None, "", risk, MAX_POSITION[risk], {"Risk": RISK_SCORE[risk]})
    if quality is not None:
        r.parts["Business quality"] = quality
    if f.info.get("sector") in ("Financial Services", "Real Estate"):
        suitable = False
    if not suitable:
        r.notes.append("Banks, insurers, property and similar companies need a different valuation method, so no fair value is given.")
    elif not cases:
        r.notes.append("It doesn't make a profit yet or data is missing, so the figures alone can't support a fair value.")
    elif not f.revenue or not f.shares:
        r.notes.append("Not enough data for a fair value or entry range.")
    else:
        values = sorted(fair_value(f, cases[k]) for k in ("bear", "base", "bull"))
        if values[1] != fair_value(f, cases["base"]):
            r.notes.append("The bear, base and bull cases came back out of order and were re-sorted.")
        r.fair = dict(zip(("bear", "base", "bull"), values))
        r.dcf, earnings_value = dcf_value(f, cases["base"]), values[1]
        if r.dcf:  # average the two methods and move the whole range with it
            shift = (earnings_value + r.dcf) / 2 / earnings_value
            r.fair = {k: v * shift for k, v in r.fair.items()}
        base, discount = r.fair["base"], max(REQUIRED_RETURN - f.dividend_yield, 0.03)
        r.upside = base / f.price - 1
        r.label = "Undervalued" if r.upside > 0.15 else "Overvalued" if r.upside < -0.15 else "Fairly valued"
        r.expected_return = (base * (1 + discount) ** YEARS / f.price) ** (1 / YEARS) - 1 + f.dividend_yield
        r.parts["Valuation"] = round(scale(r.expected_return, (-0.05, 5), (0, 25), (0.05, 45), (0.10, 65), (0.20, 95)))
        if base > 0:
            r.margin_of_safety = 1 - f.price / base
            r.entry_high = base * (1 - SAFETY_MARGIN[risk])
            r.entry_low = r.entry_high * 0.85
            _, margin, pe, dilution = bounded(cases["base"])
            if margin > 0:
                needed = f.price * (1 + discount) ** YEARS / (f.revenue / f.shares * margin * pe)
                r.growth_priced_in = needed ** (1 / YEARS) * (1 + dilution) - 1
        else:
            r.notes.append("The base case has no profit in five years, so there is no sensible entry price.")
        if r.dcf and not 0.6 < r.dcf / earnings_value < 1.67:
            r.notes.append("The two valuation methods disagree a lot, so treat the fair value as very uncertain.")

        if r.upside > 0.75:
            r.parts["Valuation"] = min(r.parts["Valuation"], 60)
            r.notes.append("The estimate is far above today's price. That usually means the market expects profits to fall, or the "
                           "assumptions are too kind, so check them before trusting it.")

    if "Valuation" in r.parts:
        used = {k: w for k, w in ATTRACTIVENESS_WEIGHTS.items() if k in r.parts}
        r.attractiveness = round(sum(r.parts[k] * w for k, w in used.items()) / sum(used.values()))
    if severe:
        r.attractiveness = min(r.attractiveness or 20, 20)
        r.notes.append("Score capped at 20 because of a going-concern, accounting or fraud concern.")

    if severe or quality is None or quality < 45:
        r.verdict = "Avoid for now" if severe or quality is not None else "Not enough data"
    elif not r.fair:
        r.verdict = "No price view"
    elif r.entry_high is None or f.price > r.entry_high:
        r.verdict = "Watch: wait for a better price"
    elif quality >= 65 and confidence != "Low" and risk in LEVELS[:2] and r.upside <= 0.75:
        r.verdict = "Buy candidate"
    else:
        r.verdict = "Possible small position"
    return r
