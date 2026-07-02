"""Pure DMS ops — the Python mirror of app/src/vision/dms/{eyeAspectRatio,yawn,dmsMetrics}.ts.
No numpy/torch/TF, so it runs under any Python and is unit-tested in tests/test_dms.py alongside
the jest round84 tests. Points are (x,y) tuples."""
from __future__ import annotations
import math
from typing import Sequence

Point = Sequence[float]


def dist(a: Point, b: Point) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


# ---- eyeAspectRatio.ts mirror ----
def eye_aspect_ratio(eye: Sequence[Point]) -> float:
    if len(eye) < 6:
        return 0.0
    p1, p2, p3, p4, p5, p6 = eye[:6]
    horiz = dist(p1, p4)
    if horiz < 1e-9:
        return 0.0
    return (dist(p2, p6) + dist(p3, p5)) / (2 * horiz)


# ---- yawn.ts mirror ----
def mouth_aspect_ratio(mouth: Sequence[Point]) -> float:
    if len(mouth) < 8:
        return 0.0
    width = dist(mouth[0], mouth[4])
    if width < 1e-9:
        return 0.0
    v = (dist(mouth[1], mouth[7]) + dist(mouth[2], mouth[6]) + dist(mouth[3], mouth[5])) / 3
    return v / width


# ---- dmsMetrics.ts mirror ----
def normalized_mean_error(pred: Sequence[Point], gt: Sequence[Point], norm_dist: float) -> float:
    n = min(len(pred), len(gt))
    if n == 0 or norm_dist <= 1e-9:
        return float("nan")
    return sum(dist(pred[i], gt[i]) for i in range(n)) / n / norm_dist


def classification_accuracy(pred: Sequence[str], gt: Sequence[str]) -> float:
    n = min(len(pred), len(gt))
    if n == 0:
        return float("nan")
    return sum(1 for i in range(n) if pred[i] == gt[i]) / n
