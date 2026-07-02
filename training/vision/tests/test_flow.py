"""Pure optical-flow op tests (no torch/TF/numpy). Mirror of app/__tests__/round83.test.ts so the
device and trainer agree on corner response, the Lucas–Kanade solve, and flow-eval metrics.

    cd training/vision && python tests/test_flow.py
"""
from __future__ import annotations
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from flow_ops import (  # noqa: E402
    harris_response, shi_tomasi_response, solve_flow,
    endpoint_error, mean_epe, fl_all,
)


def test_corner_responses():
    # isotropic structure tensor [[2,0],[0,2]] -> both eigenvalues 2.
    assert abs(shi_tomasi_response(2, 2, 0) - 2.0) < 1e-9
    assert abs(harris_response(2, 2, 0) - (4 - 0.04 * 16)) < 1e-9
    # an edge (rank-1) has min eigenvalue 0.
    assert abs(shi_tomasi_response(5, 0, 0)) < 1e-9


def test_solve_flow():
    # well-conditioned: M = I, b -> -[ixt,iyt]; choose ixt=-1,iyt=-2 -> u=1,v=2.
    uv = solve_flow(1, 1, 0, -1, -2)
    assert uv is not None
    assert abs(uv[0] - 1.0) < 1e-9 and abs(uv[1] - 2.0) < 1e-9
    # degenerate (flat) -> None.
    assert solve_flow(0, 0, 0, 1, 1) is None


def test_flow_metrics():
    assert abs(endpoint_error((1, 1), (1, 1))) < 1e-9
    assert abs(endpoint_error((4, 0), (1, 0)) - 3.0) < 1e-9
    gt = [(3, 0), (0, 5)]
    assert mean_epe(gt, gt) == 0.0
    # a 4px error on a 3px-thresh, small-magnitude gt counts as an Fl-all outlier.
    assert fl_all([(5, 0)], [(0, 0)]) == 1.0
    assert fl_all(gt, gt) == 0.0


if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"ok {name}")
    print("optical-flow pure-op tests passed")
