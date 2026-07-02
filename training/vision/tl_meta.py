"""Writes app/assets/models/tl_model_meta.json — the shared contract for the traffic-light state
classifier (input size, ImageNet normalization, state/shape head layout). app/src/vision/
trafficlight/tlConfig.ts reads it so on-device head offsets + class order match training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from tl_config import (
    TL_META_PATH, INPUT_SIZE, N_CHANNELS, HEADS, NORM_MEAN, NORM_STD,
    BACKBONE_TF, BACKBONE_TORCH,
)


def write_tl_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "traffic_light.tflite",
        "task": "traffic_light_state",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": NORM_MEAN, "std": NORM_STD,
                              "comment": "ImageNet on 0..1; shared with app/src/vision/trafficlight/tlModel.ts"},
        },
        "heads": HEADS,
        "output_layout": "concat_logits",
        "backbone_tf": BACKBONE_TF,
        "backbone_torch": BACKBONE_TORCH,
    }
    TL_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    TL_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {TL_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_tl_meta("0.0.1-bootstrap")
