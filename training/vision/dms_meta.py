"""Writes app/assets/models/dms_model_meta.json — the shared contract for the driver-monitoring
face-landmark model (input size, [-1,1] normalization, landmark count + index layout).
app/src/vision/dms/dmsConfig.ts reads it so on-device landmark indexing matches training."""
from __future__ import annotations
import json
from datetime import datetime, timezone

from dms_config import (
    DMS_META_PATH, INPUT_SIZE, N_CHANNELS, NUM_LANDMARKS, INDICES,
    NORM_MEAN, NORM_STD, BACKBONE_TF, BACKBONE_TORCH,
)


def write_dms_meta(version: str) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "model_file": "face_landmarks.tflite",
        "task": "face_landmarks",
        "input": {
            "size": INPUT_SIZE,
            "channels": N_CHANNELS,
            "layout": "NHWC",
            "dtype": "float32",
            "normalization": {"mean": NORM_MEAN, "std": NORM_STD,
                              "comment": "[-1,1] scaling; shared with app/src/vision/dms/faceModel.ts"},
        },
        "output": {"num_landmarks": NUM_LANDMARKS, "layout": "xy_normalized",
                   "comment": "21 (x,y) points in [0,1]: leftEye[0..5], rightEye[6..11], mouth[12..19], noseTip[20]"},
        "indices": INDICES,
        "backbone_tf": BACKBONE_TF,
        "backbone_torch": BACKBONE_TORCH,
    }
    DMS_META_PATH.parent.mkdir(parents=True, exist_ok=True)
    DMS_META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {DMS_META_PATH} (version={version})")
    return meta


if __name__ == "__main__":
    write_dms_meta("0.0.1-bootstrap")
