# White Lotus website

A private investment research site. **All nine phases are done.** It was called Longview, so saved files, cookies and the Vercel project keep that name. Prices and recent accounts come from
Yahoo Finance (free, unofficial, about four years). US-listed companies also get up to 11 years from their official SEC filings, which are
used to check Yahoo's figures too.

## Put it online (free)
1. Sign in to vercel.com with GitHub on the free Hobby plan, then choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `web`.
3. Add an environment variable called `APP_PASSWORD` with at least 12 characters. Use one you don't use elsewhere.
4. Under **Storage**, create a **private** Blob store and connect it. Holdings and the watchlist are saved there, and you edit them on the site.
   To use your live Trading 212 holdings instead, add `T212_API_KEY` and `T212_API_SECRET` as sensitive variables, from a key that can only view.
   `PORTFOLIO_JSON` can fill in the holdings until the first save (`.env.example` shows the format). Never commit the real one.
5. Deploy. Every later update to the `main` branch goes live by itself.

   Only `main` is built. In the project settings, **Git → Ignored Build Step** is `[ "$VERCEL_GIT_COMMIT_REF" != "main" ]`, because other work in this repository would otherwise save a copy of the site each time.

Without `APP_PASSWORD` the site stays locked. Changing it and redeploying logs out every device.

## Run it on a computer
Node 22 or newer: `npm install`, copy `.env.example` to `.env.local` and fill it in, then `npm run dev`.
Checks: `npm test`, `npm run typecheck`, `npm run build`.

## How it fits together
- `proxy.ts`: blocks every page except login, privacy and terms unless you're logged in.
- `components/stay.tsx`, `lib/auth/lock.ts`: lock the site 30 seconds after it's left, or as soon as the home-screen app is closed. A login lasts two minutes unless the open page renews it through `/stay`, and twelve hours at most.
- `lib/auth/passkeys.ts`: Face ID and other passkey logins. The button only shows on devices where it's on, and it's offered just after a password login. Only public keys are stored, each works at one web address, and changing `APP_PASSWORD` cancels them all.
- `app/`: pages. `components/`: shared design. `lib/sections.ts`: the menu and what's planned.
- `lib/engine/`: every calculation, as plain tested code with no AI. Trend and strength rules are fixed and explained on the page.
- `lib/data/`: one interface for all financial data. Every figure carries its source, period, currency, date and whether it's
  reported, estimated or a market price. `yahoo.ts` fetches and saves replies, and `yahoo-parse.ts` turns them into this site's types.
  `sec.ts` and `sec-parse.ts` do the same for official US filings. To use another service, change `index.ts`.
- `lib/engine/valuation.ts`: fair value from discounted future cash, plus price ratios. It refuses banks, insurers, property and funds,
  and suggests no entry price for loss-making companies.
- `lib/report.ts`: one place that works out everything about a company, so every page agrees.
  `scores.ts`, `forecast.ts`, `risks.ts`, `recent.ts` and `ask.ts` (the plain-English screener) are fixed rules too.
- `lib/engine/plan.ts`, `reasons.ts`, `record.ts`: the sums and rules behind Next investment, My reasons and Track record.
- `lib/store.ts`: private files for holdings, the watchlist, reasons and the track record. It won't overwrite a newer change made on another device.
- `lib/alerts.ts`: the background price check that Vercel runs every hour on weekdays (`vercel.json`), and the phone notifications. The rules for when to send one are in `lib/engine/alerts.ts`.
- `lib/engine/plain.ts`: explains every warning, score, suggestion and term for a beginner. Tests fail if one is missing.
- `lib/engine/events.ts`: sorts official notices and headlines into politics, leadership and legal, and explains them. Major events checked by hand are in `CHECKED`.
- `lib/broker-page.ts`: turns a ticker into the share's page on Trading 212, which opens in its app on an iPhone.
- `lib/broker.ts`: reads holdings and cash from Trading 212. It only sends viewing requests and has no code for orders.
- `lib/engine/ideas.ts` and `lib/new-ideas.ts`: the Suggestions page, also from fixed rules.
- `lib/analyst.ts`: the only code that calls Claude, and only when asked. `lib/engine/book.ts` holds the spending limits and saved reports, and `lib/engine/brief.ts` the facts sent.
- `lib/engine/find.ts`: search that copes with names like B&M, over every London-listed company.
- `lib/auth/`: password check, signed 30-day session and a limit on wrong guesses (counted per server, so approximate).

## Phases
1 structure and design (done) · 2 company analysis (done) · 3 valuation (done) · 4 scores and forecasts (done) · 5 rivals, risks, screener (done) ·
6 portfolio and watchlist (done) · 7 longer US history from official filings (done) · 8 optional Claude AI with limits (done) · 9 testing and launch (done)

## Design
Dark, with charts drawn as ridgelines. Colours, type and the spring curves are in `app/globals.css`, and every movement is switched off for people who ask their device for reduced motion.
The redesign followed the [unslop](https://github.com/heydamir/unslop) method by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0. Icons are from [Lucide](https://lucide.dev), ISC.
