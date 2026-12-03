"""Streamlit UI: streamlit run app.py"""
import datetime as dt
import json
from pathlib import Path

import anthropic
import streamlit as st

from mtf import AnalysisRefused, analyze, to_markdown

JOURNAL = Path("journal.jsonl")

st.set_page_config(page_title="MTF Trade Analyzer", layout="wide")
st.title("Multi-timeframe trade analyzer (H1 · M15 · M5)")

cols = st.columns(3)
uploads = {}
for col, tf in zip(cols, ("H1", "M15", "M5")):
    with col:
        f = st.file_uploader(f"{tf} screenshot", type=["png", "jpg", "jpeg", "webp"], key=tf)
        if f:
            st.image(f, use_container_width=True)
            uploads[tf] = (f.getvalue(), f.name)

context = st.text_area("Context (optional)", placeholder="e.g. XAUUSD, London open, risk 1% of $10k, already long 1 lot from 2341")

if st.button("Analyze", type="primary", disabled=not uploads):
    if len(uploads) < 3:
        st.warning("Not all three timeframes uploaded — the analysis will flag what's missing and lower confidence.")
    with st.spinner("Reading charts…"):
        try:
            result = analyze(uploads, context)
        except AnalysisRefused as e:
            st.error(str(e)); st.stop()
        except anthropic.AuthenticationError:
            st.error("No valid Anthropic credentials. Run `ant auth login` or set ANTHROPIC_API_KEY."); st.stop()
        except anthropic.RateLimitError:
            st.error("Rate limited — try again in a moment."); st.stop()
        except anthropic.APIError as e:
            st.error(f"API error: {e}"); st.stop()

    p = result.final_plan
    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Verdict", p.verdict)
    m2.metric("Rating", f"{result.rating.score}/10")
    m3.metric("Direction", p.direction)
    m4.metric("Alignment", result.timeframe_alignment)
    st.markdown(to_markdown(result))

    with JOURNAL.open("a") as fh:
        fh.write(json.dumps({"time": dt.datetime.now().isoformat(), "context": context,
                             "analysis": result.model_dump()}) + "\n")
    st.caption(f"Saved to {JOURNAL} — add your actual result later to review which ratings pay.")
