"""Offline synthetic face-landmark set (round 84). Procedurally draws a simple face (two eyes as
ellipses with variable openness, a mouth with variable openness, a nose) at random scale/offset/
roll, with the matching 21 ground-truth landmarks. Lets the landmark regressor train end-to-end
offline; swap in 300W / WFLW / a MediaPipe-labeled set for a usable model.

Returns (images NHWC float[0,1], landmarks N×21×2 normalized [0,1])."""
from __future__ import annotations
import numpy as np


def _ellipse_pts(cx, cy, rx, ry):
    # EAR-order 6 points: outer, top-outer, top-inner, inner, bottom-inner, bottom-outer.
    return [
        (cx - rx, cy),
        (cx - rx * 0.5, cy - ry),
        (cx + rx * 0.5, cy - ry),
        (cx + rx, cy),
        (cx + rx * 0.5, cy + ry),
        (cx - rx * 0.5, cy + ry),
    ]


def _mouth_pts(cx, cy, rx, ry):
    return [
        (cx - rx, cy),
        (cx - rx * 0.5, cy - ry), (cx, cy - ry), (cx + rx * 0.5, cy - ry),
        (cx + rx, cy),
        (cx + rx * 0.5, cy + ry), (cx, cy + ry), (cx - rx * 0.5, cy + ry),
    ]


def _one(size: int, rng: np.random.Generator):
    img = np.full((size, size, 3), rng.uniform(0.2, 0.4), dtype=np.float32)
    s = size
    eye_y = 0.4 * s
    eye_dx = 0.18 * s
    cx = 0.5 * s + rng.uniform(-0.05, 0.05) * s
    open_frac = float(rng.uniform(0.15, 1.0))  # 1 = wide open, ~0.15 = closed
    mouth_open = float(rng.uniform(0.05, 0.9))
    le = _ellipse_pts(cx - eye_dx, eye_y, 0.09 * s, 0.05 * s * open_frac)
    re = _ellipse_pts(cx + eye_dx, eye_y, 0.09 * s, 0.05 * s * open_frac)
    mo = _mouth_pts(cx, 0.72 * s, 0.13 * s, 0.10 * s * mouth_open)
    nose = (cx, 0.56 * s)
    pts = le + re + mo + [nose]

    # Faint marks so the regressor has signal (draw small bright dots at each landmark).
    for (px, py) in pts:
        xi, yi = int(round(px)), int(round(py))
        if 0 <= xi < s and 0 <= yi < s:
            img[max(0, yi - 1):yi + 2, max(0, xi - 1):xi + 2] = 0.9
    img = np.clip(img + rng.normal(0, 0.02, img.shape).astype(np.float32), 0, 1)
    lm = np.array([[px / s, py / s] for (px, py) in pts], dtype=np.float32)
    return img, lm


def build_dms_set(n: int = 300, img_size: int = 128, seed: int = 0):
    rng = np.random.default_rng(seed)
    images = np.zeros((n, img_size, img_size, 3), dtype=np.float32)
    lms = np.zeros((n, 21, 2), dtype=np.float32)
    for i in range(n):
        images[i], lms[i] = _one(img_size, rng)
    return images, lms


if __name__ == "__main__":
    xs, ys = build_dms_set(4, 64)
    print("images", xs.shape, "landmarks", ys.shape)
