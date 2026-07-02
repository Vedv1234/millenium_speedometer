"""Windowing + dataset assembly. `resample_window` is the Python mirror of
app/src/ml/windowing.ts::buildWindow — the shared fixture test enforces parity."""
from __future__ import annotations
import json
from pathlib import Path
from typing import Optional
import numpy as np

from config import WINDOW_SIZE, N_CHANNELS, DT_MS, GOOD_GPS_ACCURACY_M, DATA_DIR


def resample_window(samples: list[dict], end_time: Optional[float] = None) -> Optional[np.ndarray]:
    """Resample irregular IMU samples onto a fixed 50Hz grid -> [WINDOW_SIZE, 6].
    Mirrors the TypeScript implementation exactly (linear interpolation, same indexing)."""
    if len(samples) < 2:
        return None
    s = samples
    t_end = end_time if end_time is not None else s[-1]["t"]
    t_start = t_end - (WINDOW_SIZE - 1) * DT_MS
    if t_start < s[0]["t"]:
        return None

    out = np.zeros((WINDOW_SIZE, N_CHANNELS), dtype=np.float32)
    keys = ("ax", "ay", "az", "gx", "gy", "gz")
    lo = 0
    for i in range(WINDOW_SIZE):
        t = t_start + i * DT_MS
        while lo < len(s) - 2 and s[lo + 1]["t"] < t:
            lo += 1
        a = s[lo]
        b = s[min(lo + 1, len(s) - 1)]
        span = b["t"] - a["t"]
        f = min(1.0, max(0.0, (t - a["t"]) / span)) if span > 0 else 0.0
        for c, k in enumerate(keys):
            out[i, c] = a[k] + (b[k] - a[k]) * f
    return out


def windows_from_session(session: dict) -> tuple[np.ndarray, list[Optional[float]], Optional[str]]:
    """Turn one uploaded SessionRecord into stacked windows + speed labels + mode tag.
    The app already pre-windows data (RecordedWindow.imu is flattened [128*6])."""
    xs, speeds = [], []
    for w in session.get("windows", []):
        arr = np.asarray(w["imu"], dtype=np.float32).reshape(WINDOW_SIZE, N_CHANNELS)
        xs.append(arr)
        good = bool(w.get("gpsIsGood")) and w.get("gpsSpeedMps") is not None
        speeds.append(float(w["gpsSpeedMps"]) if good else None)
    X = np.stack(xs) if xs else np.empty((0, WINDOW_SIZE, N_CHANNELS), dtype=np.float32)
    return X, speeds, session.get("modeLabel")


def load_recordings(data_dir: Path = DATA_DIR) -> list[dict]:
    """Load every downloaded *.json SessionRecord."""
    out = []
    for p in sorted(Path(data_dir).glob("**/*.json")):
        try:
            out.append(json.loads(p.read_text()))
        except Exception as e:  # noqa: BLE001
            print(f"  skip {p.name}: {e}")
    return out


def compute_norm_stats(X: np.ndarray) -> tuple[list[float], list[float]]:
    """Per-channel mean/std over all windows -> written into model_meta.json."""
    if X.shape[0] == 0:
        return [0, 0, 9.81, 0, 0, 0], [3, 3, 3, 1.5, 1.5, 1.5]
    flat = X.reshape(-1, N_CHANNELS)
    mean = flat.mean(axis=0).tolist()
    std = np.clip(flat.std(axis=0), 1e-3, None).tolist()
    return mean, std


def normalize(X: np.ndarray, mean: list[float], std: list[float]) -> np.ndarray:
    return (X - np.asarray(mean)) / np.asarray(std)
