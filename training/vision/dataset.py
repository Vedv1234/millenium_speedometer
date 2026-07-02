"""Image dataset assembly + preprocessing for the sign classifier.

`preprocess` (resize -> float [0,1] -> ImageNet normalize) is the visual analogue of the
IMU windowing/normalization contract and is mirrored on-device in app/src/vision. The
pure helpers (label remap, normalization math) are unit-tested without TensorFlow/torch."""
from __future__ import annotations
from pathlib import Path
import numpy as np

from config import IMG_SIZE, N_CHANNELS, IMAGENET_MEAN, IMAGENET_STD, DATA_DIR, N_CLASSES
from labels import gtsrb_to_index


def normalize_image(img01: np.ndarray) -> np.ndarray:
    """img01: HxWx3 float in [0,1] -> ImageNet-normalized."""
    mean = np.asarray(IMAGENET_MEAN, dtype=np.float32)
    std = np.asarray(IMAGENET_STD, dtype=np.float32)
    return ((img01 - mean) / std).astype(np.float32)


def preprocess(img_uint8: np.ndarray) -> np.ndarray:
    """HxWx3 uint8 (any size) -> [IMG_SIZE, IMG_SIZE, 3] normalized float32.
    Uses a dependency-free bilinear-ish nearest resize so this runs without Pillow/cv2."""
    h, w = img_uint8.shape[:2]
    ys = (np.linspace(0, h - 1, IMG_SIZE)).round().astype(int)
    xs = (np.linspace(0, w - 1, IMG_SIZE)).round().astype(int)
    resized = img_uint8[np.ix_(ys, xs)][:, :, :N_CHANNELS].astype(np.float32) / 255.0
    return normalize_image(resized)


def augment(img01: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Light, label-preserving augmentation: brightness jitter + small additive noise.
    (We deliberately DON'T flip — many signs are not horizontally symmetric.)"""
    factor = 1.0 + rng.uniform(-0.2, 0.2)
    out = np.clip(img01 * factor + rng.normal(0, 0.02, img01.shape), 0, 1)
    return out.astype(np.float32)


def load_gtsrb(data_dir: Path = DATA_DIR) -> tuple[np.ndarray, np.ndarray]:
    """Load a prepared GTSRB npz (images uint8 [N,H,W,3], gtsrb ids [N]) and remap labels
    to our taxonomy. Falls back to the synthetic bootstrap if no real data is present."""
    npz = Path(data_dir) / "gtsrb_prepared.npz"
    if not npz.exists():
        from bootstrap_gtsrb import build
        return build()
    d = np.load(npz)
    imgs, gids = d["images"], d["labels"]
    X = np.stack([preprocess(im) for im in imgs])
    y = np.asarray([gtsrb_to_index(int(g)) for g in gids], dtype=np.int64)
    return X.astype(np.float32), y


def class_weights(y: np.ndarray) -> dict[int, float]:
    """Inverse-frequency weights so rare sign classes aren't ignored during training."""
    counts = np.bincount(y, minlength=N_CLASSES).astype(np.float64)
    counts[counts == 0] = 1
    inv = counts.sum() / (len(counts) * counts)
    return {i: float(inv[i]) for i in range(N_CLASSES)}
