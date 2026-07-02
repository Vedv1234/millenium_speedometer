"""Writes app/assets/models/flow_model_meta.json — the shared contract for the optical-flow /
visual-odometry model (input size, frame-pair layout, [-1,1] normalization, output kind).
app/src/vision/flow/flowConfig.ts reads it so on-device preprocessing matches training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from flow_config import (
    FLOW_META_PATH, INPUT_SIZE, N_CHANNELS, N_FRAMES, NORM_MEAN, NORM_STD,
    OUTPUT_KIND, MAX_FEATURES, BACKBONE_TF, BACKBONE_TORCH,
)


def write_flow_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "flow.tflite",
        "task": "optical_flow",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "frames": N_FRAMES,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": NORM_MEAN, "std": NORM_STD,
                              "comment": "[-1,1] scaling (RAFT convention); shared with app/src/vision/flow/flowModel.ts"},
        },
        "output": {"size": INPUT_SIZE, "layout": "HWC", "channels": 2, "kind": OUTPUT_KIND,
                   "comment": "dense per-pixel (u,v) displacement in pixels at input resolution"},
        "max_features": MAX_FEATURES,
        "backbone_torch": BACKBONE_TORCH,
        "backbone_tf": BACKBONE_TF,
    }
    FLOW_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    FLOW_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {FLOW_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_flow_meta("0.0.1-bootstrap")
