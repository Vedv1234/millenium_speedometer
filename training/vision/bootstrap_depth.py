"""Offline synthetic monocular-depth set (round 82). Reuses the round-81 road-scene geometry to
paint an RGB frame plus its *inverse-depth* target: far at the horizon (small disparity), near at
the bottom (large disparity), with a closer disparity blob where a lead vehicle sits. Lets the
depth trainer run with zero downloads; swap in KITTI / DIODE / NYU for a usable model.

Returns (images NHWC float[0,1], inv_depth H×W float[0,1])."""
from __future__ import annotations
import numpy as np


def _one(size: int, rng: np.random.Generator):
    img = np.zeros((size, size, 3), dtype=np.float32)
    inv = np.zeros((size, size), dtype=np.float32)  # inverse depth: 1=near, 0=far
    horizon = int(size * rng.uniform(0.35, 0.5))
    img[:horizon] = rng.uniform(0.5, 0.8, size=3)
    # Disparity ramps linearly from ~0 at the horizon to 1 at the bottom of the frame.
    for y in range(size):
        d = 0.0 if y < horizon else (y - horizon) / max(1, size - horizon)
        inv[y, :] = d
        shade = 0.5 - 0.25 * d if y >= horizon else img[y, 0]
        if y >= horizon:
            img[y, :] = shade
    # Lead vehicle: a nearer (higher-disparity) box on the road.
    if rng.random() < 0.7:
        vy = int(size * rng.uniform(0.55, 0.8))
        vx = int(size * rng.uniform(0.4, 0.6))
        bw, bh = int(size * 0.12), int(size * 0.09)
        y0, y1 = max(0, vy - bh), min(size, vy + bh)
        x0, x1 = max(0, vx - bw), min(size, vx + bw)
        near = float(np.clip(inv[y1 - 1, vx] + 0.2, 0, 1))
        inv[y0:y1, x0:x1] = near
        img[y0:y1, x0:x1] = rng.uniform(0.1, 0.25)
    img = np.clip(img + rng.normal(0, 0.02, img.shape).astype(np.float32), 0, 1)
    return img, inv


def build_depth_set(n: int = 200, img_size: int = 256, seed: int = 0):
    rng = np.random.default_rng(seed)
    images = np.zeros((n, img_size, img_size, 3), dtype=np.float32)
    invd = np.zeros((n, img_size, img_size), dtype=np.float32)
    for i in range(n):
        images[i], invd[i] = _one(img_size, rng)
    return images, invd


if __name__ == "__main__":
    xs, ys = build_depth_set(4, 64)
    print("images", xs.shape, "inv_depth", ys.shape, "range", float(ys.min()), float(ys.max()))
