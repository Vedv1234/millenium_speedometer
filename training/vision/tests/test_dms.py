"""Pure DMS op tests (no torch/TF/numpy). Mirror of app/__tests__/round84.test.ts so the device
and trainer agree on EAR, MAR, and the NME landmark metric.

    cd training/vision && python tests/test_dms.py
"""
from __future__ import annotations
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from dms_ops import eye_aspect_ratio, mouth_aspect_ratio, normalized_mean_error, classification_accuracy  # noqa: E402


def open_eye():
    # width 4 (x 0..4), vertical openings 2 -> EAR = (2+2)/(2*4) = 0.5
    return [(0, 0), (1, -1), (3, -1), (4, 0), (3, 1), (1, 1)]


def closed_eye():
    return [(0, 0), (1, -0.05), (3, -0.05), (4, 0), (3, 0.05), (1, 0.05)]


def test_ear():
    assert abs(eye_aspect_ratio(open_eye()) - 0.5) < 1e-9
    assert eye_aspect_ratio(closed_eye()) < 0.1


def test_mar():
    # width 4, vertical 2 -> MAR 0.5
    mouth = [(0, 0), (1, -1), (2, -1), (3, -1), (4, 0), (3, 1), (2, 1), (1, 1)]
    assert abs(mouth_aspect_ratio(mouth) - 0.5) < 1e-9


def test_nme():
    gt = [(0, 0), (1, 0), (2, 0)]
    assert normalized_mean_error(gt, gt, 1.0) == 0.0
    pred = [(0, 1), (1, 1), (2, 1)]  # each off by 1
    assert abs(normalized_mean_error(pred, gt, 2.0) - 0.5) < 1e-9  # mean err 1 / norm 2


def test_accuracy():
    assert classification_accuracy(["a", "b", "c"], ["a", "x", "c"]) == 2 / 3
    assert math.isnan(classification_accuracy([], []))


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("DMS pure-op tests passed")
