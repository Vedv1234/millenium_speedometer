"""Pure perception-fusion op tests (no torch/TF/numpy). Mirror of app/__tests__/round87.test.ts so
the device and any offline replay agree on fusion, entropy/noisy-OR, PSI drift, and risk tiers.

    cd training/vision && python tests/test_perception.py
"""
from __future__ import annotations
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from perception_ops import (  # noqa: E402
    fuse_numeric, fuse_inverse_variance, entropy, noisy_or,
    population_stability_index, tier_for,
)


def test_fuse_numeric():
    assert abs(fuse_numeric([(10, 1), (20, 1)]) - 15) < 1e-9
    assert abs(fuse_numeric([(10, 0.9), (20, 0.1)]) - 11) < 1e-9
    assert fuse_numeric([(10, 0)]) is None


def test_inverse_variance():
    out = fuse_inverse_variance([10, 20], [1, 1])
    assert out is not None and abs(out[0] - 15) < 1e-9
    # a low-variance source dominates.
    out2 = fuse_inverse_variance([10, 20], [0.01, 10])
    assert out2[0] < 11


def test_entropy_noisy_or():
    assert abs(entropy([0.5, 0.5]) - 1.0) < 1e-9
    assert abs(entropy([1.0, 0.0])) < 1e-9
    assert abs(noisy_or([0.5, 0.5]) - 0.75) < 1e-9


def test_psi():
    base = [50, 50]
    assert population_stability_index(base, base) < 1e-9
    shifted = population_stability_index([90, 10], [10, 90])
    assert shifted > 0.25  # significant drift


def test_tier():
    assert tier_for(0.05) == "none"
    assert tier_for(0.4) == "caution"
    assert tier_for(0.9) == "critical"


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("perception-fusion pure-op tests passed")
