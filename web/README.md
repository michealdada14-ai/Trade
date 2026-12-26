# Longview website

A private investment research site. **Phase 1 of 9: structure, design, dashboard and login, using invented sample data.**

## Put it online (free)
1. Sign in to vercel.com with GitHub on the free Hobby plan, then choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `web`.
3. Add an environment variable called `APP_PASSWORD` with at least 12 characters. Use one you don't use elsewhere.
4. Deploy. If the code isn't on the main branch, set the production branch in the project's Git settings.

Without `APP_PASSWORD` the site stays locked. Changing it and redeploying logs out every device.

## Run it on a computer
Node 22 or newer: `npm install`, copy `.env.example` to `.env.local` and fill it in, then `npm run dev`.
Checks: `npm test`, `npm run typecheck`, `npm run build`.

## How it fits together
- `proxy.ts`: blocks every page except login, privacy and terms unless you're logged in.
- `app/`: pages. `components/`: shared design. `lib/sections.ts`: the menu and what's planned.
- `lib/data/`: one interface for all financial data. Every figure carries its source, period, currency, date and whether it's
  reported, estimated or a sample. Real services replace `mock.ts` in Phase 7.
- `lib/auth/`: password check, signed 30-day session and a limit on wrong guesses (counted per server, so approximate).

## Phases
1 structure and design · 2 stock analysis · 3 calculations and valuation · 4 scores and forecasts · 5 rivals, risks, screener ·
6 portfolio and watchlist (Supabase) · 7 real data · 8 optional Claude AI with limits · 9 testing and launch
