"""Offline synthetic optical-flow set (round 83). Generates frame pairs by taking a random
textured image and warping it by a known global (u,v) translation (the dominant ego-flow of a
forward camera), plus the ground-truth flow field. Lets the flow trainer / evaluator run with no
downloads; swap in FlyingChairs / KITTI-flow / Sintel for a usable model.

Returns (frame1 NHWC float[-1,1]-ready [0,1], frame2, flow H×W×2)."""
from __future__ import annotations
import numpy as np


def _one(size: int, rng: np.random.Generator):
    img = rng.uniform(0, 1, size=(size, size, 3)).astype(np.float32)
    # Smooth it a touch so gradients are trackable (cheap 2x box blur).
    k = img.copy()
    k[1:] += img[:-1]
    k[:, 1:] += img[:, :-1]
    img = (k / 3.0).astype(np.float32)
    du = float(rng.uniform(-4, 4))
    dv = float(rng.uniform(-4, 4))
    # Shift via integer roll (keeps it dependency-light); flow is the constant (du,dv).
    img2 = np.roll(np.roll(img, int(round(dv)), axis=0), int(round(du)), axis=1)
    flow = np.zeros((size, size, 2), dtype=np.float32)
    flow[..., 0] = round(du)
    flow[..., 1] = round(dv)
    return img, img2, flow


def build_flow_set(n: int = 200, img_size: int = 256, seed: int = 0):
    rng = np.random.default_rng(seed)
    f1 = np.zeros((n, img_size, img_size, 3), dtype=np.float32)
    f2 = np.zeros_like(f1)
    flow = np.zeros((n, img_size, img_size, 2), dtype=np.float32)
    for i in range(n):
        f1[i], f2[i], flow[i] = _one(img_size, rng)
    return f1, f2, flow


if __name__ == "__main__":
    a, b, fl = build_flow_set(4, 64)
    print("frame1", a.shape, "frame2", b.shape, "flow", fl.shape)
