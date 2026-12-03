"""Send H1 / M15 / M5 screenshots to Claude and get a validated MTFAnalysis back."""
import base64
from typing import Dict, Optional

import anthropic

from .prompt import SYSTEM_PROMPT, user_prompt
from .schema import MTFAnalysis

MODEL = "claude-opus-5-5"
MEDIA_TYPES = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp", "gif": "image/gif"}


class AnalysisRefused(RuntimeError):
    pass


def _image_block(data: bytes, filename: str) -> dict:
    ext = filename.rsplit(".", 1)[-1].lower()
    return {
        "type": "image",
        "source": {
            "type": "base64",
            "media_type": MEDIA_TYPES.get(ext, "image/png"),
            "data": base64.standard_b64encode(data).decode("utf-8"),
        },
    }


def apply_guardrails(a: MTFAnalysis) -> MTFAnalysis:
    """Hard-enforce the key rules even if the model drifts."""
    plan = a.final_plan
    a.rating.score = max(1, min(10, a.rating.score))
    if a.timeframe_alignment == "Conflicting":
        plan.direction = "No trade (wait)"
        plan.verdict = "Neutral / Wait"
        plan.stacking_zone = "None - timeframes conflict"
        a.rating.score = min(a.rating.score, 4)
    if plan.direction == "No trade (wait)":
        plan.verdict = "Neutral / Wait"
    if plan.verdict.startswith("Strong") and (a.rating.score < 8 or a.timeframe_alignment != "Aligned"):
        plan.verdict = "Buy" if "Buy" in plan.verdict else "Sell"
    if any(not c.readable for c in a.charts) and plan.confidence == "High":
        plan.confidence = "Medium"
    return a


def analyze(images: Dict[str, Optional[tuple]], context: str = "", client: Optional[anthropic.Anthropic] = None,
            market_data: str = "") -> MTFAnalysis:
    """images: {"H1": (bytes, filename) or None, "M15": ..., "M5": ...}"""
    client = client or anthropic.Anthropic()
    if market_data:
        context = f"{context}\n\n{market_data}".strip()
    content = []
    for tf in ("H1", "M15", "M5"):
        item = images.get(tf)
        if item:
            content.append({"type": "text", "text": f"{tf} chart:"})
            content.append(_image_block(*item))
        else:
            content.append({"type": "text", "text": f"{tf} chart: NOT PROVIDED."})
    content.append({"type": "text", "text": user_prompt(context)})

    response = client.beta.messages.parse(
        model=MODEL,
        max_tokens=16000,
        system=SYSTEM_PROMPT,
        thinking={"type": "adaptive"},
        output_config={"effort": "high"},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        messages=[{"role": "user", "content": content}],
        output_format=MTFAnalysis,
    )
    if response.stop_reason == "refusal":
        raise AnalysisRefused("The model declined to analyse these images.")
    if response.stop_reason == "max_tokens" or response.parsed_output is None:
        raise RuntimeError(f"Incomplete analysis (stop_reason={response.stop_reason}).")
    return apply_guardrails(response.parsed_output)
