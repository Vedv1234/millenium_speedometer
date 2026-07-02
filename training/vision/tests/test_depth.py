"""Pure depth-op tests (no torch/TF/numpy). Mirror of app/__tests__/round82.test.ts so the
device and trainer agree on disparity→depth conversion, percentiles, and depth-eval metrics.

    cd training/vision && python tests/test_depth.py
"""
from __future__ import annotations
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from depth_ops import (  # noqa: E402
    disparity_to_depth, normalize_min_max, percentile,
    abs_rel, rmse, threshold_accuracy,
)


def test_disparity_to_depth():
    d = disparity_to_depth([1.0, 4.0])  # depth = 1/(disp+eps); larger disparity = nearer = smaller depth
    assert abs(d[0] - 1.0) < 1e-2
    assert d[1] < d[0]


def test_normalize():
    n = normalize_min_max([0.0, 5.0, 10.0])
    assert n == [0.0, 0.5, 1.0]
    assert normalize_min_max([3.0, 3.0]) == [0.0, 0.0]


def test_percentile():
    vals = [1, 2, 3, 4, 5]
    assert percentile(vals, 0.5) == 3
    assert percentile(vals, 0.0) == 1
    assert percentile(vals, 1.0) == 5
    assert math.isnan(percentile([], 0.5))


def test_metrics_perfect():
    gt = [10.0, 20.0, 30.0]
    assert abs(abs_rel(gt, gt)) < 1e-9
    assert abs(rmse(gt, gt)) < 1e-9
    assert threshold_accuracy(gt, gt) == 1.0


def test_metrics_error():
    gt = [10.0, 20.0]
    pred = [12.0, 18.0]
    assert abs_rel(pred, gt) > 0
    assert rmse(pred, gt) > 0
    assert 0 <= threshold_accuracy(pred, gt) <= 1


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("depth pure-op tests passed")
