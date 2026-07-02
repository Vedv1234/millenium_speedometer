"""Constants for the optical-FLOW / visual-odometry model (round 83). Predicts dense (u,v) flow
between two forward-camera frames; the on-device pipeline reduces it (or the classical Lucas–
Kanade baseline) to an ego-speed that fuses with GPS/IMU. Mirror of the TS side; written into
app/assets/models/flow_model_meta.json by flow_meta.py."""
from __future__ import annotations
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
FLOW_META_PATH = APP_MODELS_DIR / "flow_model_meta.json"
ARTIFACTS = ROOT.parent / "artifacts"

INPUT_SIZE = 256
N_CHANNELS = 3
N_FRAMES = 2
OUTPUT_KIND = "flow_uv"
MAX_FEATURES = 60

# RAFT convention normalizes frames to [-1, 1].
NORM_MEAN = [0.5, 0.5, 0.5]
NORM_STD = [0.5, 0.5, 0.5]

BACKBONE_TORCH = "raft_small"
BACKBONE_TF = "PWC-Net-lite"
