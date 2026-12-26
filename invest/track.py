"""Rating log, compared with buying an S&P 500 fund (VUAG) on the same day. Everything in GBP, dividends included."""
import datetime as dt
import json
from pathlib import Path
from typing import List

LOG = Path("ratings.jsonl")
BENCHMARK = "VUAG.L"


def save(entry: dict, path: Path = LOG) -> None:
    with path.open("a") as fh:
        fh.write(json.dumps(entry) + "\n")


def parse(text: str) -> List[dict]:
    rows = [json.loads(line) for line in text.splitlines() if line.strip()]
    for r in rows:
        dt.date.fromisoformat(r["date"])
        str(r["ticker"]), str(r["currency"]), float(r["rating"]), str(r["verdict"])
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
