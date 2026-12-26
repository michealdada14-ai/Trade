from types import SimpleNamespace as NS

from invest.ai import Report
from invest.data import build_facts


def info(**kw):
    return {"currentPrice": 100, "currency": "USD", "financialCurrency": "USD", "quoteType": "EQUITY", "marketCap": 1e9,
            "totalRevenue": 5e8, "profitMargins": 0.2, "revenueGrowth": 0.1, "longName": "Acme", "sector": "Technology", **kw}


def year(i, **kw):
    return {"year_end": f"{2025 - i}-12-31", "revenue": 5e8 / 1.1 ** i, "operating_income": 1.25e8 / 1.1 ** i, "net_income": 1e8 / 1.1 ** i,
            "interest": 1e6, "eps": 10 / 1.1 ** i, "tax_rate": 0.2, "diluted_shares": 1e7, "equity": 5e8, "debt": 1e8,
            "invested_capital": 6e8, "cash": 2e8, "current_assets": 3e8, "current_liabilities": 1e8,
            "free_cash_flow": 1e8 / 1.1 ** i, "stock_pay": 0, **kw}


def facts(years=None, **kw):
    return build_facts("ACME", info(**kw), years or [year(i) for i in range(4)], fx=lambda a, b: 1.0)


def case(g=0.10, m=0.20, pe=20, d=0.0):
    return {"revenue_growth": g, "net_margin": m, "exit_pe": pe, "yearly_dilution": d}


def report(**kw):
    d = dict(thesis="Costs $5 and $10 ![x](http://e.com/a.png)", what_it_does="Makes things", how_it_makes_money="Sells them",
             competitive_advantage="Brand", moat="Narrow", business_model_sustainable="Yes", management="Fine", suits_long_term="Yes",
             opportunities=["Growth"], threats=["Rivals"], reasons_not_to_invest=["Price"], would_prove_idea_wrong=["Sales fall"],
             risks=[{"title": "One big customer", "severity": "Medium", "explanation": "Relies on it", "basis": "General knowledge"}],
             risk_level="Medium", severe_concern=False, news=[{"item": 1, "what_happened": "News", "why_it_matters": "Matters",
                                                               "long_term_impact": "Neutral", "changes_thesis": False}],
             competitors=["AMD", "AVGO"], competitor_view="Close", bear=case(0.02, 0.1, 12), base=case(), bull=case(0.2, 0.25, 25),
             assumptions_reason="Because", valuation_method_suitable=True, portfolio_fit="OK", unclear=[], confidence="High")
    return Report(**{**d, **kw})


def reply(text="", stop="end_turn", parsed=None, events=(), output=1000, searches=0):
    return NS(content=[NS(type="text", text=text)], stop_reason=stop, parsed_output=parsed, container=None, events=events,
              usage=NS(input_tokens=5000, output_tokens=output, server_tool_use=NS(web_search_requests=searches)))


class FakeClient:
    def __init__(self, *responses):
        self.responses, self.calls = list(responses), []
        self.messages = NS(stream=self.stream)

    def stream(self, **kw):
        self.calls.append({**kw, "messages": list(kw["messages"])})
        r = self.responses.pop(0)

        class S:
            def __enter__(s): return s
            def __exit__(s, *a): return False
            def __iter__(s): return iter(r.events)
            def get_final_message(s): return r
        return S()
