# Long-term stock analyser

Enter a ticker and get a rating out of 10, a suggested entry range, the case for and against, and sources.

## Run it on a computer
```bash
pip install -r requirements.txt
cp .streamlit/secrets.toml.example .streamlit/secrets.toml   # add your Claude API key and choose a password
streamlit run invest_app.py
```

## Use it on a phone
Deploy the repo on Streamlit Community Cloud with `invest_app.py` as the main file, and paste the contents of your
`secrets.toml` into the app's Secrets setting. Hosted copies lose saved files when they restart, so put holdings in
`PORTFOLIO_JSON` and download the rating log now and then.

## How it works
1. `invest/data.py` gets figures from Yahoo Finance, converts currencies and flags suspicious values.
2. `invest/research.py` has Claude research the company on the web, then return scores and assumptions in a fixed format.
3. `invest/valuation.py` calculates the rating, fair value and entry range in ordinary code.
4. `invest/track.py` compares past ratings with an S&P 500 fund.

Fair value = revenue per share grown for 5 years x profit margin x P/E, discounted at 10% a year less the dividend yield.
The entry range takes a further 15-50% off depending on risk. It doesn't suit banks, insurers, REITs or investment
trusts, so those get no entry range.

Keys, holdings and the rating log are ignored by git. This is decision support, not regulated financial advice.

Tests: `python -m pytest tests`
