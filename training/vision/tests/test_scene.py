"""Pure scene-op tests (no torch/TF/numpy). Mirror of app/__tests__/round85.test.ts so the device
and trainer agree on multi-head decoding and the calibration metrics (ECE / Brier).

    cd training/vision && python tests/test_scene.py
"""
from __future__ import annotations
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scene_ops import softmax, decode_heads, expected_calibration_error, brier_score, accuracy  # noqa: E402
from scene_config import HEADS  # noqa: E402


def test_softmax_decode():
    assert abs(sum(softmax([1, 2, 3])) - 1.0) < 1e-9
    # weather(4) + tod(3) + surface(3): make weather=rain(1), tod=night(2), surface=wet(1).
    logits = [0, 5, 0, 0,  0, 0, 5,  0, 5, 0]
    heads = decode_heads(logits, HEADS)
    assert heads[0]["label"] == "rain"
    assert heads[1]["label"] == "night"
    assert heads[2]["label"] == "wet"


def test_ece():
    # perfectly calibrated: conf 1.0 and all correct -> ECE ~0 (modulo the conf clamp).
    assert abs(expected_calibration_error([1.0, 1.0], [True, True])) < 1e-3
    # overconfident: conf 1.0 but half wrong -> ECE ~0.5.
    assert expected_calibration_error([1.0, 1.0], [True, False]) > 0.4


def test_brier():
    # confident & correct -> ~0.
    assert brier_score([[1.0, 0.0]], [0]) == 0.0
    # confident & wrong -> 2.0 (both terms 1).
    assert abs(brier_score([[1.0, 0.0]], [1]) - 2.0) < 1e-9


def test_accuracy():
    assert accuracy([0, 1, 2], [0, 1, 1]) == 2 / 3
    assert math.isnan(accuracy([], []))


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("scene pure-op tests passed")
