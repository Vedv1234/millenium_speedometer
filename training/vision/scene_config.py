"""Constants for the multi-head SCENE / road-condition classifier (round 85). One backbone, three
heads — weather / time-of-day / road-surface — feeding the on-device friction + safe-speed advice.
Mirror of the TS side; written into app/assets/models/scene_model_meta.json by scene_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
SCENE_META_PATH = APP_MODELS_DIR / "scene_model_meta.json"
ARTIFACTS = ROOT.parent / "artifacts"

INPUT_SIZE = 160
N_CHANNELS = 3

# Head order + class order MUST match app/src/vision/scene/sceneLabels.ts (read from the meta).
HEADS = [
    {"name": "weather", "classes": ["clear", "rain", "fog", "snow"]},
    {"name": "time_of_day", "classes": ["day", "dusk", "night"]},
    {"name": "road_surface", "classes": ["dry", "wet", "snow_ice"]},
]
TOTAL_CLASSES = sum(len(h["classes"]) for h in HEADS)

NORM_MEAN = [0.485, 0.456, 0.406]
NORM_STD = [0.229, 0.224, 0.225]

BACKBONE_TORCH = "mobilenet_v3_small"
BACKBONE_TF = "MobileNetV2"
