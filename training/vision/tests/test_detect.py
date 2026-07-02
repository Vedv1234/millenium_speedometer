"""Pure detection-op tests (no torch/TF). Mirror of app/__tests__/round80.test.ts so the
device and trainer agree on IoU / NMS / anchors / SSD decode.

    cd training/vision && python tests/test_detect.py
"""
from __future__ import annotations
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from detect_ops import iou, nms, generate_anchors, grid_anchors, decode_box  # noqa: E402
from detect_config import ANCHOR_LAYERS  # noqa: E402


def test_iou():
    a = [0.0, 0.0, 1.0, 1.0]
    b = [0.0, 0.0, 0.5, 1.0]
    assert abs(iou(a, b) - 0.5) < 1e-6
    assert iou([0, 0, 1, 1], [2, 2, 3, 3]) == 0.0
    assert abs(iou(a, a) - 1.0) < 1e-9


def test_nms():
    boxes = [[0, 0, 1, 1], [0.05, 0.05, 1.0, 1.0], [0.6, 0.6, 1.6, 1.6]]
    scores = [0.9, 0.8, 0.7]
    kept = nms(boxes, scores, 0.5)
    assert 0 in kept           # top box kept
    assert 1 not in kept       # heavy overlap with 0 -> suppressed
    assert 2 in kept           # disjoint -> kept


def test_anchor_counts():
    a = grid_anchors(5, 0.2, [1.0, 2.0])
    assert len(a) == 5 * 5 * 2
    total = sum(L["gridSize"] ** 2 * len(L["aspectRatios"]) for L in ANCHOR_LAYERS)
    assert len(generate_anchors(ANCHOR_LAYERS)) == total


def test_decode_identity():
    # zero deltas -> box equals the anchor's corner form.
    anchor = (0.5, 0.5, 0.2, 0.4)
    box = decode_box(anchor, (0, 0, 0, 0))
    assert abs(box[0] - 0.4) < 1e-6 and abs(box[2] - 0.6) < 1e-6
    assert abs(box[1] - 0.3) < 1e-6 and abs(box[3] - 0.7) < 1e-6


def test_decode_shift():
    anchor = (0.5, 0.5, 0.2, 0.2)
    box = decode_box(anchor, (1.0, 0.0, 0.0, 0.0))  # +tx shifts center right
    cx = (box[0] + box[2]) / 2
    assert cx > 0.5


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("detection pure-op tests passed")
