# Longview: long-term stock research

Three questions about every company: is it a good business, is it a good price, and can it last?

## Run it
```bash
pip install -r requirements.txt
cp .streamlit/secrets.toml.example .streamlit/secrets.toml   # add a password, and a Claude API key for the AI parts
streamlit run invest_app.py
```
To use it on a phone, deploy on Streamlit Community Cloud with `invest_app.py` as the main file and paste your secrets into
the app's Secrets setting. Hosted copies lose saved files on restart, so keep holdings in `PORTFOLIO_JSON` and download the log.

## What's in it
| Area | Where it comes from | Cost |
|---|---|---|
| Performance, ratios, trends, quality score, red flags | Code, from Yahoo Finance accounts | Free |
| Fair value (P/E and DCF), entry range, sensitivity, 5/10/15 year scenarios, adjustable assumptions | Code | Free |
| Headlines, filings, insider trades, analyst forecasts and ratings | Yahoo Finance | Free |
| Screener, portfolio, practice portfolio, score history, track record | Yahoo Finance and code | Free |
| Written report, news impact, wider risks, choice of rivals | One call to a low-cost Claude model | Usually under 1 US cent |
| Questions to the analyst, plain-English screening | Same model | A small fraction of a cent |
| Optional web check | Up to 3 paid searches | A few cents |

The AI interprets figures and suggests assumptions. Code limits those assumptions and does every calculation.
AI spending stops at `DAILY_LIMIT_USD` (default 0.25), checked before each request. The counter resets if the app restarts,
so also keep auto-reload off in the Claude Console.

## Known limits
- Free data covers about 4 years of accounts, not 10, and has no market share figures.
- Banks, insurers and property companies get no fair value, because they need a different method.
- Score history covers quality only and a few dates per company, so it proves little on its own.
- Not built yet: alerts, UK tax treatment.

Decision support, not regulated financial advice. Tests: `python -m pytest tests`
