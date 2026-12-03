from .schema import MTFAnalysis


def _bullets(items):
    return "\n".join(f"- {i}" for i in items) if items else "- None"


def risk_markdown(r, symbol: str) -> str:
    if r.stop_ticks is None and not r.warnings:
        return ""
    rr = ", ".join(f"{k} {v}R" for k, v in r.rr.items())
    s = f"## Position size ({symbol})\n"
    if r.stop_ticks is not None:
        s += f"- Stop: {r.stop_ticks:.0f} ticks = ${r.risk_per_contract:.2f}/contract\n- Contracts: **{r.contracts}**\n- R:R: {rr}\n"
    return s + "".join(f"- ⚠️ {w}\n" for w in r.warnings)


def to_markdown(a: MTFAnalysis) -> str:
    p, tm, r = a.final_plan, a.trade_management, a.rating
    charts = "\n".join(
        f"| {c.timeframe} | {'yes' if c.readable else '**NO**'} | {c.trend} | {c.structure} | {'; '.join(c.key_levels)} |"
        for c in a.charts
    )
    scen = "\n".join(f"- ({s.likelihood}) {s.description} — trigger: {s.trigger}" for s in a.probable_scenarios) or "- None"
    return f"""# {p.verdict} — rating {r.score}/10 — confidence {p.confidence}

## Final plan
| | |
|---|---|
| H1 bias | {p.h1_bias} |
| M15 setup | {p.m15_setup} |
| M5 confirmation | {p.m5_confirmation} |
| Direction | **{p.direction}** |
| Entry | {p.entry} |
| Stacking zone | {p.stacking_zone} |
| Stop | {p.stop} |
| Targets | {p.targets} |
| Break-even | {p.break_even} |
| Trailing | {p.trailing} |
| Confidence | {p.confidence} |
| Verdict | **{p.verdict}** |

## Timeframes — {a.timeframe_alignment}
{a.alignment_explanation}
Counter-H1 reversal confirmed: {"yes" if a.reversal_confirmed_against_h1 else "no"}

| TF | Readable | Trend | Structure | Key levels |
|---|---|---|---|---|
{charts}

## Confirmed (visible on chart)
{_bullets(a.confirmed_observations)}

## Probable scenarios (interpretation)
{scen}

## Trade management
- Stop loss: {tm.stop_loss}
- Break-even: {tm.break_even}
- Trailing stop: {tm.trailing_stop}
- TP1: {tm.tp1}
- TP2: {tm.tp2}
- Final TP: {tm.final_tp}
- Max drawdown: {tm.max_drawdown}
- Stop stacking when: {tm.stop_stacking_when}

## Rating {r.score}/10
{r.rationale}

**Invalidated if:**
{_bullets(r.invalidation)}

**Avoid when:**
{_bullets(r.avoid_when)}

## Missing / unclear
{_bullets(a.missing_information)}

_Decision support only, not financial advice._
"""
