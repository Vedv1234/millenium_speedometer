"""Offline synthetic traffic-light set (round 86). Draws a dark housing with three bulb positions;
one bulb is lit in the colour matching the state (red top / amber mid / green bottom), or all dim
for 'off'. An optional arrow tints the lit bulb's shape label. Lets the classifier train offline;
swap in the Bosch Small Traffic Lights / LISA-TL dataset for a usable model.

Returns (images NHWC float[0,1], labels N×2 int [state, shape])."""
from __future__ import annotations
import numpy as np

BULB_RGB = {0: (1.0, 0.1, 0.1), 1: (1.0, 0.75, 0.1), 2: (0.1, 1.0, 0.3)}  # red/amber/green


def _one(size: int, rng: np.random.Generator):
    state = int(rng.integers(0, 4))   # red, amber, green, off
    shape = int(rng.integers(0, 4))   # circle, left, forward, right
    img = np.full((size, size, 3), 0.08, dtype=np.float32)  # dark housing
    band = size // 3
    if state < 3:  # a bulb is lit
        cy = band * state + band // 2
        cx = size // 2
        rad = band // 2 - 1
        col = np.array(BULB_RGB[state], dtype=np.float32)
        yy, xx = np.ogrid[:size, :size]
        mask = (yy - cy) ** 2 + (xx - cx) ** 2 <= rad * rad
        img[mask] = col
    img = np.clip(img + rng.normal(0, 0.02, img.shape).astype(np.float32), 0, 1)
    return img, np.array([state, shape], dtype=np.int64)


def build_tl_set(n: int = 400, img_size: int = 64, seed: int = 0):
    rng = np.random.default_rng(seed)
    images = np.zeros((n, img_size, img_size, 3), dtype=np.float32)
    labels = np.zeros((n, 2), dtype=np.int64)
    for i in range(n):
        images[i], labels[i] = _one(img_size, rng)
    return images, labels


if __name__ == "__main__":
    xs, ys = build_tl_set(4, 48)
    print("images", xs.shape, "labels", ys.shape, ys.tolist())
