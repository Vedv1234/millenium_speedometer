"""Writes app/assets/models/det_model_meta.json — the shared contract for the sign
detector (input size, normalization, anchor layers, decode variances, thresholds, output
mode). app/src/vision/detectModel.ts reads it so on-device anchors/decoding match training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from detect_config import (
    DET_META_PATH, INPUT_SIZE, N_CHANNELS, DET_CLASSES, ANCHOR_LAYERS,
    BOX_VARIANCES, SCORE_THRESH, IOU_THRESH, OUTPUT_MODE,
)


def write_det_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "signs_det.tflite",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": [0.0, 0.0, 0.0], "std": [255.0, 255.0, 255.0],
                              "comment": "0..1 scaling; shared with detectModel.ts"},
            "letterbox": True,
        },
        "classes": DET_CLASSES,
        "anchors": ANCHOR_LAYERS,
        "variances": BOX_VARIANCES,
        "score_thresh": SCORE_THRESH,
        "iou_thresh": IOU_THRESH,
        "output_mode": OUTPUT_MODE,
    }
    DET_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    DET_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {DET_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_det_meta("0.0.1-bootstrap")
