"""Train/serve parity guard: resample_window (Python) must match buildWindow (TS) on the
shared fixture. The TS side asserts the same fixture in app/__tests__/windowing.test.ts.

    cd training && python -m pytest tests/   (or: python tests/test_parity.py)
"""
from __future__ import annotations
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np  # noqa: E402
from config import WINDOW_SIZE, N_CHANNELS  # noqa: E402
from dataset import resample_window  # noqa: E402

FIXTURE = Path(__file__).resolve().parents[2] / "shared" / "fixtures" / "window_fixture.json"


def load_fixture() -> dict:
    return json.loads(FIXTURE.read_text())


def test_shape():
    fx = load_fixture()
    w = resample_window(fx["samples"], fx["endTime"])
    assert w is not None
    assert w.shape == (WINDOW_SIZE, N_CHANNELS)


def test_gravity_at_rest_endpoints():
    fx = load_fixture()
    w = resample_window(fx["samples"], fx["endTime"])
    # last sample is at rest (az ~ 9.81); the final resampled row should reflect that.
    assert abs(float(w[-1, 2]) - 9.81) < 0.2


def test_interpolation_linear_ramp():
    # ax = 0.001*t over [0,4000]; linear interp of a linear signal is exact.
    samples = [
        {"t": t, "ax": 0.001 * t, "ay": 0, "az": 0, "gx": 0, "gy": 0, "gz": 0}
        for t in range(0, 4001, 100)
    ]
    w = resample_window(samples, 4000)
    assert w is not None
    dt = 1000.0 / 50
    t_start = 4000 - (WINDOW_SIZE - 1) * dt
    assert abs(float(w[0, 0]) - 0.001 * t_start) < 1e-4  # first row
    assert abs(float(w[-1, 0]) - 4.0) < 1e-4  # last row at t=4000


if __name__ == "__main__":
    test_shape()
    test_gravity_at_rest_endpoints()
    test_interpolation_linear_ramp()
    print("parity tests passed")
