"""Position sizing and R:R checks from the plan's numeric levels."""
import math
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from .market import SPECS, TFStats
from .schema import MTFAnalysis


@dataclass
class RiskResult:
    stop_ticks: Optional[float] = None
    risk_per_contract: Optional[float] = None
    contracts: Optional[int] = None
    rr: Dict[str, float] = field(default_factory=dict)
    warnings: List[str] = field(default_factory=list)


def evaluate(a: MTFAnalysis, symbol: str, account: float, risk_pct: float,
             snap: Optional[Dict[str, TFStats]] = None) -> RiskResult:
    r = RiskResult()
    lv, plan = a.final_plan.levels, a.final_plan
    if plan.direction == "No trade (wait)" or lv.entry is None or lv.stop is None:
        return r
    tick, usd, _ = SPECS[symbol]
    long = plan.direction == "Long"
    risk = (lv.entry - lv.stop) if long else (lv.stop - lv.entry)
    if risk <= 0:
        r.warnings.append("Stop is on the wrong side of entry — plan rejected.")
        plan.direction, plan.verdict = "No trade (wait)", "Neutral / Wait"
        a.rating.score = min(a.rating.score, 3)
        return r
    r.stop_ticks = round(risk / tick)
    r.risk_per_contract = r.stop_ticks * usd
    budget = account * risk_pct / 100
    r.contracts = math.floor(budget / r.risk_per_contract)
    if r.contracts == 0:
        r.warnings.append(f"1 contract risks ${r.risk_per_contract:.0f} > budget ${budget:.0f}; use the micro contract or skip.")
    for name in ("tp1", "tp2", "final_tp"):
        t = getattr(lv, name)
        if t is not None:
            r.rr[name] = round(((t - lv.entry) if long else (lv.entry - t)) / risk, 2)
    rr1 = r.rr.get("tp1")
    if rr1 is not None and rr1 < 1.0:
        a.rating.score = min(a.rating.score, 4); r.warnings.append(f"TP1 only {rr1}R — rating capped at 4.")
    elif rr1 is not None and rr1 < 1.5:
        a.rating.score = min(a.rating.score, 6); r.warnings.append(f"TP1 only {rr1}R — rating capped at 6.")
    if a.rating.score < 8 and plan.verdict.startswith("Strong"):
        plan.verdict = "Buy" if long else "Sell"
    if snap and "M5" in snap:
        m5 = snap["M5"]
        if abs(lv.entry - m5.last) > 3 * max(m5.atr14, tick):
            r.warnings.append(f"Entry {lv.entry} is far from data-feed price {m5.last:.2f} — check the symbol/contract "
                              "or that the screenshot is current.")
        if r.stop_ticks * tick < 0.5 * m5.atr14:
            r.warnings.append(f"Stop ({risk:.2f}) is under half the M5 ATR ({m5.atr14:.2f}) — likely to be hit by noise.")
    return r
