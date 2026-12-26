"""What Claude must return. It supplies judgements and assumptions; prices and totals are calculated in code."""
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class CategoryScore(BaseModel):
    score: int = Field(description="1 (very poor) to 10 (exceptional). 5 is average for a listed company.")
    reason: str = Field(description="One or two plain-English sentences citing figures.")


class Assumptions(BaseModel):
    revenue_growth: float = Field(description="Average yearly revenue growth over 5 years as a fraction, e.g. 0.12.")
    net_margin: float = Field(description="Sustainable net profit margin in year 5 as a fraction.")
    exit_pe: float = Field(description="Price/earnings multiple the market would plausibly pay in year 5.")
    yearly_dilution: float = Field(description="Yearly change in share count as a fraction; negative for buybacks.")
    reasoning: str


class Source(BaseModel):
    title: str
    url: str
    date: str = Field(description="Publication date, or 'unknown'.")


class Assessment(BaseModel):
    what_it_does: str = Field(description="Plain-English description, no jargon.")
    business_quality: CategoryScore
    growth: CategoryScore
    financial_health: CategoryScore
    safety: CategoryScore = Field(description="10 = very low risk of permanent loss, 1 = very high risk.")
    risk_level: Literal["Low", "Medium", "High", "Very high"]
    going_concern_or_fraud_flag: bool = Field(description="True only for a sourced going-concern doubt, "
                                                          "accounting investigation or serious fraud allegation.")
    bear: Assumptions
    base: Assumptions
    bull: Assumptions
    valuation_method_suitable: bool = Field(description="False if revenue x margin x P/E is a poor fit, "
                                                        "e.g. banks, insurers, REITs, investment trusts.")
    diluted_shares: Optional[float] = Field(description="Latest fully diluted share count, all classes, in the same units "
                                                        "as the quoted price (ADR equivalents). Null unless sourced.")
    case_for: List[str]
    case_against: List[str]
    would_prove_idea_wrong: List[str] = Field(description="Specific, checkable events or figures.")
    upcoming_events: List[str]
    portfolio_fit: str = Field(description="How it fits the investor's holdings, including overlap with index funds.")
    missing_or_uncertain: List[str]
    confidence: Literal["Low", "Medium", "High"]
    sources: List[Source]
