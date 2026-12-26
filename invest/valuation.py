"""Rating, fair value and entry range. All arithmetic lives here so it is repeatable and testable."""
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from .data import Facts
from .schema import Assessment, Assumptions

YEARS = 5
REQUIRED_RETURN = 0.10  # yearly return demanded for the risk of owning a single stock
WEIGHTS = {"business_quality": 0.25, "growth": 0.15, "financial_health": 0.20, "valuation": 0.25, "safety": 0.15}
SAFETY_MARGIN = {"Low": 0.15, "Medium": 0.25, "High": 0.35, "Very high": 0.50}
MAX_POSITION = {"Low": 0.08, "Medium": 0.05, "High": 0.02, "Very high": 0.01}


@dataclass
class Result:
    rating: float
    verdict: str
    scores: Dict[str, float]
    max_position: float
    fair: Dict[str, float] = field(default_factory=dict)  # bear / base / bull, value today per share
    expected_return: Optional[float] = None               # yearly, base case, including dividends
    entry_low: Optional[float] = None
    entry_high: Optional[float] = None
    growth_priced_in: Optional[float] = None
    notes: List[str] = field(default_factory=list)


def clamp(x, lo, hi):
    return max(lo, min(hi, x))


def bounded(a: Assumptions):
    return (clamp(a.revenue_growth, -0.30, 0.60), clamp(a.net_margin, -0.50, 0.60),
            clamp(a.exit_pe, 4, 40), clamp(a.yearly_dilution, -0.05, 0.30))


def future_price(a: Assumptions, revenue_per_share: float) -> float:
    g, margin, pe, dilution = bounded(a)
    return max(0.0, revenue_per_share * ((1 + g) / (1 + dilution)) ** YEARS * margin * pe)


def valuation_score(yearly_return: float) -> float:
    """0% a year scores 3, 10% scores 7, 17.5% or more scores 10."""
    return round(clamp(3 + yearly_return * 40, 1, 10), 1)


def evaluate(f: Facts, a: Assessment) -> Result:
    scores = {k: float(clamp(getattr(a, k).score, 1, 10)) for k in WEIGHTS if k != "valuation"}
    r = Result(rating=0, verdict="", scores=scores, max_position=MAX_POSITION[a.risk_level])

    shares = f.shares
    if shares and a.diluted_shares and shares < a.diluted_shares <= shares * 3:
        if a.diluted_shares > shares * 1.1:
            r.notes.append(f"Research found {a.diluted_shares / 1e6:,.0f}m diluted shares against the data feed's "
                           f"{shares / 1e6:,.0f}m. The higher number was used.")
        shares = a.diluted_shares

    if not a.valuation_method_suitable:
        r.notes.append("This type of company needs a different valuation method, so no entry range is given.")
    elif f.revenue and shares:
        rps = f.revenue / shares
        discount = max(REQUIRED_RETURN - f.dividend_yield, 0.03)
        cases = sorted((future_price(x, rps) for x in (a.bear, a.base, a.bull)))
        if cases[1] != future_price(a.base, rps):
            r.notes.append("The bear, base and bull assumptions came back out of order and were re-sorted.")
        r.fair = {k: v / (1 + discount) ** YEARS for k, v in zip(("bear", "base", "bull"), cases)}
        r.expected_return = (cases[1] / f.price) ** (1 / YEARS) - 1 + f.dividend_yield
        scores["valuation"] = valuation_score(r.expected_return)
        if r.fair["base"] > 0:
            r.entry_high = r.fair["base"] * (1 - SAFETY_MARGIN[a.risk_level])
            r.entry_low = r.entry_high * 0.85
            _, margin, pe, dilution = bounded(a.base)
            if margin > 0:
                needed = f.price * (1 + discount) ** YEARS / (rps * margin * pe)
                r.growth_priced_in = needed ** (1 / YEARS) * (1 + dilution) - 1
        else:
            r.notes.append("The base case has no profit in five years, so there is no sensible entry price.")
    else:
        r.notes.append("Not enough data for a fair value or entry range.")

    used = {k: w for k, w in WEIGHTS.items() if k in scores}
    r.rating = sum(scores[k] * w for k, w in used.items()) / sum(used.values())
    if a.going_concern_or_fraud_flag:
        r.rating = min(r.rating, 3.0)
        r.notes.append("Rating capped at 3 because of a going-concern, accounting or fraud concern.")
    elif scores["financial_health"] <= 2:
        r.rating = min(r.rating, 4.0)
        r.notes.append("Rating capped at 4 because the finances look fragile.")
    r.rating = round(r.rating, 1)

    if r.rating < 5.5:
        r.verdict = "Avoid for now"
    elif "valuation" not in scores:
        r.verdict = "No price view"
    elif r.entry_high is None or f.price > r.entry_high:
        r.verdict = "Watch: wait for a better price"
    elif r.rating >= 7 and a.confidence != "Low":
        r.verdict = "Buy candidate"
    else:
        r.verdict = "Possible small position"
    return r
