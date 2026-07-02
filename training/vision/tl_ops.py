"""Pure traffic-light ops — the Python mirror of app/src/vision/trafficlight/{hsvColor,tlDecode,
tlMetrics}.ts. No numpy/torch/TF; unit-tested in tests/test_tl.py alongside the jest round86 tests."""
from __future__ import annotations
import math
from typing import Sequence


# ---- hsvColor.ts mirror ----
def rgb_to_hsv(r: float, g: float, b: float):
    rn, gn, bn = r / 255, g / 255, b / 255
    mx, mn = max(rn, gn, bn), min(rn, gn, bn)
    d = mx - mn
    h = 0.0
    if d > 0:
        if mx == rn:
            h = ((gn - bn) / d) % 6
        elif mx == gn:
            h = (bn - rn) / d + 2
        else:
            h = (rn - gn) / d + 4
        h *= 60
        if h < 0:
            h += 360
    s = 0.0 if mx == 0 else d / mx
    return h, s, mx


def classify_hsv(h: float, s: float, v: float, min_s: float = 0.4, min_v: float = 0.4) -> str:
    if s < min_s or v < min_v:
        return "none"
    if h < 20 or h >= 335:
        return "red"
    if 20 <= h < 70:
        return "amber"
    if 70 <= h < 175:
        return "green"
    return "none"


# ---- tlDecode.ts mirror ----
def softmax(logits: Sequence[float]):
    m = max(logits)
    exps = [math.exp(l - m) for l in logits]
    s = sum(exps)
    return [e / s for e in exps] if s > 0 else [1 / len(logits)] * len(logits)


def decode_heads(logits: Sequence[float], heads: list[dict]) -> list[dict]:
    out = []
    off = 0
    for h in heads:
        k = len(h["classes"])
        probs = softmax(list(logits[off:off + k]))
        best = max(range(k), key=lambda i: probs[i])
        out.append({"name": h["name"], "label": h["classes"][best], "confidence": probs[best]})
        off += k
    return out


# ---- tlMetrics.ts mirror ----
_LEGAL = {
    "green": ["green", "amber", "off"],
    "amber": ["amber", "red", "off"],
    "red": ["red", "green", "amber", "off"],
    "off": ["off", "red", "amber", "green"],
}


def transition_validity(seq: Sequence[str]) -> float:
    if len(seq) < 2:
        return 1.0
    legal = sum(1 for i in range(1, len(seq)) if seq[i] in _LEGAL[seq[i - 1]])
    return legal / (len(seq) - 1)
