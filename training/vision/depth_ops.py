"""Pure depth ops — the Python mirror of app/src/vision/depth/{depthMap,depthStats,
depthMetrics}.ts. No numpy/torch/TF, so it runs under any Python and is unit-tested in
tests/test_depth.py alongside the jest round82 tests to keep device and trainer in lockstep."""
from __future__ import annotations
import math
from typing import Sequence


# ---- depthMap.ts mirror ----
def disparity_to_depth(disp: Sequence[float], eps: float = 1e-3) -> list[float]:
    return [1.0 / max(eps, d + eps) for d in disp]


def normalize_min_max(vals: Sequence[float]) -> list[float]:
    finite = [v for v in vals if math.isfinite(v)]
    if not finite:
        return [0.0] * len(vals)
    lo, hi = min(finite), max(finite)
    rng = hi - lo
    return [((v - lo) / rng if rng > 1e-12 else 0.0) for v in vals]


# ---- depthStats.ts mirror ----
def percentile(values: Sequence[float], p: float) -> float:
    if not values:
        return float("nan")
    s = sorted(values)
    idx = min(len(s) - 1, max(0.0, p * (len(s) - 1)))
    lo, hi = math.floor(idx), math.ceil(idx)
    if lo == hi:
        return s[lo]
    return s[lo] + (s[hi] - s[lo]) * (idx - lo)


# ---- depthMetrics.ts mirror ----
def _pairs(pred, gt):
    out = []
    for p, g in zip(pred, gt):
        if g > 0 and p > 0 and math.isfinite(g) and math.isfinite(p):
            out.append((p, g))
    return out


def abs_rel(pred, gt) -> float:
    pr = _pairs(pred, gt)
    if not pr:
        return float("nan")
    return sum(abs(p - g) / g for p, g in pr) / len(pr)


def rmse(pred, gt) -> float:
    pr = _pairs(pred, gt)
    if not pr:
        return float("nan")
    return math.sqrt(sum((p - g) ** 2 for p, g in pr) / len(pr))


def threshold_accuracy(pred, gt, thresh: float = 1.25) -> float:
    pr = _pairs(pred, gt)
    if not pr:
        return float("nan")
    n = sum(1 for p, g in pr if max(p / g, g / p) < thresh)
    return n / len(pr)
