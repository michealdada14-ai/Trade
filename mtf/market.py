"""Futures contract specs + delayed live data (yfinance continuous contracts) to cross-check screenshots."""
from dataclasses import dataclass
from typing import Dict, Optional

import pandas as pd

# symbol: (tick size, $ per tick, yfinance ticker for price)
SPECS = {
    "ES": (0.25, 12.50, "ES=F"), "MES": (0.25, 1.25, "ES=F"),
    "NQ": (0.25, 5.00, "NQ=F"), "MNQ": (0.25, 0.50, "NQ=F"),
    "YM": (1.0, 5.00, "YM=F"), "MYM": (1.0, 0.50, "YM=F"),
    "RTY": (0.1, 5.00, "RTY=F"), "M2K": (0.1, 0.50, "RTY=F"),
    "GC": (0.1, 10.00, "GC=F"), "MGC": (0.1, 1.00, "GC=F"),
    "SI": (0.005, 25.00, "SI=F"),
    "CL": (0.01, 10.00, "CL=F"), "MCL": (0.01, 1.00, "CL=F"),
    "NG": (0.001, 10.00, "NG=F"),
    "6E": (0.00005, 6.25, "6E=F"),
}
TF_PARAMS = {"H1": ("60m", "30d"), "M15": ("15m", "10d"), "M5": ("5m", "5d")}


@dataclass
class TFStats:
    last: float
    atr14: float
    ema20: float
    ema50: float
    high20: float
    low20: float
    vwap: Optional[float]
    time: str


def _stats(df: pd.DataFrame, vwap: bool) -> TFStats:
    h, l, c = df["High"], df["Low"], df["Close"]
    tr = pd.concat([h - l, (h - c.shift()).abs(), (l - c.shift()).abs()], axis=1).max(axis=1)
    v = None
    if vwap and "Volume" in df and df["Volume"].sum() > 0:
        today = df[df.index.date == df.index[-1].date()]
        tp = (today["High"] + today["Low"] + today["Close"]) / 3
        v = float((tp * today["Volume"]).sum() / today["Volume"].sum()) if today["Volume"].sum() else None
    return TFStats(
        last=float(c.iloc[-1]), atr14=float(tr.rolling(14).mean().iloc[-1]),
        ema20=float(c.ewm(span=20).mean().iloc[-1]), ema50=float(c.ewm(span=50).mean().iloc[-1]),
        high20=float(h.tail(20).max()), low20=float(l.tail(20).min()), vwap=v, time=str(df.index[-1]),
    )


def snapshot(symbol: str) -> Dict[str, TFStats]:
    import yfinance as yf
    ticker = SPECS[symbol][2]
    out = {}
    for tf, (interval, period) in TF_PARAMS.items():
        df = yf.download(ticker, period=period, interval=interval, progress=False, auto_adjust=False)
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)
        df = df.dropna()
        if len(df) >= 50:
            out[tf] = _stats(df, vwap=(tf == "M5"))
    return out


def snapshot_text(symbol: str, snap: Dict[str, TFStats]) -> str:
    if not snap:
        return ""
    tick, usd, _ = SPECS[symbol]
    lines = [f"Data feed for {symbol} (continuous front-month, ~10-15 min delayed; may differ by a few ticks "
             f"from the TradingView/Tradovate contract — use it to sanity-check levels, the screenshot is primary). "
             f"Tick {tick} = ${usd}."]
    for tf, s in snap.items():
        trend = "up" if s.last > s.ema20 > s.ema50 else "down" if s.last < s.ema20 < s.ema50 else "mixed"
        lines.append(f"{tf} @ {s.time}: last {s.last:.2f}, ATR14 {s.atr14:.2f}, EMA20 {s.ema20:.2f}, EMA50 {s.ema50:.2f} "
                     f"(EMA trend {trend}), 20-bar range {s.low20:.2f}-{s.high20:.2f}"
                     + (f", session VWAP {s.vwap:.2f}" if s.vwap else ""))
    return "\n".join(lines)
