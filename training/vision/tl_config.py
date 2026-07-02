"""Constants for the TRAFFIC-LIGHT state classifier (round 86). Two heads — signal state and
arrow shape — on a cropped light region (from the round-80 detector). Mirror of the TS side;
written into app/assets/models/tl_model_meta.json by tl_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
TL_META_PATH = APP_MODELS_DIR / "tl_model_meta.json"
ARTIFACTS = ROOT.parent / "artifacts"

INPUT_SIZE = 64
N_CHANNELS = 3

# Head/class order MUST match app/src/vision/trafficlight/tlConfig.ts (read from the meta).
HEADS = [
    {"name": "state", "classes": ["red", "amber", "green", "off"]},
    {"name": "shape", "classes": ["circle", "left", "forward", "right"]},
]
TOTAL_CLASSES = sum(len(h["classes"]) for h in HEADS)

NORM_MEAN = [0.485, 0.456, 0.406]
NORM_STD = [0.229, 0.224, 0.225]

BACKBONE_TORCH = "mobilenet_v3_small"
BACKBONE_TF = "MobileNetV2"
