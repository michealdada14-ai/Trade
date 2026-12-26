# Longview website

A private investment research site. **Phases 1 to 3 of 9 are done, and real
data was brought forward from Phase 7.** Figures come from Yahoo Finance: free, unofficial, and about four years of accounts.

## Put it online (free)
1. Sign in to vercel.com with GitHub on the free Hobby plan, then choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `web`.
3. Add an environment variable called `APP_PASSWORD` with at least 12 characters. Use one you don't use elsewhere.
4. To see your portfolio, add `PORTFOLIO_JSON` as a sensitive variable. `.env.example` shows the format. Never commit the real one.
5. Deploy. Every later update to the `main` branch goes live by itself.

Without `APP_PASSWORD` the site stays locked. Changing it and redeploying logs out every device.

## Run it on a computer
Node 22 or newer: `npm install`, copy `.env.example` to `.env.local` and fill it in, then `npm run dev`.
Checks: `npm test`, `npm run typecheck`, `npm run build`.

## How it fits together
- `proxy.ts`: blocks every page except login, privacy and terms unless you're logged in.
- `app/`: pages. `components/`: shared design. `lib/sections.ts`: the menu and what's planned.
- `lib/engine/`: every calculation, as plain tested code with no AI. Trend and strength rules are fixed and explained on the page.
- `lib/data/`: one interface for all financial data. Every figure carries its source, period, currency, date and whether it's
  reported, estimated or a market price. `yahoo.ts` fetches and saves replies, and `yahoo-parse.ts` turns them into this site's types.
  To use another service, change `index.ts`.
- `lib/engine/valuation.ts`: fair value from discounted future cash, plus price ratios. It refuses banks, insurers, property and funds,
  and suggests no entry price for loss-making companies.
- `lib/auth/`: password check, signed 30-day session and a limit on wrong guesses (counted per server, so approximate).

## Phases
1 structure and design (done) · 2 company analysis (done) · 3 valuation (done) · 4 scores and forecasts · 5 rivals, risks, screener ·
6 portfolio and watchlist (Supabase) · 7 more data: longer US history from company filings · 8 optional Claude AI with limits · 9 testing and launch
