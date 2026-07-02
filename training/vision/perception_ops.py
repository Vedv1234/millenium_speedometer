"""Pure perception-fusion ops — the Python mirror of app/src/perception/{fusion,uncertainty,risk,
drift}.ts. No numpy/torch/TF, so it runs under any Python and is unit-tested in
tests/test_perception.py alongside the jest round87 tests. Keeps the on-device fusion math and any
offline analysis (e.g. replaying logged sessions) in lockstep."""
from __future__ import annotations
import math
from typing import Sequence


# ---- fusion.ts mirror ----
def fuse_numeric(estimates: Sequence[tuple[float, float]]):
    """estimates = [(value, confidence), ...] -> confidence-weighted mean or None."""
    w_sum = 0.0
    acc = 0.0
    for value, conf in estimates:
        w = min(1.0, max(0.0, conf))
        if w <= 0 or not math.isfinite(value):
            continue
        acc += w * value
        w_sum += w
    return acc / w_sum if w_sum > 0 else None


def fuse_inverse_variance(values: Sequence[float], variances: Sequence[float]):
    w_sum = 0.0
    acc = 0.0
    for v, var in zip(values, variances):
        if not math.isfinite(v) or var <= 0:
            continue
        w = 1.0 / var
        acc += w * v
        w_sum += w
    return (acc / w_sum, 1.0 / w_sum) if w_sum > 0 else None


# ---- uncertainty.ts mirror ----
def entropy(probs: Sequence[float]) -> float:
    return -sum(p * math.log2(p) for p in probs if p > 0)


def noisy_or(probs: Sequence[float]) -> float:
    prod = 1.0
    for p in probs:
        prod *= 1 - min(1.0, max(0.0, p))
    return 1 - prod


# ---- drift.ts mirror ----
def population_stability_index(baseline: Sequence[float], current: Sequence[float]) -> float:
    n = min(len(baseline), len(current))
    b_sum = sum(baseline) or 1
    c_sum = sum(current) or 1
    psi = 0.0
    for i in range(n):
        b = max(1e-6, baseline[i] / b_sum)
        c = max(1e-6, current[i] / c_sum)
        psi += (c - b) * math.log(c / b)
    return psi


# ---- risk.ts mirror (tier thresholds) ----
def tier_for(score: float) -> str:
    if score >= 0.8:
        return "critical"
    if score >= 0.55:
        return "warning"
    if score >= 0.3:
        return "caution"
    if score >= 0.1:
        return "info"
    return "none"
