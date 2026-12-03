"""Streamlit UI: streamlit run app.py"""
import datetime as dt
import json
from pathlib import Path

import anthropic
import streamlit as st

from mtf import SPECS, AnalysisRefused, analyze, evaluate, risk_markdown, snapshot, snapshot_text, to_markdown

JOURNAL = Path("journal.jsonl")

st.set_page_config(page_title="MTF Futures Analyzer", layout="wide")
st.title("Multi-timeframe futures analyzer (H1 · M15 · M5)")

c1, c2, c3, c4 = st.columns(4)
symbol = c1.selectbox("Contract", list(SPECS), index=list(SPECS).index("MNQ"))
account = c2.number_input("Account $", value=50000.0, step=1000.0)
risk_pct = c3.number_input("Risk % per trade", value=0.5, step=0.1)
use_data = c4.checkbox("Cross-check with delayed data", value=True)

cols = st.columns(3)
uploads = {}
for col, tf in zip(cols, ("H1", "M15", "M5")):
    with col:
        f = st.file_uploader(f"{tf} screenshot", type=["png", "jpg", "jpeg", "webp"], key=tf)
        if f:
            st.image(f, use_container_width=True)
            uploads[tf] = (f.getvalue(), f.name)

context = st.text_area("Context (optional)", placeholder="e.g. NY open, already long 2 from 21450, news at 10:00")

if st.button("Analyze", type="primary", disabled=not uploads):
    if len(uploads) < 3:
        st.warning("Not all three timeframes uploaded — confidence will be lowered.")
    snap, data_txt = {}, ""
    if use_data:
        try:
            snap = snapshot(symbol); data_txt = snapshot_text(symbol, snap)
        except Exception as e:  # data is optional
            st.info(f"Data feed unavailable ({e}); screenshots only.")
    with st.spinner("Reading charts…"):
        try:
            result = analyze(uploads, f"Contract: {symbol}. Account ${account:,.0f}, risk {risk_pct}%.\n{context}",
                             market_data=data_txt)
        except AnalysisRefused as e:
            st.error(str(e)); st.stop()
        except anthropic.AuthenticationError:
            st.error("No valid Anthropic credentials. Run `ant auth login` or set ANTHROPIC_API_KEY."); st.stop()
        except anthropic.RateLimitError:
            st.error("Rate limited — try again in a moment."); st.stop()
        except anthropic.APIError as e:
            st.error(f"API error: {e}"); st.stop()

    risk = evaluate(result, symbol, account, risk_pct, snap)
    p = result.final_plan
    m1, m2, m3, m4, m5 = st.columns(5)
    m1.metric("Verdict", p.verdict)
    m2.metric("Rating", f"{result.rating.score}/10")
    m3.metric("Direction", p.direction)
    m4.metric("Contracts", risk.contracts if risk.contracts is not None else "—")
    m5.metric("Alignment", result.timeframe_alignment)
    st.markdown(risk_markdown(risk, symbol))
    st.markdown(to_markdown(result))
    if data_txt:
        with st.expander("Data feed used"):
            st.text(data_txt)

    with JOURNAL.open("a") as fh:
        fh.write(json.dumps({"time": dt.datetime.now().isoformat(), "symbol": symbol, "context": context,
                             "contracts": risk.contracts, "rr": risk.rr, "warnings": risk.warnings,
                             "analysis": result.model_dump(), "outcome": None}) + "\n")
    st.caption(f"Saved to {JOURNAL}. Fill in 'outcome' later to see which ratings pay.")
