import time

import anthropic
import httpx2
import pytest
import streamlit as st
from streamlit.testing.v1 import AppTest

from helpers import facts, report
from invest import ai, data

GOOD = "sk-ant-api03-" + "a" * 95


@pytest.fixture
def app(monkeypatch, tmp_path):
    st.cache_resource.clear()
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(data, "fetch", lambda t, extras=True: facts())
    monkeypatch.setattr(data, "fetch_peers", lambda t, limit=4: [])
    monkeypatch.setenv("APP_PASSWORD", "pw")

    def start(key, **env):
        monkeypatch.setenv("ANTHROPIC_API_KEY", key)
        for k, value in env.items():
            monkeypatch.setenv(k, value)
        at = AppTest.from_file(str(__import__("pathlib").Path(__file__).parents[1] / "invest_app.py"), default_timeout=30)
        at.session_state["ok"] = True
        return at.run()
    return start


def analyse(at):
    at.text_input[0].input("ACME")
    next(b for b in at.button if b.label == "Analyse").click()
    at.run()
    for _ in range(50):
        if "Analysing" not in everything(at):
            break
        time.sleep(0.1)
        at.run()
    assert not at.exception
    return at


def everything(at):
    return " ".join(str(x.value) for kind in (at.markdown, at.caption, at.info, at.warning, at.error, at.success) for x in kind)


def test_locked_without_password(monkeypatch, app):
    at = app("")
    del at.session_state["ok"]
    at.run()
    assert not at.tabs and at.text_input[0].label == "Password"


def test_free_report_without_key(app):
    at = analyse(app(""))
    assert at.metric[0].label == "Business quality" and "Needs the AI report" in everything(at)


@pytest.mark.parametrize("key,expected", [("your key", "doesn't start with"), ("sk-ant-api03-abc...xyz", "shortened preview")])
def test_bad_key_is_explained_and_free_mode_works(app, key, expected):
    at = app(key)
    assert expected in at.warning[0].value and key not in at.warning[0].value
    assert analyse(at).metric


@pytest.mark.parametrize("key,expected", [("sk-ant-api03-abc", "characters long"), (f"  {GOOD}\n", "looks complete")])
def test_rejected_key_is_explained(app, monkeypatch, key, expected):
    def reject(client, *a):
        assert client.api_key == key.strip()
        raise anthropic.AuthenticationError("no", body=None, response=httpx2.Response(401, request=httpx2.Request("POST", "https://e.com")))
    monkeypatch.setattr(ai, "write_report", reject)
    at = analyse(app(key))
    assert expected in at.error[0].value and key.strip() not in at.error[0].value


def test_ai_report_is_shown_logged_and_reused(app, monkeypatch, tmp_path):
    calls = []

    def write(client, text, cases, investor, notes, usage):
        calls.append(investor)
        usage.output += 10_000
        return report()
    monkeypatch.setattr(ai, "write_report", write)
    at = analyse(app(GOOD, PORTFOLIO_JSON='[{"ticker":"ACME","value":25},{"ticker":"VUAG.L","value":75}]'))
    text = everything(at)
    assert "0.5 US cents" in text and "One big customer" in text and "](http://" not in text
    assert "ACME: 25.0%" in calls[0]
    analyse(at)
    assert len(calls) == 1 and len((tmp_path / "ratings.jsonl").read_text().splitlines()) == 1


def test_daily_limit_stops_ai(app):
    at = app(GOOD, DAILY_LIMIT_USD="0")
    assert "limit" in at.warning[0].value
