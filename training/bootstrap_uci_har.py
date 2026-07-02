"""Cold-start HAR data from the UCI 'Human Activity Recognition Using Smartphones'
dataset. It's conveniently pre-windowed to 128 readings @ 50Hz (== our contract) with
6-axis inertial signals, so it maps directly onto our window shape.

It covers 'still' (sitting/standing/laying) and 'walk' (walking/up/down) with REAL data.
run / bike / vehicle are NOT in UCI HAR — those classes start from a small physically
grounded synthetic prior and improve as users collect real data through the app's loop.

Usage:
    python bootstrap_uci_har.py        # downloads (cached) + builds data/bootstrap_har.npz
"""
from __future__ import annotations
import io
import zipfile
import urllib.request
from pathlib import Path
import numpy as np

from config import WINDOW_SIZE, N_CHANNELS, DATA_DIR, HAR_CLASSES

UCI_URL = "https://archive.ics.uci.edu/static/public/240/human+activity+recognition+using+smartphones.zip"
G = 9.80665
CACHE = DATA_DIR / "uci_har.zip"

# UCI labels 1..6 -> our classes (None = drop)
UCI_MAP = {1: "walk", 2: "walk", 3: "walk", 4: "still", 5: "still", 6: "still"}


def _read_signal(zf: zipfile.ZipFile, inner: str, name: str) -> np.ndarray:
    with zf.open(f"UCI HAR Dataset/{inner}") as f:
        rows = [list(map(float, line.split())) for line in io.TextIOWrapper(f, "utf-8")]
    return np.asarray(rows, dtype=np.float32)  # [N, 128]


def load_uci(split: str, zf: zipfile.ZipFile) -> tuple[np.ndarray, np.ndarray]:
    sig = f"{split}/Inertial Signals"
    acc = [_read_signal(zf, f"{sig}/total_acc_{a}_{split}.txt", a) for a in "xyz"]
    gyr = [_read_signal(zf, f"{sig}/body_gyro_{a}_{split}.txt", a) for a in "xyz"]
    # acc is in units of g -> m/s^2 ; gyro already rad/s
    chans = [acc[0] * G, acc[1] * G, acc[2] * G, gyr[0], gyr[1], gyr[2]]
    X = np.stack(chans, axis=-1).astype(np.float32)  # [N, 128, 6]
    with zf.open(f"UCI HAR Dataset/{split}/y_{split}.txt") as f:
        y_raw = np.array([int(l) for l in io.TextIOWrapper(f, "utf-8")])
    return X, y_raw


def _synthetic(mode: str, n: int) -> np.ndarray:
    """Physically grounded prior for classes UCI lacks (run/bike/vehicle).
    NOT a substitute for real data — just a cold-start so all 5 classes exist."""
    rng = np.random.default_rng(abs(hash(mode)) % (2**32))
    t = np.arange(WINDOW_SIZE) / 50.0
    cadence = {"run": 2.8, "bike": 1.6, "vehicle": 0.0}[mode]
    amp = {"run": 6.0, "bike": 2.0, "vehicle": 0.8}[mode]
    out = np.zeros((n, WINDOW_SIZE, N_CHANNELS), dtype=np.float32)
    for i in range(n):
        phase = rng.uniform(0, 2 * np.pi)
        base = amp * np.sin(2 * np.pi * cadence * t + phase) if cadence else np.zeros_like(t)
        out[i, :, 0] = base + rng.normal(0, 0.5, WINDOW_SIZE)
        out[i, :, 1] = 0.5 * base + rng.normal(0, 0.5, WINDOW_SIZE)
        out[i, :, 2] = G + rng.normal(0, amp * 0.3 + 0.2, WINDOW_SIZE)
        out[i, :, 3:] = rng.normal(0, 0.2 + cadence * 0.1, (WINDOW_SIZE, 3))
    return out


def build() -> Path:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    Xs, ys = [], []
    try:
        if not CACHE.exists():
            print(f"downloading UCI HAR -> {CACHE}")
            urllib.request.urlretrieve(UCI_URL, CACHE)
        with zipfile.ZipFile(CACHE) as zf:
            for split in ("train", "test"):
                X, y_raw = load_uci(split, zf)
                for cls in set(UCI_MAP.values()):
                    idx = [i for i, v in enumerate(y_raw) if UCI_MAP.get(v) == cls]
                    Xs.append(X[idx])
                    ys += [HAR_CLASSES.index(cls)] * len(idx)
        print(f"  loaded {sum(len(x) for x in Xs)} real UCI windows (still/walk)")
    except Exception as e:  # noqa: BLE001
        print(f"!! UCI download failed ({e}); using synthetic still/walk too")
        for cls in ("still", "walk"):
            Xs.append(_synthetic_walklike(cls))
            ys += [HAR_CLASSES.index(cls)] * len(Xs[-1])

    # Add synthetic prior for classes UCI doesn't cover.
    for cls in ("run", "bike", "vehicle"):
        syn = _synthetic(cls, 600)
        Xs.append(syn)
        ys += [HAR_CLASSES.index(cls)] * len(syn)

    X = np.concatenate(Xs).astype(np.float32)
    y = np.asarray(ys, dtype=np.int64)
    out = DATA_DIR / "bootstrap_har.npz"
    np.savez_compressed(out, X=X, y=y)
    print(f"wrote {out}: X={X.shape}, classes={np.bincount(y)}")
    return out


def _synthetic_walklike(cls: str) -> np.ndarray:
    return _synthetic("vehicle" if cls == "still" else "bike", 600)


if __name__ == "__main__":
    build()
