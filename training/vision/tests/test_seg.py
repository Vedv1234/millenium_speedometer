"""Pure segmentation-op tests (no torch/TF/numpy). Mirror of app/__tests__/round81.test.ts so
the device and trainer agree on softmax/argmax, polynomial lane fit, and IoU/accuracy metrics.

    cd training/vision && python tests/test_seg.py
"""
from __future__ import annotations
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from seg_ops import (  # noqa: E402
    softmax_channels, argmax_mask, fit_poly, eval_poly,
    per_class_iou, mean_iou, pixel_accuracy, drivable_ratio,
)


def test_softmax_argmax():
    # 2 pixels, 3 channels.
    logits = [1.0, 2.0, 0.0, 0.0, 0.0, 5.0]
    prob = softmax_channels(logits, 2, 3)
    assert abs(sum(prob[0:3]) - 1.0) < 1e-9
    assert argmax_mask(prob, 2, 3) == [1, 2]


def test_poly_fit_straight_line():
    ys = [0.0, 0.25, 0.5, 0.75, 1.0]
    xs = [0.2 + 0.4 * y for y in ys]  # x = 0.2 + 0.4 y
    c = fit_poly(ys, xs, 1)
    assert c is not None
    assert abs(c[0] - 0.2) < 1e-6 and abs(c[1] - 0.4) < 1e-6
    assert abs(eval_poly(c, 0.5) - 0.4) < 1e-6


def test_metrics_from_confusion():
    # 2 classes, perfect prediction on the diagonal.
    conf = [[10.0, 0.0], [0.0, 5.0]]
    assert pixel_accuracy(conf) == 1.0
    assert mean_iou(conf) == 1.0
    # One off-diagonal error drops IoU below 1.
    conf2 = [[8.0, 2.0], [1.0, 4.0]]
    ious = per_class_iou(conf2)
    assert all(0 < v < 1 for v in ious)
    assert 0 < mean_iou(conf2) < 1


def test_drivable_ratio():
    mask = [0, 1, 1, 1, 0, 0]
    assert abs(drivable_ratio(mask, 1) - 0.5) < 1e-9
    assert drivable_ratio([], 1) == 0.0


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("segmentation pure-op tests passed")
