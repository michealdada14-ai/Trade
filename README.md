# Longview

A private platform for researching companies to own for 5 to 15 years or more. The site lives in [web/](web/README.md),
which has the setup steps and the build plan.

This repository also holds an older, separate tool for reading futures charts, described below.

---

# MTF Trade Analyzer (H1 · M15 · M5)

Upload H1, M15 and M5 chart screenshots and get back:
- **Trade management**: stop loss, break-even, trailing stop, TP1/TP2/final TP, max drawdown, when to stop stacking
- **A 1–10 rating**, with what invalidates the setup and when to avoid it
- **A final plan**: H1 bias, M15 setup, M5 confirmation, direction, entry, stacking zone, stop, targets, break-even, trailing, confidence, and a verdict from Strong Buy to Strong Sell

Charts are read by Claude (vision) and returned as validated structured output (`mtf/schema.py`).

## Rules
Prompt rules are in `mtf/prompt.py`. The ones that matter most are also enforced in code (`apply_guardrails`):
- Conflicting timeframes → direction "No trade (wait)", verdict "Neutral / Wait", no stacking zone, rating capped at 4
- A "Strong" verdict requires full alignment and a rating ≥ 8
- Any unreadable chart → confidence can't be High
- Confirmed observations and probable scenarios are kept in separate fields; missing or unclear information is listed

## Setup
```bash
pip install -r requirements.txt
ant auth login        # or: export ANTHROPIC_API_KEY=...
streamlit run app.py  # web UI; each analysis is appended to journal.jsonl
# or
python cli.py MNQ --h1 h1.png --m15 m15.png --m5 m5.png --context "NY open" --account 50000 --risk 0.5
```

## Screenshot tips
Keep the price axis and the timeframe label visible, include enough history to show the last 2–3 swings, and use the same instrument in all three screenshots.

Decision support only. Not financial advice.

## Futures (Tradovate/TradingView)
- Contract specs for ES/MES, NQ/MNQ, YM/MYM, RTY/M2K, GC/MGC, SI, CL/MCL, NG and 6E, used to size positions from account size and risk %
- Delayed data from yfinance (ATR, EMAs, VWAP) cross-checks the screenshot levels
- Warns if the stop is on the wrong side of entry, the entry is far from market price, or the stop is tighter than half the M5 ATR. TP1 under 1.5R caps the rating at 6, and under 1R at 4.
