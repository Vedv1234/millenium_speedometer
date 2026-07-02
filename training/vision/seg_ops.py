"""Pure segmentation ops — the Python mirror of app/src/vision/seg/{mask,laneFit,segMetrics,
drivable}.ts. No numpy/torch/TF needed, so it runs under any Python and is unit-tested in
tests/test_seg.py alongside the jest round81 tests to keep the device and trainer in lockstep.

Masks are flat lists of class indices, row-major; prob maps are flat lists in HWC layout."""
from __future__ import annotations
import math
from typing import Sequence


# ---- mask.ts mirror ----
def softmax_channels(logits: Sequence[float], n: int, channels: int) -> list[float]:
    out = [0.0] * (n * channels)
    for p in range(n):
        base = p * channels
        m = max(logits[base:base + channels])
        s = 0.0
        for c in range(channels):
            e = math.exp(logits[base + c] - m)
            out[base + c] = e
            s += e
        if s > 0:
            for c in range(channels):
                out[base + c] /= s
    return out


def argmax_mask(prob: Sequence[float], n: int, channels: int) -> list[int]:
    out = [0] * n
    for i in range(n):
        base = i * channels
        best, bestv = 0, prob[base]
        for c in range(1, channels):
            if prob[base + c] > bestv:
                bestv, best = prob[base + c], c
        out[i] = best
    return out


# ---- laneFit.ts mirror ----
def solve_linear(A: list[list[float]], b: list[float]):
    n = len(b)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for col in range(n):
        piv = max(range(col, n), key=lambda r: abs(M[r][col]))
        if abs(M[piv][col]) < 1e-12:
            return None
        M[col], M[piv] = M[piv], M[col]
        for r in range(n):
            if r == col:
                continue
            f = M[r][col] / M[col][col]
            for c in range(col, n + 1):
                M[r][c] -= f * M[col][c]
    return [M[i][n] / M[i][i] for i in range(n)]


def fit_poly(ys: Sequence[float], xs: Sequence[float], degree: int):
    n = len(ys)
    if n <= degree:
        return None
    m = degree + 1
    pow_sums = [0.0] * (2 * degree + 1)
    rhs = [0.0] * m
    for i in range(n):
        yp = 1.0
        for p in range(2 * degree + 1):
            pow_sums[p] += yp
            if p <= degree:
                rhs[p] += xs[i] * yp
            yp *= ys[i]
    A = [[pow_sums[r + c] for c in range(m)] for r in range(m)]
    return solve_linear(A, rhs)


def eval_poly(coeffs: Sequence[float], y: float) -> float:
    v, yp = 0.0, 1.0
    for c in coeffs:
        v += c * yp
        yp *= y
    return v


# ---- segMetrics.ts mirror ----
def per_class_iou(conf: list[list[float]]) -> list[float]:
    k = len(conf)
    out = []
    for c in range(k):
        tp = conf[c][c]
        fp = sum(conf[i][c] for i in range(k) if i != c)
        fn = sum(conf[c][i] for i in range(k) if i != c)
        denom = tp + fp + fn
        out.append(float("nan") if denom == 0 else tp / denom)
    return out


def mean_iou(conf: list[list[float]]) -> float:
    ious = [v for v in per_class_iou(conf) if not math.isnan(v)]
    return sum(ious) / len(ious) if ious else 0.0


def pixel_accuracy(conf: list[list[float]]) -> float:
    tp = sum(conf[i][i] for i in range(len(conf)))
    total = sum(sum(row) for row in conf)
    return tp / total if total else 0.0


# ---- drivable.ts mirror ----
def drivable_ratio(mask: Sequence[int], road_class: int) -> float:
    if not mask:
        return 0.0
    return sum(1 for v in mask if v == road_class) / len(mask)
