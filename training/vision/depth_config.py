"""Constants for the monocular DEPTH model (round 82). Predicts a relative inverse-depth map
from a single forward camera frame; the on-device pipeline converts it to metres (via a known
reference) for following-distance / forward-collision warning. Mirror of the TS side; written
into app/assets/models/depth_model_meta.json by depth_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
DEPTH_META_PATH = APP_MODELS_DIR / "depth_model_meta.json"
ARTIFACTS = ROOT.parent / "artifacts"

INPUT_SIZE = 256
N_CHANNELS = 3
OUTPUT_KIND = "inverse_depth"  # relative disparity-like; device converts depth = 1/disparity
MAX_RANGE_M = 100.0
LANE_WIDTH_M = 3.5  # default metric-scale reference

NORM_MEAN = [0.485, 0.456, 0.406]
NORM_STD = [0.229, 0.224, 0.225]

BACKBONE_TORCH = "mobilenet_v3_large-DPTHead"
BACKBONE_TF = "MobileNetV2-UNet"
