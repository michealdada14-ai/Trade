import json
from types import SimpleNamespace as NS

import pytest

from invest import research, track
from invest.data import DataError, build_facts
from invest.schema import Assessment
from invest.valuation import evaluate, future_price


def info(**kw):
    return {"currentPrice": 100, "currency": "USD", "financialCurrency": "USD", "quoteType": "EQUITY",
            "marketCap": 1e9, "totalRevenue": 5e8, "longName": "Acme", **kw}


def years(*shares):
    return [{"year_end": f"{2025 - i}-12-31", "revenue": 1, "diluted_shares": s} for i, s in enumerate(shares)]


def case(g=0.10, m=0.20, pe=20, d=0.0):
    return {"revenue_growth": g, "net_margin": m, "exit_pe": pe, "yearly_dilution": d, "reasoning": "r"}


def assessment(score=8, **kw):
    cat = {"score": score, "reason": "Revenue was $5m"}
    d = dict(what_it_does="Makes things", business_quality=cat, growth=cat, financial_health=cat, safety=cat,
             risk_level="Medium", going_concern_or_fraud_flag=False, bear=case(0.02, 0.1, 12), base=case(),
             bull=case(0.2, 0.25, 25), valuation_method_suitable=True, diluted_shares=None, case_for=["a"],
             case_against=["b"], would_prove_idea_wrong=["c"], upcoming_events=[], portfolio_fit="ok",
             missing_or_uncertain=[], confidence="High",
             sources=[{"title": "10-K", "url": "https://example.com/10k", "date": "2026"}])
    return Assessment(**{**d, **kw})


def facts(**kw):
    return build_facts("ACME", info(**kw), years(1e7, 1e7, 1e7), fx=lambda a, b: 1.0)


def test_pence_and_foreign_accounts():
    f = build_facts("X.L", info(currentPrice=500, currency="GBp"), years(1, 1, 1), fx=lambda a, b: 0.8)
    assert (f.price, f.currency, f.shares, f.revenue) == (5, "GBP", 2e8, 4e8)


def test_missing_price_revenue_and_fx():
    with pytest.raises(DataError):
        build_facts("ZZZ", {}, [])
    for f in (facts(totalRevenue=None), build_facts("A", info(financialCurrency="TWD"), years(1, 1, 1), fx=lambda a, b: None)):
        r = evaluate(f, assessment())
        assert r.entry_high is None and r.verdict == "No price view"


def test_dilution_and_bad_pe_flagged():
    w = " ".join(build_facts("M", info(trailingPE=0.13), years(6e5, 8e4, 1e4), fx=lambda a, b: 1).warnings)
    assert "dilution" in w and "implausibly" in w


def test_fair_value_arithmetic():
    r = evaluate(facts(), assessment())
    # 50 revenue/share x 1.1^5 x 20% x 20, discounted at 10% = 200
    assert r.fair["base"] == pytest.approx(200)
    assert r.entry_high == pytest.approx(150)
    assert r.growth_priced_in == pytest.approx((0.5 ** 0.2) * 1.1 - 1)
    assert r.fair["bear"] < r.fair["base"] < r.fair["bull"]
    assert r.verdict == "Buy candidate"


def test_dilution_lowers_value():
    a = assessment()
    diluted = a.base.model_copy(update={"yearly_dilution": 0.10})
    assert future_price(diluted, 50) == pytest.approx(future_price(a.base, 50) / 1.1 ** 5)


def test_verdict_rules():
    assert evaluate(facts(currentPrice=160, marketCap=1.6e9), assessment()).verdict.startswith("Watch")
    assert evaluate(facts(), assessment(confidence="Low")).verdict == "Possible small position"
    bad = evaluate(facts(), assessment(going_concern_or_fraud_flag=True))
    assert bad.rating == 3 and bad.verdict == "Avoid for now"
    loss = evaluate(facts(), assessment(bear=case(m=-.2), base=case(m=-.1), bull=case()))
    assert loss.entry_high is None and loss.scores["valuation"] == 1
    assert evaluate(facts(), assessment(valuation_method_suitable=False)).fair == {}


def test_higher_share_count_is_used():
    r = evaluate(facts(), assessment(diluted_shares=2e7))
    assert r.fair["base"] == pytest.approx(100) and "20m" in r.notes[0]
    assert evaluate(facts(), assessment(diluted_shares=5e6)).fair["base"] == pytest.approx(200)


class FakeClient:
    def __init__(self, *responses):
        self.responses, self.calls = list(responses), []
        self.beta = NS(messages=NS(stream=self.stream))

    def stream(self, **kw):
        self.calls.append({**kw, "messages": list(kw["messages"])})
        r = self.responses.pop(0)

        class S:
            def __enter__(s): return s
            def __exit__(s, *a): return False
            def __iter__(s): return iter(getattr(r, "events", []))
            def get_final_message(s): return r
        return S()


def reply(text="", stop="end_turn", parsed=None, container=None):
    return NS(content=[NS(type="text", text=text)], stop_reason=stop, parsed_output=parsed, container=container,
              usage=NS(input_tokens=10, output_tokens=5, server_tool_use=NS(web_search_requests=1)))


def test_research_resumes_and_keeps_holdings_out_of_web_step():
    c = FakeClient(reply("one ", "pause_turn", container=NS(id="c1")), reply("two https://example.com/10k"),
                   reply(parsed=assessment()))
    who = research.investor_text("Profile", [{"ticker": "SECRET", "value": 75}, {"ticker": "ACME", "value": 25}], "ACME")
    a, memo, usage = research.run(facts(), who, c)
    assert memo.startswith("one two") and usage.input == 30 and len(a.sources) == 1
    assert c.calls[1]["container"] == "c1" and len(c.calls[1]["messages"]) == 2
    assert "SECRET" not in str(c.calls[:2]) and "SECRET: 75.0%" in str(c.calls[2])
    assert "tools" not in c.calls[2]


def test_unmatched_sources_dropped_and_early_stop_raises():
    c = FakeClient(reply("memo with no links"), reply(parsed=assessment()))
    a, _, _ = research.run(facts(), "", c)
    assert a.sources == [] and a.confidence == "Low"
    with pytest.raises(research.ResearchError):
        research.run(facts(), "", FakeClient(reply("x", "refusal")))


def test_track_compares_in_pounds(tmp_path):
    e = {"date": "2026-01-02", "ticker": "ACME", "currency": "USD", "rating": 7, "verdict": "x"}
    track.save(e, tmp_path / "l"); assert track.load(tmp_path / "l") == [e]
    g = {"ACME": 1.2, "USDGBP=X": 0.9, "VUAG.L": 1.05}
    assert track.compare(e, lambda t, s: g[t])["difference"] == pytest.approx(0.03)
    with pytest.raises((ValueError, KeyError)):
        track.parse(json.dumps({"date": "bad"}))


def test_progress_and_time_limit(monkeypatch):
    r, seen = reply("memo"), []
    r.events = [NS(type="text"), NS(type="content_block_stop", content_block=NS(
        type="server_tool_use", name="web_search", input={"query": "acme results"}))]
    research.gather(FakeClient(r), facts(), research.Usage(), seen.append)
    assert seen == ["Searching: acme results"]
    monkeypatch.setattr(research, "TIME_LIMIT", -1)
    with pytest.raises(research.ResearchError, match="too long"):
        research.gather(FakeClient(r), facts(), research.Usage())


def test_only_one_job_at_a_time():
    import threading
    from invest.jobs import Runner
    gate, r = threading.Event(), Runner()
    assert r.start("A", lambda p: gate.wait(5), str)
    assert not r.start("B", lambda p: None, str)
    gate.set(); r.job._thread.join(5)
    assert r.job.result is True and r.start("B", lambda p: 1 / 0, lambda e: "bad")
    r.job._thread.join(5)
    assert r.job.error == "bad"


def test_cost_estimate():
    u = research.Usage()
    u.add(NS(input_tokens=1000, cache_creation_input_tokens=100_000, cache_read_input_tokens=500_000, output_tokens=10_000,
             server_tool_use=NS(web_search_requests=5)))
    assert u.cost == pytest.approx(0.004 + 0.5 + 0.1 + 0.2 + 0.05)


def test_failed_scoring_does_not_pay_for_research_twice():
    memos = {}
    c = FakeClient(reply("memo https://example.com/10k"), reply(stop="max_tokens"), reply(parsed=assessment()))
    with pytest.raises(research.ResearchError):
        research.run(facts(), "", c, memos=memos)
    research.run(facts(), "", c, memos=memos)
    assert len(c.calls) == 3 and c.calls[0]["cache_control"] and "tools" not in c.calls[2]
