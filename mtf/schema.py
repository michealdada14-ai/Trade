"""Structured output schema for a multi-timeframe (H1 / M15 / M5) analysis."""
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

Timeframe = Literal["H1", "M15", "M5"]
Verdict = Literal["Strong Buy", "Buy", "Neutral / Wait", "Sell", "Strong Sell"]
Direction = Literal["Long", "Short", "No trade (wait)"]
Level3 = Literal["Low", "Medium", "High"]


class ChartRead(BaseModel):
    timeframe: Timeframe
    readable: bool = Field(description="False if the screenshot is missing, cropped, blurry or the price axis is unreadable.")
    instrument: Optional[str] = Field(description="Symbol if visible on the chart, else null.")
    trend: Literal["Bullish", "Bearish", "Ranging", "Unclear"]
    structure: str = Field(description="Visible market structure, e.g. 'HH/HL, last HL at 2341.5', 'BOS down below 1.0850'.")
    key_levels: List[str] = Field(description="Support/resistance/supply/demand/liquidity levels read from the price axis, with the price.")
    visible_indicators: List[str] = Field(description="Only indicators actually drawn on the chart (e.g. 'EMA 50 sloping up, price above').")
    notes: str


class Scenario(BaseModel):
    description: str
    likelihood: Level3
    trigger: str = Field(description="The visible price event that would activate this scenario.")


class TradeManagement(BaseModel):
    stop_loss: str = Field(description="Price and the structural reason (beyond which swing/zone).")
    break_even: str = Field(description="When to move the stop to entry, e.g. 'after M5 closes above 2350 / at 1R'.")
    trailing_stop: str = Field(description="Trailing method, e.g. 'trail behind each new M5 higher low'.")
    tp1: str
    tp2: str
    final_tp: str
    max_drawdown: str = Field(description="Max adverse move / loss tolerated on the whole position (incl. stacked adds) before exiting.")
    stop_stacking_when: str = Field(description="Exact conditions under which no further positions are added.")


class Rating(BaseModel):
    score: int = Field(description="1-10 trade quality score. 1-3 avoid, 4-5 weak, 6-7 acceptable, 8-10 high quality.")
    rationale: str
    invalidation: List[str] = Field(description="Visible price events that invalidate the setup.")
    avoid_when: List[str] = Field(description="Conditions under which this trade should not be taken (news, session, spread, conflict...).")


class PriceLevels(BaseModel):
    entry: Optional[float] = Field(description="Numeric entry price; null if no trade.")
    stop: Optional[float]
    tp1: Optional[float]
    tp2: Optional[float]
    final_tp: Optional[float]


class FinalPlan(BaseModel):
    levels: PriceLevels
    h1_bias: str
    m15_setup: str
    m5_confirmation: str = Field(description="The M5 trigger required before entry, and whether it is already present.")
    direction: Direction
    entry: str
    stacking_zone: str = Field(description="Zone where adding to the position is allowed, or 'None'.")
    stop: str
    targets: str
    break_even: str
    trailing: str
    confidence: Level3
    verdict: Verdict


class MTFAnalysis(BaseModel):
    charts: List[ChartRead]
    timeframe_alignment: Literal["Aligned", "Partially aligned", "Conflicting"]
    alignment_explanation: str
    reversal_confirmed_against_h1: bool = Field(description="True only if a reversal against the H1 trend is clearly confirmed by visible structure.")
    confirmed_observations: List[str] = Field(description="Facts directly visible on the screenshots.")
    probable_scenarios: List[Scenario] = Field(description="Interpretations / what is likely, clearly separated from facts.")
    missing_information: List[str] = Field(description="What is unclear or missing (unreadable axis, missing timeframe, no volume, etc.).")
    trade_management: TradeManagement
    rating: Rating
    final_plan: FinalPlan
