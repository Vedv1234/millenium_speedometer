"""Pure optical-flow ops — the Python mirror of app/src/vision/flow/{gradients,corners,
lucasKanade,flowMetrics}.ts. No numpy/torch/TF, so it runs under any Python and is unit-tested in
tests/test_flow.py alongside the jest round83 tests to keep device and trainer in lockstep."""
from __future__ import annotations
import math
from typing import Sequence


# ---- corners.ts mirror ----
def harris_response(ix2: float, iy2: float, ixy: float, k: float = 0.04) -> float:
    det = ix2 * iy2 - ixy * ixy
    trace = ix2 + iy2
    return det - k * trace * trace


def shi_tomasi_response(ix2: float, iy2: float, ixy: float) -> float:
    t = ix2 + iy2
    d = ix2 * iy2 - ixy * ixy
    disc = math.sqrt(max(0.0, (t * t) / 4 - d))
    return t / 2 - disc


# ---- lucasKanade.ts mirror ----
def solve_flow(ix2: float, iy2: float, ixy: float, ixt: float, iyt: float, min_eig: float = 1e-6):
    det = ix2 * iy2 - ixy * ixy
    trace = ix2 + iy2
    eig_min = trace / 2 - math.sqrt(max(0.0, (trace * trace) / 4 - det))
    if det <= 1e-12 or eig_min < min_eig:
        return None
    u = (-iy2 * ixt + ixy * iyt) / det
    v = (ixy * ixt - ix2 * iyt) / det
    return (u, v)


# ---- flowMetrics.ts mirror ----
def endpoint_error(pred: Sequence[float], gt: Sequence[float]) -> float:
    return math.hypot(pred[0] - gt[0], pred[1] - gt[1])


def mean_epe(preds, gts) -> float:
    n = min(len(preds), len(gts))
    if n == 0:
        return float("nan")
    return sum(endpoint_error(preds[i], gts[i]) for i in range(n)) / n


def fl_all(preds, gts, px_thresh: float = 3.0, rel_thresh: float = 0.05) -> float:
    n = min(len(preds), len(gts))
    if n == 0:
        return float("nan")
    bad = 0
    for i in range(n):
        epe = endpoint_error(preds[i], gts[i])
        mag = math.hypot(gts[i][0], gts[i][1])
        if epe > px_thresh and epe > rel_thresh * mag:
            bad += 1
    return bad / n
