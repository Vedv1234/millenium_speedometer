"""Writes app/assets/models/sign_model_meta.json — the shared contract for the sign model,
analogous to model_meta.json for the IMU models. The app reads this to know the input
size, normalization, class order, and the class->speed-limit map."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from config import (
    SIGN_META_PATH, IMG_SIZE, N_CHANNELS, IMAGENET_MEAN, IMAGENET_STD,
    SIGN_CLASSES, CLASS_NAMES, N_CLASSES,
)


def write_sign_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "signs.tflite",
        "input": {
            "size": IMG_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": IMAGENET_MEAN, "std": IMAGENET_STD, "comment": "ImageNet; shared with app/src/vision/signModel.ts"},
        },
        "classes": CLASS_NAMES,
        "limits": {c["name"]: c["limit"] for c in SIGN_CLASSES},
        "output_shape": [1, N_CLASSES],
        "min_confidence": 0.6,
    }
    SIGN_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    SIGN_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {SIGN_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_sign_meta("0.0.1-bootstrap")
