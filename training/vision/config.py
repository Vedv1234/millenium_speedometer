"""Shared constants for the traffic-sign / speed-limit vision model.

This is the Python-side mirror of app/assets/models/sign_model_meta.json (written by
sign_meta.py). Both the trainer and the on-device inference code (app/src/vision/*) MUST
agree on input size, normalization, and the class taxonomy — that contract is what keeps
train/serve skew out of the visual pipeline, exactly like model_meta.json does for the IMU
models."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TRAINING_ROOT = ROOT.parent
REPO = TRAINING_ROOT.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
SIGN_META_PATH = APP_MODELS_DIR / "sign_model_meta.json"
DATA_DIR = TRAINING_ROOT / "data" / "gtsrb"
ARTIFACTS_DIR = TRAINING_ROOT / "artifacts"

# Square RGB input expected by the MobileNet backbone.
IMG_SIZE = 48
N_CHANNELS = 3

# ImageNet normalization (used by both the torchvision and tf.keras pretrained backbones).
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

# Class taxonomy. Order is the model's output order and is FROZEN — appending only.
# `limit` is the speed-limit value the sign implies (None = not a numeric limit). For
# end-of-limit signs the limit is 0, a sentinel meaning "clear the active limit".
SIGN_CLASSES = [
    {"name": "speed_20", "limit": 20},
    {"name": "speed_30", "limit": 30},
    {"name": "speed_50", "limit": 50},
    {"name": "speed_60", "limit": 60},
    {"name": "speed_70", "limit": 70},
    {"name": "speed_80", "limit": 80},
    {"name": "speed_100", "limit": 100},
    {"name": "speed_120", "limit": 120},
    {"name": "end_of_limit", "limit": 0},
    {"name": "stop", "limit": None},
    {"name": "no_entry", "limit": None},
    {"name": "other", "limit": None},
]
CLASS_NAMES = [c["name"] for c in SIGN_CLASSES]
N_CLASSES = len(SIGN_CLASSES)

# GTSRB ClassId -> our taxonomy index. GTSRB ids 0-7 are the speed limits in the same
# order; 6 is end-of-limit(80), 32 is end-of-all-limits, 14 stop, 17 no-entry.
GTSRB_TO_TAXON = {
    0: "speed_20", 1: "speed_30", 2: "speed_50", 3: "speed_60", 4: "speed_70",
    5: "speed_80", 7: "speed_100", 8: "speed_120",
    6: "end_of_limit", 32: "end_of_limit", 14: "stop", 17: "no_entry",
}
