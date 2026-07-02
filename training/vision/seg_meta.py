"""Writes app/assets/models/seg_model_meta.json — the shared contract for the lane/road
segmentation model (input size, ImageNet normalization, class taxonomy + road/lane/vehicle
indices). app/src/vision/seg/segLabels.ts reads it so on-device classes match training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from seg_config import (
    SEG_META_PATH, INPUT_SIZE, N_CHANNELS, SEG_CLASSES, NORM_MEAN, NORM_STD,
    ROAD_CLASS, LANE_CLASS, VEHICLE_CLASS, BACKBONE_TF, BACKBONE_TORCH,
)


def write_seg_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "lanes_seg.tflite",
        "task": "semantic_segmentation",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": NORM_MEAN, "std": NORM_STD,
                              "comment": "ImageNet on 0..1; shared with app/src/vision/seg/segModel.ts"},
        },
        "output": {"size": INPUT_SIZE, "layout": "HWC", "logits": True,
                   "comment": "per-pixel class logits; device applies softmax+argmax"},
        "classes": SEG_CLASSES,
        "road_class": ROAD_CLASS,
        "lane_class": LANE_CLASS,
        "vehicle_class": VEHICLE_CLASS,
        "backbone_tf": BACKBONE_TF,
        "backbone_torch": BACKBONE_TORCH,
    }
    SEG_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    SEG_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {SEG_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_seg_meta("0.0.1-bootstrap")
