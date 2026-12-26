import time

import pytest
import streamlit as st
from streamlit.testing.v1 import AppTest

from invest import data, research
from test_invest import facts

GOOD = "sk-ant-api03-" + "a" * 95


@pytest.mark.parametrize("key,expected", [
    ("your key", "doesn't start with"), ("sk-ant-api03-abc...xyz", "shortened preview"),
    ("sk-ant-api03-abc", "characters long"), (f"  {GOOD}\n", "looks complete"), (f"{GOOD} b", "contains a space"),
])
def test_key_mistakes_are_explained(monkeypatch, tmp_path, key, expected):
    import anthropic
    import httpx2

    st.cache_resource.clear()
    seen = []

    def reject(f, who, client, progress, memos):
        seen.append(client.api_key)
        r = httpx2.Response(401, request=httpx2.Request("POST", "https://example.com"))
        raise anthropic.AuthenticationError("no", response=r, body=None)
    monkeypatch.setattr(data, "fetch", lambda t: facts())
    monkeypatch.setattr(research, "run", reject)
    monkeypatch.setenv("APP_PASSWORD", "pw")
    monkeypatch.setenv("ANTHROPIC_API_KEY", key)
    at = AppTest.from_file("../invest_app.py", default_timeout=30)
    at.session_state["ok"] = True
    at.run()
    at.text_input[0].input("ACME")
    at.button[0].click().run()
    for _ in range(20):
        if at.error:
            break
        time.sleep(0.1)
        at.run()
    assert not at.exception
    assert expected in at.error[0].value and key.strip() not in at.error[0].value
    if key.strip() == GOOD:
        assert seen == [GOOD]
