"""Bootstrap a synthetic sign dataset so the vision pipeline trains end-to-end offline
(no GTSRB download required to verify the wiring). Each class gets procedurally drawn
discs/plates with its number/glyph so a CNN has a genuine, learnable signal — this is a
smoke-test stand-in, NOT a substitute for real GTSRB data, which produces a usable model.

To use the real dataset: download GTSRB, save images uint8 [N,H,W,3] + GTSRB ids [N] to
training/data/gtsrb/gtsrb_prepared.npz, then run train_tf.py / train_torch.py."""
from __future__ import annotations
import numpy as np

from config import IMG_SIZE, N_CLASSES, SIGN_CLASSES
from dataset import normalize_image


def _draw_sign(class_idx: int, rng: np.random.Generator) -> np.ndarray:
    """Procedurally render a low-fidelity sign for `class_idx` as HxWx3 float [0,1]."""
    img = np.ones((IMG_SIZE, IMG_SIZE, 3), dtype=np.float32) * rng.uniform(0.15, 0.35)
    yy, xx = np.mgrid[0:IMG_SIZE, 0:IMG_SIZE]
    cx = cy = IMG_SIZE / 2
    r = IMG_SIZE * 0.42
    disc = (xx - cx) ** 2 + (yy - cy) ** 2 <= r ** 2
    spec = SIGN_CLASSES[class_idx]
    if spec["limit"] is not None and spec["limit"] > 0:
        # Speed-limit: white disc, red ring, a number-dependent dark bar pattern.
        img[disc] = [0.95, 0.95, 0.95]
        ring = ((xx - cx) ** 2 + (yy - cy) ** 2 <= r ** 2) & ((xx - cx) ** 2 + (yy - cy) ** 2 >= (r * 0.8) ** 2)
        img[ring] = [0.8, 0.1, 0.1]
        bars = (spec["limit"] // 10) % 7
        for b in range(bars):
            col = int(cx - r * 0.4 + b * (r * 0.8 / max(1, bars)))
            img[int(cy - r * 0.4):int(cy + r * 0.4), col:col + 2] = [0.05, 0.05, 0.05]
    elif spec["name"] == "stop":
        img[disc] = [0.8, 0.05, 0.05]
    elif spec["name"] == "no_entry":
        img[disc] = [0.8, 0.05, 0.05]
        img[int(cy - 2):int(cy + 2), int(cx - r * 0.6):int(cx + r * 0.6)] = [0.95, 0.95, 0.95]
    elif spec["name"] == "end_of_limit":
        img[disc] = [0.9, 0.9, 0.9]
        for d in range(-IMG_SIZE, IMG_SIZE, 4):
            diag = np.abs((xx - cx) - (yy - cy) - d) < 1
            img[diag & disc] = [0.1, 0.1, 0.1]
    # 'other' stays as background noise.
    return np.clip(img + rng.normal(0, 0.03, img.shape), 0, 1).astype(np.float32)


def build(per_class: int = 200, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    X, y = [], []
    for c in range(N_CLASSES):
        for _ in range(per_class):
            X.append(normalize_image(_draw_sign(c, rng)))
            y.append(c)
    idx = rng.permutation(len(X))
    X = np.asarray(X, np.float32)[idx]
    y = np.asarray(y, np.int64)[idx]
    print(f"bootstrap sign set: {X.shape[0]} images, {N_CLASSES} classes")
    return X, y


if __name__ == "__main__":
    build()
