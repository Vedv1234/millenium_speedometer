"""Constants for the sign DETECTOR (round 80) — localizes signs in the full frame; the
round-79 classifier then reads the cropped sign. Mirror of the on-device anchor/decoder
config; written into app/assets/models/det_model_meta.json by detect_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
DET_META_PATH = APP_MODELS_DIR / "det_model_meta.json"

INPUT_SIZE = 320
N_CHANNELS = 3
# Single foreground class: "sign". The classifier handles fine-grained type/limit.
DET_CLASSES = ["sign"]

# SSD anchor layers (gridSize, base scale as image fraction, aspect ratios). The on-device
# anchors.ts::generateAnchors MUST reproduce these exactly (read from the meta json).
ANCHOR_LAYERS = [
    {"gridSize": 20, "scale": 0.10, "aspectRatios": [1.0, 0.75, 1.33]},
    {"gridSize": 10, "scale": 0.25, "aspectRatios": [1.0, 0.75, 1.33]},
    {"gridSize": 5, "scale": 0.45, "aspectRatios": [1.0, 0.75, 1.33]},
]
BOX_VARIANCES = {"center": 0.1, "size": 0.2}
SCORE_THRESH = 0.4
IOU_THRESH = 0.45
# "raw" = model emits box deltas + class scores (decode + NMS on device);
# "postprocessed" = TFLite SSD with built-in NMS (boxes/classes/scores/count).
OUTPUT_MODE = "raw"
