"""Pure-logic tests for the vision pipeline (no TensorFlow/torch needed). These mirror the
jest tests in app/__tests__/round79.test.ts so the device and trainer agree.

    cd training/vision && python -m pytest tests/   (or: python tests/test_vision.py)
"""
from __future__ import annotations
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402
from config import CLASS_NAMES, IMG_SIZE  # noqa: E402
from labels import limit_for_index, class_index, gtsrb_to_index, is_speed_limit  # noqa: E402
from postprocess import softmax, top_k, confident_class, TemporalVoter, detected_limit  # noqa: E402
from dataset import normalize_image, preprocess  # noqa: E402


def test_label_maps():
    assert limit_for_index(class_index("speed_50")) == 50
    assert limit_for_index(class_index("end_of_limit")) == 0
    assert limit_for_index(class_index("stop")) is None
    assert is_speed_limit(class_index("speed_30"))
    assert not is_speed_limit(class_index("stop"))


def test_gtsrb_remap():
    assert CLASS_NAMES[gtsrb_to_index(2)] == "speed_50"
    assert CLASS_NAMES[gtsrb_to_index(14)] == "stop"
    assert CLASS_NAMES[gtsrb_to_index(999)] == "other"  # unknown id


def test_softmax_and_topk():
    p = softmax([2.0, 1.0, 0.0])
    assert abs(sum(p) - 1.0) < 1e-6
    assert top_k(p, 1)[0][0] == 0


def test_confidence_gate():
    n = len(CLASS_NAMES)
    sharp = [0.0] * n
    sharp[class_index("speed_50")] = 0.9
    assert confident_class(sharp, 0.6) == class_index("speed_50")
    flat = [1.0 / n] * n
    assert confident_class(flat, 0.6) is None


def test_temporal_voter():
    v = TemporalVoter(window=5, min_votes=3, min_conf=0.6)
    n = len(CLASS_NAMES)
    probs = [0.0] * n
    probs[class_index("speed_30")] = 0.9
    assert v.push(probs) is None  # 1 vote
    assert v.push(probs) is None  # 2 votes
    assert v.push(probs) == class_index("speed_30")  # 3rd vote wins


def test_detected_limit():
    n = len(CLASS_NAMES)
    probs = [0.0] * n
    probs[class_index("speed_80")] = 0.95
    assert detected_limit(probs) == 80


def test_preprocess_shape_and_norm():
    img = (np.random.default_rng(0).random((30, 60, 3)) * 255).astype(np.uint8)
    out = preprocess(img)
    assert out.shape == (IMG_SIZE, IMG_SIZE, 3)
    # ImageNet-normalized values are roughly zero-centred, not in [0,1].
    assert out.min() < 0


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("vision pure-logic tests passed")
