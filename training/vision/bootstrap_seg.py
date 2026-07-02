"""Offline synthetic lane/road segmentation set (round 81). Procedurally paints a forward-road
scene — sky, drivable road trapezoid, two converging lane markings, and the occasional vehicle
box — with the matching per-pixel class mask, so the trainer runs with zero external downloads.
Swap in a real driving dataset (BDD100K / Cityscapes / KITTI-Road) for a usable model.

Returns (images NHWC float[0,1], masks H×W int class ids)."""
from __future__ import annotations
import numpy as np

from seg_config import SEG_CLASSES, ROAD_CLASS, LANE_CLASS, VEHICLE_CLASS  # noqa: F401

BACKGROUND = 0


def _one(size: int, rng: np.random.Generator):
    img = np.zeros((size, size, 3), dtype=np.float32)
    mask = np.zeros((size, size), dtype=np.int64)
    horizon = int(size * rng.uniform(0.35, 0.5))
    # Sky / background above the horizon.
    img[:horizon] = rng.uniform(0.5, 0.8, size=3)
    # Road as a trapezoid widening toward the bottom; vanishing point jittered around center.
    vp = size * rng.uniform(0.4, 0.6)
    half_bottom = size * rng.uniform(0.38, 0.48)
    for y in range(horizon, size):
        t = (y - horizon) / max(1, size - horizon)
        cx = vp + (size / 2 - vp) * t
        half = half_bottom * t
        x0, x1 = int(cx - half), int(cx + half)
        img[y, x0:x1] = rng.uniform(0.25, 0.4)
        mask[y, x0:x1] = ROAD_CLASS
        # Lane markings near the trapezoid edges + a dashed centerline.
        for lx in (x0 + int(half * 0.1), x1 - int(half * 0.1)):
            mask[y, max(0, lx - 1):lx + 2] = LANE_CLASS
            img[y, max(0, lx - 1):lx + 2] = 0.95
        if (y // 8) % 2 == 0:
            mid = int(cx)
            mask[y, mid - 1:mid + 2] = LANE_CLASS
            img[y, mid - 1:mid + 2] = 0.9
    # Optional lead vehicle box on the road.
    if rng.random() < 0.5:
        vy = int(size * rng.uniform(0.55, 0.8))
        vx = int(vp + (size / 2 - vp))
        bw, bh = int(size * 0.12), int(size * 0.08)
        y0, y1 = max(0, vy - bh), min(size, vy + bh)
        x0, x1 = max(0, vx - bw), min(size, vx + bw)
        img[y0:y1, x0:x1] = rng.uniform(0.1, 0.2)
        mask[y0:y1, x0:x1] = VEHICLE_CLASS
    img += rng.normal(0, 0.02, img.shape).astype(np.float32)
    return np.clip(img, 0, 1), mask


def build_segmentation_set(n: int = 200, img_size: int = 256, seed: int = 0):
    rng = np.random.default_rng(seed)
    images = np.zeros((n, img_size, img_size, 3), dtype=np.float32)
    masks = np.zeros((n, img_size, img_size), dtype=np.int64)
    for i in range(n):
        images[i], masks[i] = _one(img_size, rng)
    return images, masks


if __name__ == "__main__":
    xs, ys = build_segmentation_set(4, 64)
    print("images", xs.shape, "masks", ys.shape, "classes", SEG_CLASSES)
