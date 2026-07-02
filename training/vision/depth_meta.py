"""Writes app/assets/models/depth_model_meta.json — the shared contract for the monocular depth
model (input size, ImageNet normalization, output kind, metric-scale reference, range).
app/src/vision/depth/depthConfig.ts reads it so on-device preprocessing/scaling match training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from depth_config import (
    DEPTH_META_PATH, INPUT_SIZE, N_CHANNELS, NORM_MEAN, NORM_STD,
    OUTPUT_KIND, MAX_RANGE_M, LANE_WIDTH_M, BACKBONE_TF, BACKBONE_TORCH,
)


def write_depth_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "depth.tflite",
        "task": "monocular_depth",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": NORM_MEAN, "std": NORM_STD,
                              "comment": "ImageNet on 0..1; shared with app/src/vision/depth/depthModel.ts"},
        },
        "output": {"size": INPUT_SIZE, "layout": "HW", "kind": OUTPUT_KIND,
                   "comment": "relative inverse-depth (disparity-like); device converts + scales to metres"},
        "scale": {"reference": "lane_width", "lane_width_m": LANE_WIDTH_M,
                  "comment": "monocular depth is scale-ambiguous; recover metric scale from a known reference"},
        "max_range_m": MAX_RANGE_M,
        "backbone_tf": BACKBONE_TF,
        "backbone_torch": BACKBONE_TORCH,
    }
    DEPTH_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    DEPTH_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {DEPTH_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_depth_meta("0.0.1-bootstrap")
