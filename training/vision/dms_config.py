"""Constants for the driver-monitoring face-LANDMARK model (round 84). Regresses 21 normalized
(x,y) landmarks from a front-camera face crop; the on-device pipeline derives EAR / PERCLOS /
yawn / head-pose / gaze → drowsiness & distraction. Mirror of the TS side; written into
app/assets/models/dms_model_meta.json by dms_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
DMS_META_PATH = APP_MODELS_DIR / "dms_model_meta.json"
ARTIFACTS = ROOT.parent / "artifacts"

INPUT_SIZE = 128
N_CHANNELS = 3
NUM_LANDMARKS = 21

# Index layout MUST match app/src/vision/dms/dmsConfig.ts (read from the meta json).
INDICES = {
    "leftEye": [0, 1, 2, 3, 4, 5],
    "rightEye": [6, 7, 8, 9, 10, 11],
    "mouth": [12, 13, 14, 15, 16, 17, 18, 19],
    "noseTip": 20,
}

# [-1, 1] scaling.
NORM_MEAN = [0.5, 0.5, 0.5]
NORM_STD = [0.5, 0.5, 0.5]

BACKBONE_TORCH = "mobilenet_v3_small"
BACKBONE_TF = "MobileNetV2"
