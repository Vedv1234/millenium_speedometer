"""Synthetic detection set for the sign detector (round 80): paste 0-3 procedural signs at
random positions/scales onto noisy backgrounds and record their ground-truth boxes. Lets
train_detect_torch.py run end-to-end offline. For a usable detector, replace with GTSDB
(full street scenes with sign bounding boxes)."""
from __future__ import annotations
import numpy as np

from bootstrap_gtsrb import _draw_sign
from config import N_CLASSES


def build_detection_set(n: int = 300, img_size: int = 320, seed: int = 0):
    """Returns (images, boxes): images is a list of HxWx3 float[0,1]; boxes[i] is a list of
    [x1,y1,x2,y2] pixel boxes for image i."""
    rng = np.random.default_rng(seed)
    images, boxes = [], []
    for _ in range(n):
        img = rng.normal(0.4, 0.15, (img_size, img_size, 3)).clip(0, 1).astype(np.float32)
        b = []
        for _ in range(rng.integers(0, 4)):
            side = int(rng.integers(img_size // 10, img_size // 4))
            x = int(rng.integers(0, img_size - side))
            y = int(rng.integers(0, img_size - side))
            sign = _draw_sign(int(rng.integers(0, N_CLASSES)), rng)  # 48x48 float[0,1]
            # nearest-resize the sign to `side` and paste it in.
            ys = (np.linspace(0, sign.shape[0] - 1, side)).round().astype(int)
            xs = (np.linspace(0, sign.shape[1] - 1, side)).round().astype(int)
            patch = sign[np.ix_(ys, xs)]
            img[y:y + side, x:x + side] = patch
            b.append([float(x), float(y), float(x + side), float(y + side)])
        images.append(img)
        boxes.append(b)
    print(f"synthetic detection set: {n} images")
    return images, boxes


if __name__ == "__main__":
    imgs, bxs = build_detection_set(5)
    print("example boxes:", bxs[0])
