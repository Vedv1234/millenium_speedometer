"""Writes app/assets/models/scene_model_meta.json — the shared contract for the multi-head scene
classifier (input size, ImageNet normalization, head/class layout). app/src/vision/scene/
sceneLabels.ts reads it so on-device head offsets + class order match training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from scene_config import (
    SCENE_META_PATH, INPUT_SIZE, N_CHANNELS, HEADS, NORM_MEAN, NORM_STD,
    BACKBONE_TF, BACKBONE_TORCH,
)


def write_scene_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "scene.tflite",
        "task": "scene_multihead_classification",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": NORM_MEAN, "std": NORM_STD,
                              "comment": "ImageNet on 0..1; shared with app/src/vision/scene/sceneModel.ts"},
        },
        "heads": HEADS,
        "output_layout": "concat_logits",
        "backbone_tf": BACKBONE_TF,
        "backbone_torch": BACKBONE_TORCH,
    }
    SCENE_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    SCENE_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {SCENE_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_scene_meta("0.0.1-bootstrap")
