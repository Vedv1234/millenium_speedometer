"""Offline synthetic multi-head SCENE set (round 85). Procedurally tints a road-ish frame to
encode weather (clear/rain/fog/snow), time-of-day (day/dusk/night via brightness), and road
surface (dry/wet/snow_ice via lower-frame appearance), with the matching per-head labels. Lets the
classifier train offline; swap in BDD100K attributes / a labeled dashcam set for a usable model.

Returns (images NHWC float[0,1], labels N×3 int [weather, tod, surface])."""
from __future__ import annotations
import numpy as np


def _one(size: int, rng: np.random.Generator):
    weather = int(rng.integers(0, 4))   # clear, rain, fog, snow
    tod = int(rng.integers(0, 3))       # day, dusk, night
    surface = int(rng.integers(0, 3))   # dry, wet, snow_ice

    base_bright = {0: 0.7, 1: 0.4, 2: 0.18}[tod]
    img = np.full((size, size, 3), base_bright, dtype=np.float32)
    # Sky tint by weather.
    sky_h = size // 2
    if weather == 2:   # fog: low-contrast grey wash
        img[:] = base_bright * 0.6 + 0.35
    elif weather == 3:  # snow: bright, bluish
        img[:sky_h] += 0.15
        img[sky_h:, 2] += 0.1
    elif weather == 1:  # rain: darker, desaturated
        img *= 0.8
    # Road surface in the lower frame.
    if surface == 1:   # wet: darker, slight specular streaks
        img[sky_h:] *= 0.7
        img[sky_h:, ::7] += 0.2
    elif surface == 2:  # snow/ice: bright lower frame
        img[sky_h:] = 0.85
    img = np.clip(img + rng.normal(0, 0.03, img.shape).astype(np.float32), 0, 1)
    return img, np.array([weather, tod, surface], dtype=np.int64)


def build_scene_set(n: int = 400, img_size: int = 160, seed: int = 0):
    rng = np.random.default_rng(seed)
    images = np.zeros((n, img_size, img_size, 3), dtype=np.float32)
    labels = np.zeros((n, 3), dtype=np.int64)
    for i in range(n):
        images[i], labels[i] = _one(img_size, rng)
    return images, labels


if __name__ == "__main__":
    xs, ys = build_scene_set(4, 64)
    print("images", xs.shape, "labels", ys.shape, ys.tolist())
