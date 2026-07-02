"""Constants for the lane / road SEGMENTATION model (round 81). Per-pixel class labels feed the
on-device lane-assist pipeline (departure warning, drivable-area, clear-ahead). Mirror of the TS
side; written into app/assets/models/seg_model_meta.json by seg_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
SEG_META_PATH = APP_MODELS_DIR / "seg_model_meta.json"
ARTIFACTS = ROOT.parent / "artifacts"

INPUT_SIZE = 256
N_CHANNELS = 3
# Class indices MUST match app/src/vision/seg/segLabels.ts (read from the meta json).
SEG_CLASSES = ["background", "road", "lane_marking", "vehicle"]
ROAD_CLASS = 1
LANE_CLASS = 2
VEHICLE_CLASS = 3

# ImageNet normalization on 0..1 — identical to the round-79 classifier so preprocessing matches.
NORM_MEAN = [0.485, 0.456, 0.406]
NORM_STD = [0.229, 0.224, 0.225]

# Torch lightweight segmentation head; TF path uses a DeepLabV3-MobileNetV2 equivalent.
BACKBONE_TORCH = "lraspp_mobilenet_v3_large"
BACKBONE_TF = "DeepLabV3-MobileNetV2"
