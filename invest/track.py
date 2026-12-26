"""Rating log and score history, compared with an S&P 500 fund (VUAG). In pounds, dividends included."""
import datetime as dt
import json
from pathlib import Path
from typing import List

from .data import Facts
from .metrics import quality, quality_total

LOG = Path("ratings.jsonl")
BENCHMARK = "VUAG.L"
REPORTING_DELAY = 120  # days after year end before the accounts would have been public


def save(entry: dict, path: Path = LOG) -> None:
    with path.open("a") as fh:
        fh.write(json.dumps(entry) + "\n")


def parse(text: str) -> List[dict]:
    rows = [json.loads(line) for line in text.splitlines() if line.strip()]
    for r in rows:
        dt.date.fromisoformat(r["date"])
        str(r["ticker"]), str(r["currency"]), str(r["verdict"])
    return rows


def load(path: Path = LOG) -> List[dict]:
    return parse(path.read_text()) if path.exists() else []


def growth(ticker: str, start: str) -> float:
    """Total return since the first close on or after `start`."""
    import yfinance as yf
    closes = yf.Ticker(ticker).history(start=start, auto_adjust=True)["Close"].dropna()
    if closes.empty:
        raise ValueError(f"no prices for {ticker} since {start}")
    return float(closes.iloc[-1] / closes.iloc[0])


def compare(entry: dict, growth=growth) -> dict:
    fx = 1.0 if entry["currency"] == "GBP" else growth(f"{entry['currency']}GBP=X", entry["date"])
    stock = growth(entry["ticker"], entry["date"]) * fx - 1
    fund = growth(BENCHMARK, entry["date"]) - 1
    return {"stock": stock, "fund": fund, "difference": stock - fund}


def backtest(f: Facts, growth=growth) -> List[dict]:
    """Quality score using only accounts public at the time, then what the share did up to today."""
    rows = []
    for i in range(len(f.years) - 1):
        start = dt.date.fromisoformat(f.years[i]["year_end"]) + dt.timedelta(days=REPORTING_DELAY)
        score = quality_total(quality(f.years[i:], f.info.get("sector") or ""))
        if score is None or start > dt.date.today() - dt.timedelta(days=90):
            continue
        c = compare({"ticker": f.ticker, "currency": f.currency, "date": start.isoformat()}, growth)
        rows.append({"Scored on": start.isoformat(), "Quality score": score, "Share since": c["stock"],
                     "S&P 500 fund since": c["fund"]})
    return rows
