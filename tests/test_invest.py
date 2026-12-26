import json
import threading
from types import SimpleNamespace as NS

import pandas as pd
import pytest

from helpers import FakeClient, case, facts, info, reply, report, year
from invest import ai, portfolio, screener, track, valuation as v
from invest.data import DataError, build_facts, parse_news
from invest.jobs import Runner
from invest.metrics import cagr, quality, quality_total, red_flags, table, trend


def cases(**kw):
    return {k: v.Assumptions(**c) for k, c in {"bear": case(0.02, 0.1, 12), "base": case(), "bull": case(0.2, 0.25, 25), **kw}.items()}


def test_pence_and_foreign_accounts():
    f = build_facts("X.L", info(currentPrice=500, currency="GBp"), [year(0)], fx=lambda a, b: 0.8)
    assert (f.price, f.currency, f.shares, f.revenue) == (5, "GBP", 2e8, 4e8)


def test_missing_data():
    with pytest.raises(DataError):
        build_facts("ZZZ", {}, [])
    f = facts(totalRevenue=None)
    assert f.revenue == 5e8 and "wasn't" not in f.warnings[0] and "year to 2025-12-31" in f.warnings[0]
    f = build_facts("A", info(financialCurrency="TWD"), [year(0)], fx=lambda a, b: None)
    assert v.evaluate(f, 80, cases(), []).verdict == "No price view"
    table(f), red_flags(f)
    empty = build_facts("A", info(totalRevenue=None), [], fx=lambda a, b: 1)
    table(empty)
    assert quality_total(quality([])) is None and v.evaluate(empty, None, None, []).verdict == "Not enough data"


def test_growth_and_trend():
    assert cagr([121, 110, 100], 2) == pytest.approx(0.1)
    assert cagr([5, -1], 1) is None and cagr([5], 1) is None
    assert trend([0.3, 0.2, 0.2]) == "Improving" and trend([0.3, 0.2, 0.2], False) == "Deteriorating"
    assert trend([1]) == "Not enough data"


def test_quality_separates_good_from_bad():
    good = quality([year(i) for i in range(4)])
    bad = quality([year(i, net_income=-1e8, operating_income=-1e8, free_cash_flow=-1e8, equity=-1e7, diluted_shares=1e7 * 2 ** (3 - i))
                   for i in range(4)])
    assert quality_total(good) > 70 > 30 > quality_total(bad)
    assert "Financial health" not in quality([year(0)], "Financial Services")


def test_red_flags():
    f = facts([year(i, net_income=-1e8, free_cash_flow=-2e8, diluted_shares=1e7 * 1.5 ** (3 - i)) for i in range(4)], beta=2.5)
    found = {x.title: x.severity for x in red_flags(f)}
    assert found["Losing money"] == found["Burning cash"] == found["Shareholders being diluted"] == "High"
    assert "Very volatile share price" in found and red_flags(facts()) == []


def test_fair_value_arithmetic():
    f = facts()
    # 50 sales a share x 1.1^5 x 20% x 20, discounted at 10% = 200
    assert v.fair_value(f, cases()["base"]) == pytest.approx(200)
    r = v.evaluate(f, 80, cases(), [])
    assert r.fair["base"] == pytest.approx((200 + r.dcf) / 2)
    assert r.entry_high == pytest.approx(r.fair["base"] * 0.85) and r.fair["bear"] < r.fair["base"] < r.fair["bull"]
    diluted = cases()["base"].model_copy(update={"yearly_dilution": 0.10})
    assert v.fair_value(f, diluted) == pytest.approx(200 / 1.1 ** 5)


def test_dcf_matches_a_growing_perpetuity():
    f = facts(totalCash=0, totalDebt=0)
    a = v.Assumptions(**case(g=0.03))
    # flat 3% growth forever: next year's cash / (10% - 3%), per share
    assert v.dcf_value(f, a) == pytest.approx(1e8 * 1.03 / 0.07 / 1e7)


def test_forecast_fades():
    rows = v.forecast(facts(), v.Assumptions(**case(g=0.2)))
    assert rows[5]["revenue"] == pytest.approx(5e8 * 1.2 ** 5)
    assert rows[15]["revenue"] / rows[14]["revenue"] == pytest.approx(1.03)


def test_verdict_rules():
    dear = facts(currentPrice=400, marketCap=4e9)
    assert v.evaluate(dear, 95, cases(), []).verdict.startswith("Watch")
    assert v.evaluate(dear, 95, cases(), []).attractiveness < 60
    fair = facts(currentPrice=130, marketCap=1.3e9)
    f = build_facts("ACME", {**info(), "currentPrice": 180, "marketCap": 1.8e9}, [year(i) for i in range(4)], fx=lambda a, b: 1)
    r = v.evaluate(f, 80, cases(base=case(0.12, 0.25, 20), bull=case(0.2, 0.3, 25)), [])
    assert r.verdict == "Buy candidate" and v.evaluate(f, 80, cases(base=case(0.12, 0.25, 20), bull=case(0.2, 0.3, 25)), [],
                                                       confidence="Low").verdict == "Possible small position"
    assert v.evaluate(facts(currentPrice=20, marketCap=2e8), 95, cases(), []).attractiveness < 80  # too good to be true
    assert v.evaluate(fair, 80, cases(), [], severe=True).attractiveness == 20
    assert v.evaluate(fair, 40, cases(), []).verdict == "Avoid for now"
    assert v.evaluate(facts(sector="Financial Services"), 80, cases(), []).fair == {}
    lossy = v.evaluate(fair, 60, cases(bear=case(m=-0.2), base=case(m=-0.1)), [])
    assert lossy.entry_high is None


def test_ai_cannot_lower_risk_or_be_much_rosier():
    flags = red_flags(facts([year(i, net_income=-1e8) for i in range(4)]))
    assert v.evaluate(facts(), 60, cases(), flags, risk_level="Low").risk_level == "High"
    start = v.starting_assumptions(facts())
    out = ai.sensible({"base": v.Assumptions(**case(0.6, 0.6, 40, -0.05))}, start)["base"]
    assert out.revenue_growth <= start["bull"].revenue_growth and out.net_margin <= start["bull"].net_margin
    assert v.starting_assumptions(facts([year(0, net_income=-1)], profitMargins=-0.1)) is None


def test_news_parsing_drops_unusable_items():
    items = [{"title": "A", "link": "https://x.com/a", "providerPublishTime": 1766000000, "publisher": "P"}, {"title": "No link"},
             {"content": {"title": "B", "pubDate": "2026-01-02T00:00:00Z", "canonicalUrl": {"url": "https://x.com/b"}}},
             {"title": "Bad", "link": "javascript:alert(1)", "providerPublishTime": 1766000000}]
    assert {n["title"] for n in parse_news(items)} == {"A", "B"}


def test_one_cheap_call_without_web_tools():
    usage, c = ai.Usage(), FakeClient(reply(parsed=report(), output=6000))
    f = facts()
    who = ai.investor_text("Profile", {"VUAG.L": 0.9, "ACME": 0.1}, "ACME")
    ai.write_report(c, ai.facts_text(f, table(f), {}, []), v.starting_assumptions(f), who, "", usage)
    assert len(c.calls) == 1 and "tools" not in c.calls[0] and "VUAG.L: 90.0%" in str(c.calls[0]["messages"])
    assert usage.cost == pytest.approx(0.0005 + 0.003)


def test_web_check_never_sees_holdings_and_costs_are_counted():
    usage, seen = ai.Usage(), []
    event = NS(type="content_block_stop", content_block=NS(type="server_tool_use", name="web_search", input={"query": "acme"}))
    c = FakeClient(reply("one", "pause_turn", searches=1, events=[event]), reply("two", searches=1))
    assert ai.web_notes(c, facts(), usage, seen.append) == "one\ntwo"
    assert seen == ["Searching: acme"] and usage.searches == 2 and usage.cost > 0.02


def test_failed_calls_still_count_and_time_out(monkeypatch):
    usage = ai.Usage()
    with pytest.raises(ai.AIError):
        ai.write_report(FakeClient(reply(stop="max_tokens")), "", None, "", "", usage)
    assert usage.cost > 0
    monkeypatch.setattr(ai, "TIME_LIMIT", -1)
    with pytest.raises(ai.AIError, match="too long"):
        ai.answer(FakeClient(reply("x", events=[NS(type="text")])), "q", "ctx", [], usage)


def test_screener_query():
    s = ai.Screen(**{**{k: None for k in ai.Screen.model_fields}, "region": "UK", "max_pe": 15, "min_dividend_yield": 3,
                     "positive_free_cash_flow": True})
    assert "P/E below 15" in screener.describe(s) and "dividend yield above 3%" in screener.describe(s)
    assert "LSE" in str(screener.build_query(s).to_dict())


def test_portfolio_counts_shares_inside_funds():
    base = {"closes": None, "live": True}
    h = [{"ticker": "FUND", "name": "Fund", "kind": "ETF", "now": 900, "cost": 800, "income": 9, "sectors": {"Technology": 0.5},
          "country": "Inside funds", "inside": {"ACME": 0.1}, **base},
         {"ticker": "ACME", "name": "Acme", "kind": "EQUITY", "now": 100, "cost": None, "income": 0, "sectors": {"Technology": 1.0},
          "country": "US", "inside": {}, **base}]
    s = portfolio.summary(h)
    assert s["companies"]["ACME"] == pytest.approx(0.19) and s["sectors"]["Technology"] == pytest.approx(0.55)
    assert s["gain"] == 100 and any("real exposure is 19.0%" in n for n in s["notes"])
    assert portfolio.clean([{"ticker": "a", "value": 5}, {"ticker": "", "value": 5}, {"ticker": "b"}])[0]["ticker"] == "A"


def test_portfolio_risk():
    days = pd.date_range("2026-01-01", periods=200)
    up = pd.Series(range(100, 300), index=days, dtype=float)
    r = portfolio.risk([{"ticker": "A", "now": 1, "closes": up}], up)
    assert r["return"] == pytest.approx(r["fund_return"]) and r["worst_fall"] == 0


def test_track_and_backtest(tmp_path):
    e = {"date": "2026-01-02", "ticker": "ACME", "currency": "USD", "verdict": "x"}
    track.save(e, tmp_path / "l")
    assert track.load(tmp_path / "l") == [e]
    g = {"ACME": 1.2, "USDGBP=X": 0.9, "VUAG.L": 1.05}
    assert track.compare(e, lambda t, s: g[t])["difference"] == pytest.approx(0.03)
    rows = track.backtest(facts(), lambda t, s: g[t])
    assert [r["Scored on"][:4] for r in rows] == ["2026", "2025", "2024"]
    with pytest.raises((ValueError, KeyError)):
        track.parse(json.dumps({"date": "bad"}))


def test_only_one_job_at_a_time():
    gate, r = threading.Event(), Runner()
    assert r.start("A", lambda p: gate.wait(5), str)
    assert not r.start("B", lambda p: None, str)
    gate.set()
    r.job._thread.join(5)
    assert r.start("B", lambda p: 1 / 0, lambda e: "bad")
    r.job._thread.join(5)
    assert r.job.error == "bad"
    r.record(0.1), r.record(0.1)
    assert r.spent_today() == pytest.approx(0.2)
