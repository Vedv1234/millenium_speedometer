"""Pure traffic-light op tests (no torch/TF/numpy). Mirror of app/__tests__/round86.test.ts so the
device and trainer agree on HSV colour classification, head decode, and transition validity.

    cd training/vision && python tests/test_tl.py
"""
from __future__ import annotations
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from tl_ops import rgb_to_hsv, classify_hsv, decode_heads, transition_validity  # noqa: E402
from tl_config import HEADS  # noqa: E402


def test_hsv_classify():
    hr, sr, vr = rgb_to_hsv(255, 0, 0)
    assert classify_hsv(hr, sr, vr) == "red"
    hg, sg, vg = rgb_to_hsv(0, 255, 0)
    assert classify_hsv(hg, sg, vg) == "green"
    ha, sa, va = rgb_to_hsv(255, 200, 0)
    assert classify_hsv(ha, sa, va) == "amber"
    # dim grey -> none
    assert classify_hsv(0, 0.0, 0.1) == "none"


def test_decode_heads():
    # state(4) + shape(4): state=green(2), shape=left(1)
    logits = [0, 0, 5, 0,  0, 5, 0, 0]
    heads = decode_heads(logits, HEADS)
    assert heads[0]["label"] == "green"
    assert heads[1]["label"] == "left"


def test_transition_validity():
    assert transition_validity(["green", "amber", "red", "green"]) == 1.0
    # green -> red is illegal
    assert transition_validity(["green", "red"]) == 0.0


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("traffic-light pure-op tests passed")
