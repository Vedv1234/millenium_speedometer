"""Pure scene ops — the Python mirror of app/src/vision/scene/{multiHead,calibration,
sceneMetrics}.ts. No numpy/torch/TF, so it runs under any Python and is unit-tested in
tests/test_scene.py alongside the jest round85 tests."""
from __future__ import annotations
import math
from typing import Sequence


# ---- multiHead.ts mirror ----
def softmax(logits: Sequence[float]) -> list[float]:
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
        out.append({"name": h["name"], "classIndex": best, "label": h["classes"][best], "confidence": probs[best]})
        off += k
    return out


# ---- calibration.ts mirror ----
def expected_calibration_error(confidences: Sequence[float], correct: Sequence[bool], n_bins: int = 10) -> float:
    n = min(len(confidences), len(correct))
    if n == 0:
        return float("nan")
    bins = [{"conf": 0.0, "correct": 0, "count": 0} for _ in range(n_bins)]
    for i in range(n):
        c = min(0.999999, max(0.0, confidences[i]))
        b = min(n_bins - 1, int(c * n_bins))
        bins[b]["conf"] += c
        bins[b]["count"] += 1
        if correct[i]:
            bins[b]["correct"] += 1
    ece = 0.0
    for b in bins:
        if b["count"] > 0:
            acc = b["correct"] / b["count"]
            conf = b["conf"] / b["count"]
            ece += (b["count"] / n) * abs(conf - acc)
    return ece


def brier_score(probs: Sequence[Sequence[float]], labels: Sequence[int]) -> float:
    n = min(len(probs), len(labels))
    if n == 0:
        return float("nan")
    s = 0.0
    for i in range(n):
        for k in range(len(probs[i])):
            target = 1.0 if k == labels[i] else 0.0
            s += (probs[i][k] - target) ** 2
    return s / n


# ---- sceneMetrics.ts mirror ----
def accuracy(pred: Sequence[int], gt: Sequence[int]) -> float:
    n = min(len(pred), len(gt))
    if n == 0:
        return float("nan")
    return sum(1 for i in range(n) if pred[i] == gt[i]) / n
