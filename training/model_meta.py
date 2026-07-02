"""Writes app/assets/models/model_meta.json — the single source of truth shared by the
app (inference) and this trainer. Call write_meta() after training so normalization
stats and version travel with the .tflite files."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from config import (
    META_PATH, WINDOW_SIZE, SAMPLE_RATE_HZ, HOP_SIZE, CHANNELS, N_CHANNELS,
    HAR_CLASSES, SPEED_CONTEXT_FEATURES, GOOD_GPS_ACCURACY_M,
)


def write_meta(version: str, mean: list[float], std: list[float]) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "sampling": {
            "window_size": WINDOW_SIZE,
            "sample_rate_hz": SAMPLE_RATE_HZ,
            "window_seconds": WINDOW_SIZE / SAMPLE_RATE_HZ,
            "hop_size": HOP_SIZE,
            "channels": CHANNELS,
        },
        "normalization": {
            "comment": "Per-channel mean/std from the training set. Shared with app/ml/normalize.ts.",
            "mean": [round(float(m), 6) for m in mean],
            "std": [round(float(s), 6) for s in std],
        },
        "har": {
            "model_file": "har.tflite",
            "classes": HAR_CLASSES,
            "input_shape": [1, WINDOW_SIZE, N_CHANNELS],
            "output_shape": [1, len(HAR_CLASSES)],
        },
        "speed": {
            "model_file": "speed.tflite",
            "comment": "Inputs: window [1,128,6] and context [1,7]. Output: speed m/s.",
            "window_input_shape": [1, WINDOW_SIZE, N_CHANNELS],
            "context_input_shape": [1, len(SPEED_CONTEXT_FEATURES)],
            "context_features": SPEED_CONTEXT_FEATURES,
            "output_shape": [1, 1],
            "good_gps_accuracy_m": GOOD_GPS_ACCURACY_M,
        },
    }
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {META_PATH} (version={version})")
    return meta
