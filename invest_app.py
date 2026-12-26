"""Long-term stock analyser: streamlit run invest_app.py"""
import hmac
import json
import os
import re
import time
from dataclasses import asdict
from pathlib import Path

import anthropic
import pandas as pd
import streamlit as st

from invest import jobs, research, track
from invest.data import DataError, facts_text, fetch
from invest.valuation import REQUIRED_RETURN, YEARS, evaluate

PORTFOLIO = Path("portfolio.json")
PROFILE = ("UK investor using a Stocks ISA. Time horizon 5+ years. Would hold or buy more after a 30% fall. "
           "Wants a mix of growth and dividends from UK and US shares, in a focused portfolio of roughly 10-15 stocks "
           "alongside index funds. Not day trading.")
LABELS = {"business_quality": "Business quality", "growth": "Growth", "financial_health": "Financial health",
          "valuation": "Valuation", "safety": "Safety"}

st.set_page_config(page_title="Stock analyser", page_icon=":material/monitoring:")


def secret(name: str) -> str:
    try:
        return str(st.secrets.get(name, "")) or os.environ.get(name, "")
    except FileNotFoundError:
        return os.environ.get(name, "")


def safe(text: str) -> str:
    """Stop model text being rendered as maths, images or links."""
    return re.sub(r"([$\[\]<>`*_~])", r"\\\1", str(text))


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
    return f"{sign}{x:,.2f}"


def login() -> None:
    expected = secret("APP_PASSWORD")
    if not expected:
        st.error("Set APP_PASSWORD in `.streamlit/secrets.toml` first. See INVESTING.md.")
        st.stop()
    if st.session_state.get("ok"):
        return
    st.title("Stock analyser")
    with st.form("login"):
        given = st.text_input("Password", type="password")
        if st.form_submit_button("Log in", type="primary"):
            if hmac.compare_digest(given.encode(), expected.encode()):
                st.session_state.ok = True
                st.rerun()
            time.sleep(1)
            st.error("Wrong password.")
    st.stop()


def clean_holdings(rows) -> list:
    out = []
    for r in rows:
        ticker, value = str(r.get("ticker") or "").strip().upper(), pd.to_numeric(r.get("value"), errors="coerce")
        if ticker and pd.notna(value) and value > 0:
            out.append({"ticker": ticker, "value": float(value)})
    return out


def load_holdings() -> list:
    try:
        text = PORTFOLIO.read_text() if PORTFOLIO.exists() else secret("PORTFOLIO_JSON")
        return clean_holdings(json.loads(text)) if text else []
    except (ValueError, AttributeError, TypeError):
        st.warning("Your saved portfolio couldn't be read, so it was ignored.")
        return []


def show(run: dict, holdings: list) -> None:
    f, a, r = run["facts"], run["assessment"], run["result"]
    st.subheader(safe(f.name))
    st.caption(f"{f.ticker} · {f.as_of}")
    c1, c2, c3 = st.columns(3)
    c1.metric("Rating", f"{r.rating}/10")
    c2.metric("Price", money(f.price, f.currency))
    c3.metric("Confidence", a.confidence)
    box = {"Buy candidate": st.success, "Avoid for now": st.error}.get(r.verdict, st.warning)
    box(f"**{r.verdict}**")

    st.markdown("#### Suggested entry")
    if r.entry_high:
        st.markdown(f"**{safe(money(r.entry_low, f.currency))} to {safe(money(r.entry_high, f.currency))}**")
        gap = f.price / r.entry_high - 1
        st.write(f"Today's price is {abs(gap):.0%} {'above' if gap > 0 else 'below'} the top of this range.")
    else:
        st.write("No entry range for this one. The reason is below.")
    for n in r.notes:
        st.info(safe(n))
    total = sum(h["value"] for h in holdings)
    held = sum(h["value"] for h in holdings if h["ticker"] == f.ticker)
    line = f"For a {a.risk_level.lower()} risk share, keep it to about {r.max_position:.0%} of your portfolio at most."
    if held and total:
        line += f" You already have {held / total:.1%} in it" + (", which is over that." if held / total > r.max_position else ".")
    st.write(line)
    st.caption("Position limits are rules of thumb built into this app.")

    st.markdown("#### Scores")
    for key, label in LABELS.items():
        if key in r.scores:
            st.progress(r.scores[key] / 10, text=f"{label}: {r.scores[key]:g}/10")
            if key == "valuation":
                st.caption(f"Base case works out at about {r.expected_return:.0%} a year over {YEARS} years.")
            else:
                st.caption(safe(getattr(a, key).reason))

    st.markdown("#### What it does")
    st.write(safe(a.what_it_does))
    for title, items in (("The case for", a.case_for), ("The case against", a.case_against),
                         ("What would prove the idea wrong", a.would_prove_idea_wrong),
                         ("Coming up", a.upcoming_events)):
        if items:
            st.markdown(f"#### {title}")
            st.markdown("\n".join(f"- {safe(x)}" for x in items))
    st.markdown("#### How it fits your portfolio")
    st.write(safe(a.portfolio_fit))
    gaps = f.warnings + a.missing_or_uncertain
    if gaps:
        st.markdown("#### Data problems and gaps")
        st.markdown("\n".join(f"- {safe(x)}" for x in gaps))

    with st.expander("How the fair value was worked out"):
        if r.fair:
            rows = []
            for case in ("bear", "base", "bull"):
                x = getattr(a, case)
                rows.append({"Case": case.title(), "Growth a year": f"{x.revenue_growth:.0%}",
                             "Profit margin": f"{x.net_margin:.0%}", "P/E in year 5": f"{x.exit_pe:g}",
                             "Share count change": f"{x.yearly_dilution:+.1%}",
                             "Value today": money(r.fair[case], f.currency)})
            st.dataframe(pd.DataFrame(rows), hide_index=True)
            if r.growth_priced_in is not None:
                st.write(f"To earn {REQUIRED_RETURN:.0%} a year from today's price, revenue would need to grow about "
                         f"{r.growth_priced_in:.0%} a year for {YEARS} years on base-case margins.")
            for case in ("bear", "base", "bull"):
                st.write(f"**{case.title()}:** {safe(getattr(a, case).reasoning)}")
            st.caption("Extreme assumptions are limited before the calculation. The entry range is the base value minus a "
                       "safety margin of 15% to 50%, depending on risk.")
        else:
            st.write("No fair value was calculated.")
    with st.expander(f"Sources ({len(a.sources)})"):
        for s in a.sources:
            st.write(f"{s.title} ({s.date})")
            st.link_button("Open source", s.url)
    with st.expander("Full research memo"):
        st.text(run["memo"])
    u = run["usage"]
    cost = "" if u.cost is None else f"Estimated cost: {safe(money(u.cost, 'USD'))} ({u.searches} web searches). "
    st.caption(cost + "Structured research, not regulated financial advice.")


@st.cache_resource
def runner() -> jobs.Runner:
    return jobs.Runner()


def explain(e: Exception, key: str) -> str:
    if isinstance(e, (DataError, research.ResearchError)):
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


def analyse(ticker: str, key: str, holdings: list, memos: dict, progress) -> dict:
    """Runs in a background thread, so it must not call Streamlit."""
    f = fetch(ticker)
    if f.kind != "EQUITY" or not key:
        return {"facts": f}
    client = anthropic.Anthropic(api_key=key)
    a, memo, usage = research.run(f, research.investor_text(PROFILE, holdings, f.ticker), client, progress, memos)
    r = evaluate(f, a)
    track.save({"date": f.as_of, "ticker": f.ticker, "name": f.name, "price": f.price, "currency": f.currency,
                "rating": r.rating, "verdict": r.verdict, "entry_low": r.entry_low, "entry_high": r.entry_high,
                "fair_value": r.fair, "facts": asdict(f), "assessment": a.model_dump()})
    return {"facts": f, "assessment": a, "result": r, "memo": memo, "usage": usage}


@st.fragment(run_every=2)
def show_progress(job: jobs.Job) -> None:
    if not job.running:
        st.rerun()
    with st.container(border=True):
        st.markdown(f"**Analysing {safe(job.ticker)}** · {job.elapsed}")
        st.write(safe(job.message))
        st.caption("This usually takes several minutes. You can lock your phone or switch apps, then come back to this page.")


def analyse_tab(holdings: list) -> None:
    with st.form("analyse"):
        ticker = st.text_input("Ticker", placeholder="AAPL, or TSCO.L for UK shares").strip().upper()
        go = st.form_submit_button("Analyse", type="primary")
    if go and ticker:
        key = secret("ANTHROPIC_API_KEY").strip().strip("\"'“”‘’").strip()
        if key and (not key.isascii() or not key.startswith("sk-ant-") or "..." in key):
            st.error(f"The Claude API key isn't right. {key_problem(key)}")
            return
        memos = runner().memos
        if not runner().start(ticker, lambda progress: analyse(ticker, key, holdings, memos, progress),
                              lambda e: explain(e, key)):
            st.warning("An analysis is already running. Wait for it to finish first.")
    job = runner().job
    if not job:
        return
    if job.running:
        show_progress(job)
    elif job.error:
        st.error(f"{safe(job.ticker)}: {safe(job.error)}")
    elif "result" in job.result:
        show(job.result, holdings)
    elif job.result["facts"].kind != "EQUITY":
        st.info(f"{safe(job.result['facts'].name)} is a fund or other product. This tool only rates individual companies.")
    else:
        st.info("No Claude API key is set up yet, so here are the raw figures without a rating.")
        st.text(facts_text(job.result["facts"]))


def portfolio_tab(holdings: list) -> None:
    st.write("Add what you own and its current value in pounds. Only percentages are sent to Claude, not amounts.")
    df = pd.DataFrame(holdings or [{"ticker": "", "value": None}], columns=["ticker", "value"])
    edited = st.data_editor(df, num_rows="dynamic", hide_index=True, width="stretch", column_config={
        "ticker": st.column_config.TextColumn("Ticker"),
        "value": st.column_config.NumberColumn("Value (£)", min_value=0, format="%.2f")})
    if st.button("Save portfolio"):
        PORTFOLIO.write_text(json.dumps(clean_holdings(edited.to_dict("records")), indent=2))
        st.rerun()
    total = sum(h["value"] for h in holdings)
    if total:
        st.metric("Total", money(total, "GBP"))
        for h in sorted(holdings, key=lambda h: -h["value"]):
            st.progress(h["value"] / total, text=f"{safe(h['ticker'])}: {h['value'] / total:.1%}")


def track_tab() -> None:
    st.write("Every rating is logged and compared with buying an S&P 500 fund (VUAG) on the same day.")
    try:
        rows = track.load()
    except (ValueError, KeyError, TypeError):
        st.error("The rating log is damaged and couldn't be read."); return
    if not rows:
        st.info("No ratings yet.")
    else:
        if st.button("Update performance"):
            table = []
            with st.spinner("Fetching prices"):
                for r in rows:
                    line = {"Date": r["date"], "Ticker": r["ticker"], "Rating": r["rating"], "Verdict": r["verdict"]}
                    try:
                        c = track.compare(r)
                        line |= {"Stock": f"{c['stock']:+.1%}", "VUAG": f"{c['fund']:+.1%}",
                                 "Difference": f"{c['difference']:+.1%}"}
                    except Exception:  # one bad ticker shouldn't hide the rest
                        line |= {"Stock": "no data", "VUAG": "", "Difference": ""}
                    table.append(line)
            st.session_state.table = table
        table = st.session_state.get("table") or [
            {"Date": r["date"], "Ticker": r["ticker"], "Rating": r["rating"], "Verdict": r["verdict"]} for r in rows]
        st.dataframe(pd.DataFrame(table), hide_index=True)
        st.caption("Returns are in pounds and include dividends. Give it at least a year before drawing conclusions.")
        st.download_button("Download log", track.LOG.read_text(), "ratings.jsonl")
    up = st.file_uploader("Restore a downloaded log", type=["jsonl"])
    if up and st.button("Replace the current log with this file"):
        try:
            text = up.getvalue().decode()
            track.parse(text)
        except (ValueError, KeyError, TypeError):
            st.error("That file isn't a valid rating log."); return
        track.LOG.write_text(text.rstrip("\n") + "\n")
        st.session_state.pop("table", None)
        st.rerun()


login()
st.title("Stock analyser")
mine = load_holdings()
t1, t2, t3 = st.tabs(["Analyse", "Portfolio", "Track record"])
with t1:
    analyse_tab(mine)
with t2:
    portfolio_tab(mine)
with t3:
    track_tab()
