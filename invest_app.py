"""Longview, a long-term stock research app: streamlit run invest_app.py"""
import datetime as dt
import hmac
import json
import os
import re
import time
from pathlib import Path

import anthropic
import pandas as pd
import streamlit as st

from invest import ai, jobs, portfolio, screener, track, valuation
from invest.data import DataError, fetch, fetch_peers
from invest.metrics import big, pct, quality, quality_total, red_flags, table

PORTFOLIO = Path("portfolio.json")
BOOKS = ["My holdings", "Practice"]
PROFILE = ("UK investor using a Stocks ISA. Time horizon 5+ years. Would hold or buy more after a 30% fall. "
           "Wants a mix of growth and dividends from UK and US shares, in a focused portfolio of roughly 10-15 stocks "
           "alongside index funds. Not day trading.")
BULL, BASE, BEAR = "#3b82f6", "#22a35a", "#eab308"

st.set_page_config(page_title="Longview", page_icon=":material/monitoring:")


def secret(name: str) -> str:
    try:
        return str(st.secrets.get(name, "")) or os.environ.get(name, "")
    except FileNotFoundError:
        return os.environ.get(name, "")


def safe(text) -> str:
    """Stop outside text being rendered as maths, images or links."""
    return re.sub(r"([$\[\]<>`*_~#])", r"\\\1", str(text)).replace("://", ":\u200b//")


def key_problem(key: str) -> str:
    """Explain a likely copying mistake without revealing any of the key."""
    if "..." in key or "…" in key or "*" in key:
        return "It contains dots or stars, so it's the shortened preview, not the full key. Create a new key and use its copy button."
    if not key.startswith("sk-ant-"):
        return "It doesn't start with sk-ant-, so something else was pasted."
    if key.count("sk-ant-") > 1:
        return "Two keys seem to be pasted together."
    if not re.fullmatch(r"[A-Za-z0-9_-]+", key):
        return "It contains a space, line break or other character that shouldn't be there."
    if len(key) < 80:
        return f"It's only {len(key)} characters long, so part of it is probably missing."
    return ("It looks complete, so it may have been deleted, disabled or expired, or a character is wrong. "
            "Create a new key and replace this one.")


def money(x: float, ccy: str) -> str:
    sign = {"GBP": "£", "USD": "$", "EUR": "€"}.get(ccy, ccy + " ")
    return f"-{sign}{-x:,.2f}" if x < 0 else f"{sign}{x:,.2f}"


def cents(x: float) -> str:
    return f"{x * 100:.1f} US cents"


def bullets(items) -> None:
    st.markdown("\n".join(f"- {safe(x)}" for x in items))


def login() -> None:
    expected = secret("APP_PASSWORD")
    if not expected:
        st.error("Set APP_PASSWORD in `.streamlit/secrets.toml` first. See INVESTING.md.")
        st.stop()
    if st.session_state.get("ok"):
        return
    st.title("Longview")
    with st.form("login"):
        given = st.text_input("Password", type="password")
        if st.form_submit_button("Log in", type="primary"):
            if hmac.compare_digest(given.encode(), expected.encode()):
                st.session_state.ok = True
                st.rerun()
            time.sleep(1)
            st.error("Wrong password.")
    st.stop()


@st.cache_resource
def runner() -> jobs.Runner:
    """Shared by every visit, so a report survives the page closing."""
    return jobs.Runner()


def daily_limit() -> float:
    try:
        return float(secret("DAILY_LIMIT_USD") or 0.25)
    except ValueError:
        return 0.25


def claude() -> tuple:
    """Returns (key, problem). No key and no problem means the app runs on free data only."""
    key = secret("ANTHROPIC_API_KEY").strip().strip("\"'“”‘’").strip()
    if key and (not key.isascii() or not key.startswith("sk-ant-") or "..." in key):
        return "", f"The Claude API key isn't right. {key_problem(key)}"
    if key and runner().spent_today() >= daily_limit():
        return "", f"Today's AI limit of {cents(daily_limit())} has been reached. Free features still work."
    return key, ""


def explain(e: Exception, key: str) -> str:
    if isinstance(e, (DataError, ai.AIError)):
        return str(e)
    if isinstance(e, anthropic.AuthenticationError):
        return f"Claude rejected the API key. {key_problem(key)}"
    if isinstance(e, anthropic.RateLimitError):
        return "Claude is rate limiting this key. Try again in a few minutes."
    if isinstance(e, anthropic.APIStatusError):
        return f"Claude returned an error ({e.status_code}): {e.message}"
    if isinstance(e, anthropic.APIConnectionError):
        return "Couldn't reach Claude. Check the connection and try again."
    return f"Something went wrong ({type(e).__name__}). Try again."


def analyse(ticker: str, key: str, web: bool, weights: dict, run: jobs.Runner, progress) -> dict:
    """Runs in a background thread, so it must not call Streamlit."""
    saved = run.reports.get((ticker, dt.date.today(), bool(key), web))
    if saved:
        return saved
    f = fetch(ticker)
    if f.kind != "EQUITY":
        return {"facts": f}
    scores, flags, metrics = quality(f.years, f.info.get("sector") or "", f.info.get("revenueGrowth")), red_flags(f), table(f)
    total, cases = quality_total(scores), valuation.starting_assumptions(f)
    out = {"facts": f, "scores": scores, "flags": flags, "metrics": metrics, "report": None, "peers": [], "notes": "", "cost": 0.0}
    result = valuation.evaluate(f, total, cases, flags)
    if key:
        client, usage = anthropic.Anthropic(api_key=key), ai.Usage()
        out["text"] = ai.facts_text(f, metrics, scores, flags)
        try:
            if web:
                progress("Checking the web")
                out["notes"] = ai.web_notes(client, f, usage, progress)
            progress("Writing the report")
            report = ai.write_report(client, out["text"], cases, ai.investor_text(PROFILE, weights, ticker), out["notes"], usage)
        finally:
            run.record(usage.cost)
        out["cost"], out["report"] = usage.cost, report
        cases = ai.sensible({k: getattr(report, k) for k in ("bear", "base", "bull")}, cases)
        result = valuation.evaluate(f, total, cases, flags, report.risk_level, report.confidence, report.severe_concern,
                                    report.valuation_method_suitable)
        progress("Comparing rivals")
        out["peers"] = fetch_peers([ticker] + [t for t in report.competitors if t.strip().upper() != ticker], 5)
    out |= {"cases": cases, "result": result}
    track.save({"date": f.as_of, "ticker": f.ticker, "name": f.name, "price": f.price, "currency": f.currency,
                "quality": result.quality, "attractiveness": result.attractiveness, "verdict": result.verdict,
                "entry_high": result.entry_high, "fair_value": result.fair, "ai": bool(key)})
    run.reports[(ticker, dt.date.today(), bool(key), web)] = out
    return out


@st.fragment(run_every=2)
def show_progress(job: jobs.Job) -> None:
    if not job.running:
        st.rerun()
    with st.container(border=True):
        st.markdown(f"**Analysing {safe(job.ticker)}** · {job.elapsed}")
        st.write(safe(job.message))
        st.caption("You can lock your phone or switch apps, then come back to this page.")


def show_summary(d: dict, weights: dict) -> None:
    f, r, rep = d["facts"], d["result"], d["report"]
    st.subheader(safe(f.name))
    st.caption(f"{safe(f.ticker)} · {safe(f.info.get('sector') or 'Unknown sector')} · price from {f.as_of}")
    c1, c2, c3 = st.columns(3)
    c1.metric("Business quality", f"{r.quality}/100" if r.quality is not None else "No data")
    c2.metric("Investment attractiveness", f"{r.attractiveness}/100" if r.attractiveness is not None else "No score",
              help="Whether it looks worth buying at today's price. A great company can still score low if it's expensive.")
    c3.metric("Price", money(f.price, f.currency))
    {"Buy candidate": st.success, "Avoid for now": st.error}.get(r.verdict, st.warning)(f"**{r.verdict}**")

    q = r.quality
    good = "No data" if q is None else "Strong" if q >= 70 else "Mixed" if q >= 45 else "Weak"
    if rep:
        ten = ("Doubtful" if r.risk_level == "Very high" or (q or 0) < 45 else
               "Promising" if rep.moat != "None" and r.risk_level in ("Low", "Medium") and (q or 0) >= 60 else "Uncertain")
    else:
        ten = "Needs the AI report"
    st.markdown(f"- **Is it a good business?** {good}\n- **Is it a good price?** {r.label}\n"
                f"- **Could it stay good for 10 years?** {ten}\n- **Risk:** {r.risk_level}")
    if rep:
        st.write(safe(rep.thesis))
    st.markdown("#### Suggested entry")
    if r.entry_high:
        st.markdown(f"**{safe(money(r.entry_low, f.currency))} to {safe(money(r.entry_high, f.currency))}**")
        gap = f.price / r.entry_high - 1
        st.write(f"Today's price is {abs(gap):.0%} {'above' if gap > 0 else 'below'} the top of this range.")
    else:
        st.write("No entry range for this one.")
    for n in r.notes:
        st.info(safe(n))
    held = weights.get(f.ticker, 0)
    line = f"For a {r.risk_level.lower()} risk share, a sensible limit is about {r.max_position:.0%} of your portfolio."
    if held:
        line += f" You have {held:.1%} in it" + (", which is over that." if held > r.max_position else ".")
    st.write(line)


def show_valuation(d: dict) -> None:
    f, r, cases = d["facts"], d["result"], d["cases"]
    st.markdown("#### Is the price right?")
    if r.fair:
        c1, c2, c3 = st.columns(3)
        c1.metric("Estimated fair value", money(r.fair["base"], f.currency))
        c2.metric("Estimated upside", f"{r.upside:+.0%}")
        c3.metric("Margin of safety", f"{r.margin_of_safety:.0%}" if r.margin_of_safety and r.margin_of_safety > 0 else "None")
        st.write(f"The range runs from {safe(money(r.fair['bear'], f.currency))} in the bear case to "
                 f"{safe(money(r.fair['bull'], f.currency))} in the bull case. Treat these as estimates, not predictions.")
        if r.growth_priced_in is not None:
            st.write(f"To earn {valuation.REQUIRED_RETURN:.0%} a year from today's price, sales would need to grow about "
                     f"{r.growth_priced_in:.0%} a year for 5 years.")
    st.dataframe(pd.DataFrame([{"Measure": m.name, "Now": m.value, "What it means": m.meaning}
                               for m in d["metrics"] if m.group == "Valuation"]), hide_index=True)
    if f.pe_history:
        past = ", ".join(f"{p['pe']:.0f} ({p['year_end'][:4]})" for p in f.pe_history)
        now = f.info.get("trailingPE")
        st.write(f"P/E at past year ends: {past}." + (f" Now: {now:.0f}." if now else ""))
    if not r.fair:
        return

    with st.expander("Try your own assumptions (free)"):
        b, key = cases["base"], f"{f.ticker}{f.as_of}"
        g = st.slider("Sales growth a year, %", -20, 60, int(round(b.revenue_growth * 100)), key=f"g{key}")
        m = st.slider("Profit margin in 5 years, %", 0, 60, int(round(max(b.net_margin, 0) * 100)), key=f"m{key}")
        p = st.slider("P/E in 5 years", 4, 40, int(round(b.exit_pe)), key=f"p{key}")
        s = st.slider("Share count change a year, %", -5, 30, int(round(b.yearly_dilution * 100)), key=f"s{key}")
        need = st.slider("Return you want a year, %", 6, 15, 10, key=f"r{key}") / 100
        mine = valuation.Assumptions(revenue_growth=g / 100, net_margin=m / 100, exit_pe=p, yearly_dilution=s / 100)
        value, dcf = valuation.fair_value(f, mine, need), valuation.dcf_value(f, mine, need)
        both = (value + dcf) / 2 if dcf else value
        st.metric("Your fair value", money(both, f.currency), f"{both / f.price - 1:+.0%} against today's price")
        st.write(f"Earnings method: {safe(money(value, f.currency))}. Cash flow method (DCF): "
                 f"{safe(money(dcf, f.currency)) if dcf else 'not possible for this company'}.")

    st.markdown("#### Where it could be in 5, 10 and 15 years")
    paths = {k: valuation.forecast(f, cases[k]) for k in ("bull", "base", "bear")}
    this_year = dt.date.today().year
    chart = pd.DataFrame({k.title(): [x["revenue"] / 1e9 for x in v] for k, v in paths.items()},
                         index=pd.Index([str(this_year + x["year"]) for x in paths["base"]], name="Year"))
    st.line_chart(chart, color=[BULL, BASE, BEAR], y_label=f"Sales, {f.currency} billion")
    rows = []
    for k, v in paths.items():
        for y in (5, 10, 15):
            rows.append({"Case": k.title(), "Year": str(this_year + y), "Sales": big(v[y]["revenue"], ""), "Profit": big(v[y]["profit"], ""),
                         "Free cash flow": big(v[y]["fcf"], ""), "Earnings per share": f"{v[y]['eps']:,.2f}"})
    st.dataframe(pd.DataFrame(rows), hide_index=True)
    st.caption(f"In {f.currency}. Growth is steady for 5 years, then fades to 3% by year 15. The further out, the less reliable.")
    st.dataframe(pd.DataFrame([{"Case": k.title(), "Growth a year": f"{c.revenue_growth:.0%}", "Margin in year 5": f"{c.net_margin:.0%}",
                                "P/E in year 5": f"{c.exit_pe:.0f}", "Share count": f"{c.yearly_dilution:+.1%} a year"}
                               for k, c in cases.items()]), hide_index=True)
    if d["report"]:
        st.write(safe(d["report"].assumptions_reason))
    st.markdown("**What if growth or the P/E is different?**")
    st.dataframe(pd.DataFrame([{k: v if isinstance(v, str) else money(v, f.currency) for k, v in row.items()}
                               for row in valuation.sensitivity(f, cases["base"])]), hide_index=True)
    st.caption("Fair value per share using the earnings method.")
    if f.estimates:
        st.markdown("**What analysts expect**")
        show = lambda e, k: "No data" if e.get(k) is None else (
            f"{big(e[k], '') if k == 'revenue' else format(e[k], ',.2f')}" + (f" ({e[k + '_growth']:+.0%})" if e.get(k + "_growth") else ""))
        st.dataframe(pd.DataFrame([{"Period": e["period"], "Sales": show(e, "revenue"), "Earnings per share": show(e, "eps")}
                                   for e in f.estimates]), hide_index=True)


def show_business(d: dict) -> None:
    f, rep = d["facts"], d["report"]
    st.markdown("#### Business quality")
    for name, score in d["scores"].items():
        st.progress(int(score), text=f"{name}: {score:.0f}/100")
    st.dataframe(pd.DataFrame([{"Measure": m.name, "Result": m.value, "Direction": m.trend, "What it means": m.meaning}
                               for m in d["metrics"] if m.group == "Performance"]), hide_index=True)
    if f.years:
        st.caption(f"Yahoo Finance, year to {f.years[0]['year_end']}, in {f.info['accounts_currency']}. "
                   f"{len(f.years)} years of accounts available for free.")
        chart = pd.DataFrame({"Sales": [(y.get("revenue") or 0) / 1e9 for y in f.years[::-1]],
                              "Net profit": [(y.get("net_income") or 0) / 1e9 for y in f.years[::-1]],
                              "Free cash flow": [(y.get("free_cash_flow") or 0) / 1e9 for y in f.years[::-1]]},
                             index=[y["year_end"][:4] for y in f.years[::-1]])
        st.bar_chart(chart, stack=False, color=[BULL, BASE, BEAR], y_label=f"{f.info['accounts_currency']} billion")
    if rep:
        for title, text in (("What does it do?", rep.what_it_does), ("How does it make money?", rep.how_it_makes_money),
                            (f"What's its advantage? ({rep.moat} moat)", rep.competitive_advantage),
                            ("Is the business model sustainable?", rep.business_model_sustainable),
                            ("Is management doing well?", rep.management),
                            ("Does it suit a 5 to 10+ year hold?", rep.suits_long_term),
                            ("How does it fit your portfolio?", rep.portfolio_fit)):
            st.markdown(f"**{title}**")
            st.write(safe(text))
        st.markdown("**Biggest opportunities**")
        bullets(rep.opportunities)
        st.markdown("**What could threaten it**")
        bullets(rep.threats)
    if d["peers"]:
        st.markdown("#### Against its rivals")
        rows = d["peers"]
        st.dataframe(pd.DataFrame([{"Company": p["name"], "Ticker": p["ticker"], "Sales growth": pct(p["revenueGrowth"]),
                                    "Profit growth": pct(p["earningsGrowth"]), "Operating margin": pct(p["operatingMargins"]),
                                    "Return on equity": pct(p["returnOnEquity"]),
                                    "Forward P/E": f"{p['forwardPE']:.1f}" if p["forwardPE"] else "No data",
                                    "Debt to equity": f"{p['debtToEquity']:.0f}%" if p["debtToEquity"] is not None else "No data"}
                                   for p in rows]), hide_index=True)
        margin = [p for p in rows if p["operatingMargins"] is not None]
        cheap = [p for p in rows if p["forwardPE"] and p["forwardPE"] > 0]
        if len(margin) > 1:
            st.write(f"Most profitable: **{safe(max(margin, key=lambda p: p['operatingMargins'])['name'])}** (operating margin).")
        if len(cheap) > 1:
            st.write(f"Cheapest: **{safe(min(cheap, key=lambda p: p['forwardPE'])['name'])}** (forward P/E).")
        st.write(safe(rep.competitor_view))
        st.caption("The AI chose the rivals; the figures are from Yahoo Finance. Market share isn't available for free.")


def show_risks(d: dict) -> None:
    rep, order = d["report"], {"High": 0, "Medium": 1, "Low": 2}
    st.markdown("#### Investment red flags")
    if not d["flags"]:
        st.write("Nothing in the accounts triggered a warning. That doesn't mean it's safe.")
    for x in d["flags"]:
        (st.error if x.severity == "High" else st.warning)(f"**{x.title}** ({x.severity}). {safe(x.evidence)}")
    if rep:
        st.markdown("**Wider risks**")
        for x in sorted(rep.risks, key=lambda x: order[x.severity]):
            st.markdown(f"- **{safe(x.title)}** ({x.severity}). {safe(x.explanation)} *Based on {x.basis.lower()}.*")
        st.markdown("**Biggest reasons not to invest**")
        bullets(rep.reasons_not_to_invest)
        st.markdown("**What would prove the idea wrong**")
        bullets(rep.would_prove_idea_wrong)
    gaps = d["facts"].warnings + (rep.unclear if rep else [])
    if gaps:
        st.markdown("**Data problems and gaps**")
        bullets(gaps)


def show_news(d: dict) -> None:
    f, rep = d["facts"], d["report"]
    st.markdown("#### News and what it means")
    impact = {n.item: n for n in rep.news} if rep else {}
    if not f.news:
        st.write("No recent headlines found.")
    for i, n in enumerate(f.news, 1):
        with st.container(border=True):
            st.markdown(f"**{safe(n['title'])}**")
            st.caption(f"{safe(n['source'])} · {n['date']}")
            if i in impact:
                x = impact[i]
                st.write(f"{safe(x.what_happened)} {safe(x.why_it_matters)}")
                st.write(f"Long-term impact: {x.long_term_impact}. Changes the case for owning it: {'yes' if x.changes_thesis else 'no'}.")
            st.link_button("Read it", n["url"])
    if impact:
        st.caption("The AI only sees headlines, not full articles, so open anything important.")
    if f.events:
        st.markdown("**Coming up**")
        bullets(f.events)
    if f.ratings:
        st.markdown("**Analyst rating changes**")
        st.dataframe(pd.DataFrame([{"Date": x["date"], "Firm": x["firm"], "Rating": x["rating"]} for x in f.ratings]), hide_index=True)
    if f.filings:
        st.markdown("**Official filings**")
        for x in f.filings:
            st.link_button(f"{x['type']} · {x['date']}", x["url"])
    if d["notes"]:
        with st.expander("Web check notes"):
            st.text(d["notes"])


def show_history(d: dict) -> None:
    f = d["facts"]
    st.markdown("#### Would this score have worked before?")
    st.write("Scores the company using only accounts that were public at the time, then shows what the share did next.")
    key = f"back{f.ticker}{f.as_of}"
    if st.button("Check past scores (free)"):
        with st.spinner("Fetching prices"):
            try:
                st.session_state[key] = track.backtest(f)
            except Exception:
                st.error("Couldn't fetch the old prices. Try again in a minute.")
    rows = st.session_state.get(key)
    if rows:
        st.dataframe(pd.DataFrame([{k: f"{v:+.0%}" if isinstance(v, float) else v for k, v in r.items()} for r in rows]), hide_index=True)
        st.caption("In pounds, dividends included. A few data points for one company prove very little.")
    elif rows == []:
        st.write("Not enough past accounts to test.")


def analyse_tab(weights: dict) -> None:
    key, problem = claude()
    with st.form("analyse"):
        ticker = st.text_input("Ticker", placeholder="AAPL, or TSCO.L for UK shares").strip().upper()
        mode = st.radio("Report", ["Numbers only (free)", "With AI report", "With AI report and web check"], index=1 if key else 0,
                        captions=["All scores and valuations", "Usually under 1 cent", "Usually a few cents"])
        go = st.form_submit_button("Analyse", type="primary")
    if problem:
        st.warning(problem)
    if go and ticker:
        use, web, run = key if mode != "Numbers only (free)" else "", mode.endswith("web check"), runner()
        if mode != "Numbers only (free)" and not key and not problem:
            st.info("No Claude API key is set up yet, so this is the numbers-only report.")
        if not run.start(ticker, lambda progress: analyse(ticker, use, web and bool(use), weights, run, progress),
                         lambda e: explain(e, use)):
            st.warning("An analysis is already running. Wait for it to finish first.")
    job = runner().job
    if not job:
        return
    if job.running:
        show_progress(job)
    elif job.error:
        st.error(f"{safe(job.ticker)}: {safe(job.error)}")
    elif "result" not in job.result:
        st.info(f"{safe(job.result['facts'].name)} is a fund or other product. Add it in Portfolio to see what's inside it.")
    else:
        d = job.result
        show_summary(d, weights)
        for tab, show in zip(st.tabs(["Business", "Price", "Risks", "News", "History"]),
                             (show_business, show_valuation, show_risks, show_news, show_history)):
            with tab:
                show(d)
        cost = f"This report cost about {cents(d['cost'])}. AI spend today: {cents(runner().spent_today())}. " if d["report"] else ""
        st.caption(cost + "Figures: Yahoo Finance, which is unofficial. Scores and valuations are calculated by this app. "
                          "Research to help you decide, not regulated financial advice.")


def screener_tab() -> None:
    key, _ = claude()
    st.write("Find companies you haven't thought of.")
    if key:
        with st.form("words"):
            text = st.text_input("Describe what you want", placeholder="Profitable UK companies with low debt and good dividends")
            if st.form_submit_button("Search") and text:
                usage = ai.Usage()
                try:
                    with st.spinner("Searching"):
                        st.session_state.screen = ai.parse_screen(anthropic.Anthropic(api_key=key), text[:500], usage)
                        st.session_state.found = screener.run(st.session_state.screen)
                except Exception as e:
                    st.error(safe(explain(e, key)))
                finally:
                    runner().record(usage.cost)
    with st.expander("Set filters yourself (free)", expanded=not key):
        with st.form("filters"):
            region = st.selectbox("Country", ["UK", "US"])
            sectors = ["Any"] + list(ai.Screen.model_fields["sector"].annotation.__args__[0].__args__)
            sector = st.selectbox("Sector", sectors)
            c1, c2 = st.columns(2)
            limit = lambda c, label, value=None: c.number_input(label, value=value, min_value=0.0)
            fields = {"min_market_cap_bn": limit(c1, "Company value above (bn)", 1.0), "max_market_cap_bn": limit(c2, "Company value below (bn)"),
                      "min_revenue_growth": limit(c1, "Sales growth above %"), "min_eps_growth": limit(c2, "Earnings growth above %"),
                      "max_pe": limit(c1, "P/E below"), "min_return_on_capital": limit(c2, "Return on capital above %"),
                      "max_debt_to_equity": limit(c1, "Debt below % of equity"), "min_dividend_yield": limit(c2, "Dividend yield above %")}
            cash = st.checkbox("Must generate free cash flow", value=True)
            if st.form_submit_button("Find companies"):
                st.session_state.screen = ai.Screen(region=region, sector=None if sector == "Any" else sector,
                                                    positive_free_cash_flow=cash, **fields)
                try:
                    with st.spinner("Searching"):
                        st.session_state.found = screener.run(st.session_state.screen)
                except DataError as e:
                    st.session_state.found = []
                    st.error(safe(e))
    found = st.session_state.get("found")
    if found is None:
        return
    st.write("Matches: " + safe(", ".join(screener.describe(st.session_state.screen))) + ".")
    if not found:
        st.info("Nothing matched. Loosen a filter and try again.")
        return
    if st.button("Add quality and attractiveness scores to the top 8 (free)"):
        bar = st.progress(0.0, text="Scoring")
        for i, row in enumerate(found[:8]):
            try:
                f = fetch(row["Ticker"], extras=False)
                r = valuation.evaluate(f, quality_total(quality(f.years, f.info.get("sector") or "", f.info.get("revenueGrowth"))),
                                       valuation.starting_assumptions(f), red_flags(f))
                row |= {"Quality": r.quality, "Attractiveness": r.attractiveness}
            except DataError:
                pass
            bar.progress((i + 1) / len(found[:8]), text=f"Scored {safe(row['Ticker'])}")
        found.sort(key=lambda x: -(x.get("Attractiveness") or -1))
        bar.empty()
    st.dataframe(pd.DataFrame(found), hide_index=True)
    st.caption("Every company shown passed all the filters above. To research one, type its ticker in Analyse.")


def load_books() -> dict:
    try:
        text = PORTFOLIO.read_text() if PORTFOLIO.exists() else secret("PORTFOLIO_JSON")
        data = json.loads(text) if text else {}
        data = {BOOKS[0]: data} if isinstance(data, list) else data
        return {b: portfolio.clean(data.get(b, [])) for b in BOOKS}
    except (ValueError, AttributeError, TypeError):
        st.warning("Your saved portfolio couldn't be read, so it was ignored.")
        return {b: [] for b in BOOKS}


@st.cache_data(ttl=900, show_spinner="Fetching prices")
def loaded(rows: str) -> tuple:
    holdings = portfolio.load(json.loads(rows))
    try:
        history = portfolio.risk(holdings, portfolio.benchmark())
    except Exception:
        history = {}
    return portfolio.summary(holdings), history, [{k: h[k] for k in ("ticker", "name", "now", "cost", "income")} for h in holdings]


def portfolio_tab(books: dict) -> None:
    book = st.radio("Portfolio", BOOKS, horizontal=True)
    rows = books[book]
    with st.expander("Add or edit holdings", expanded=not rows):
        df = pd.DataFrame(rows or [{"ticker": ""}], columns=["ticker", "quantity", "cost", "value"])
        df = df.astype({"ticker": str, "quantity": float, "cost": float, "value": float})
        edited = st.data_editor(df, num_rows="dynamic", hide_index=True, width="stretch", key=f"edit{book}", column_config={
            "ticker": st.column_config.TextColumn("Ticker"), "quantity": st.column_config.NumberColumn("Shares", min_value=0),
            "cost": st.column_config.NumberColumn("Total paid (£)", min_value=0, format="%.2f"),
            "value": st.column_config.NumberColumn("Value now (£), if no share count", min_value=0, format="%.2f")})
        if st.button("Save"):
            PORTFOLIO.write_text(json.dumps({**books, book: portfolio.clean(edited.to_dict("records"))}, indent=2))
            st.rerun()
        if PORTFOLIO.exists():
            st.download_button("Download a backup", PORTFOLIO.read_text(), "portfolio.json")
        st.caption("A hosted copy forgets edits when it restarts. To keep them, put the backup's contents in PORTFOLIO_JSON in Secrets.")
    if not rows:
        return
    if not st.toggle("Load live prices", value=True):
        return
    s, history, holdings = loaded(json.dumps(rows))
    if not s:
        st.warning("Couldn't load any prices. Try again in a minute.")
        return
    c1, c2, c3 = st.columns(3)
    c1.metric("Value", money(s["total"], "GBP"))
    if s["cost"]:
        c2.metric("Total gain", money(s["gain"], "GBP"), f"{s['gain'] / s['cost']:+.1%}")
    c3.metric("Dividends a year", money(s["income"], "GBP"), help="Estimated from current yields. Accumulating funds reinvest theirs.")
    st.dataframe(pd.DataFrame([{"Holding": h["name"], "Value": money(h["now"], "GBP"), "Share": f"{h['now'] / s['total']:.1%}",
                                "Gain": f"{h['now'] / h['cost'] - 1:+.0%}" if h["cost"] else ""} for h in holdings]), hide_index=True)
    st.markdown("#### Portfolio health")
    if s["notes"]:
        bullets(s["notes"])
    else:
        st.write("No concentration problems found.")
    if history:
        st.markdown("#### Against the S&P 500")
        st.line_chart(history["curve"], color=[BASE, BULL], y_label="Value of 100")
        st.write(f"Over the past year today's mix would have returned {history['return']:+.0%}, against {history['fund_return']:+.0%} for "
                 f"the S&P 500 fund. Its worst fall was {history['worst_fall']:.0%}. Typical yearly swing: {history['swing']:.0%}, "
                 f"against {history['fund_swing']:.0%}.")
        st.caption("Assumes you held today's mix all year, so it isn't your actual return.")
    for title, part in (("By sector, including inside funds", s["sectors"]), ("By country", s["countries"]),
                        ("Biggest companies you own, including inside funds", dict(list(s["companies"].items())[:8]))):
        st.markdown(f"#### {title}")
        for name, w in part.items():
            st.progress(min(w, 1.0), text=f"{safe(name)}: {w:.1%}")
    st.caption("Only each fund's 10 largest companies are available for free.")


def context(d: dict) -> str:
    f, r = d["facts"], d["result"]
    lines = [d.get("text") or ai.facts_text(f, d["metrics"], d["scores"], d["flags"]),
             f"RESULT: quality {r.quality}, attractiveness {r.attractiveness}, verdict {r.verdict}, {r.label}, fair value {r.fair}, "
             f"entry {r.entry_low} to {r.entry_high}, risk {r.risk_level}. {' '.join(r.notes)}"]
    if d["cases"] and r.fair:
        lines += ["CASES: " + str({k: a.model_dump() for k, a in d["cases"].items()}),
                  "FAIR VALUE TABLE BY GROWTH AND P/E (earnings method): " + str(valuation.sensitivity(f, d["cases"]["base"]))]
    if d["peers"]:
        lines.append("RIVALS: " + str(d["peers"]))
    if d["report"]:
        lines.append("REPORT: " + d["report"].model_dump_json())
    return "\n".join(lines + ([f"WEB NOTES: {d['notes']}"] if d["notes"] else []))


def analyst_tab() -> None:
    job, (key, problem) = runner().job, claude()
    if not key:
        st.info(problem or "Add your Claude API key to ask questions.")
        return
    if not job or job.running or job.error or "result" not in job.result:
        st.info("Analyse a company first, then ask about it here.")
        return
    d = job.result
    f = d["facts"]
    chat = st.session_state.setdefault(f"chat{f.ticker}", [])
    st.write(f"Ask about **{safe(f.name)}**. Each answer usually costs a small fraction of a cent.")
    picked = None
    for i, q in enumerate(("Why have its profit margins changed?", "Is its current valuation justified?",
                           "What if sales growth slowed to 5%?", "What are the biggest reasons not to invest?")):
        if st.button(q, key=f"q{i}"):
            picked = q
    with st.form("ask", clear_on_submit=True):
        typed = st.text_input("Your question")
        if st.form_submit_button("Ask") and typed:
            picked = typed[:500]
    if picked:
        usage = ai.Usage()
        try:
            with st.spinner("Thinking"):
                reply = ai.answer(anthropic.Anthropic(api_key=key), picked, context(d), chat, usage)
            chat += [{"role": "user", "content": picked}, {"role": "assistant", "content": reply}]
        except Exception as e:
            st.error(safe(explain(e, key)))
        finally:
            runner().record(usage.cost)
    for m in chat:
        with st.chat_message(m["role"]):
            st.markdown(safe(m["content"]))


def track_tab() -> None:
    st.write("Every report is logged and compared with buying an S&P 500 fund (VUAG) on the same day.")
    try:
        rows = track.load()
    except (ValueError, KeyError, TypeError):
        st.error("The log is damaged and couldn't be read.")
        return
    if not rows:
        st.info("No reports yet.")
    else:
        base = [{"Date": r["date"], "Ticker": r["ticker"], "Quality": r.get("quality"), "Attractiveness": r.get("attractiveness"),
                 "Verdict": r["verdict"]} for r in rows]
        if st.button("Update performance"):
            with st.spinner("Fetching prices"):
                for line, r in zip(base, rows):
                    try:
                        c = track.compare(r)
                        line |= {"Share": f"{c['stock']:+.1%}", "VUAG": f"{c['fund']:+.1%}", "Difference": f"{c['difference']:+.1%}"}
                    except Exception:  # one bad ticker shouldn't hide the rest
                        line |= {"Share": "no data", "VUAG": "", "Difference": ""}
        st.dataframe(pd.DataFrame(base), hide_index=True)
        st.caption("In pounds, dividends included. Give it at least a year before drawing conclusions.")
        st.download_button("Download log", track.LOG.read_text(), "ratings.jsonl")
    up = st.file_uploader("Restore a downloaded log", type=["jsonl"])
    if up and st.button("Replace the current log with this file"):
        try:
            text = up.getvalue().decode()
            track.parse(text)
        except (ValueError, KeyError, TypeError):
            st.error("That file isn't a valid log.")
            return
        track.LOG.write_text(text.rstrip("\n") + "\n")
        st.rerun()


login()
st.title("Longview")
st.caption("Invest with conviction. Is it a good business, at a good price, that can last?")
books = load_books()
mine = portfolio.weights(books[BOOKS[0]])
for tab, body in zip(st.tabs(["Analyse", "Screener", "Portfolio", "AI analyst", "Track record"]),
                     (lambda: analyse_tab(mine), screener_tab, lambda: portfolio_tab(books), analyst_tab, track_tab)):
    with tab:
        body()
