"""Shared constants. These MUST stay in sync with app/assets/models/model_meta.json
(the app reads the JSON; this module is the Python-side mirror). model_meta.py writes
the JSON from these values after training computes normalization stats."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
APP_MODELS_DIR = REPO / "app" / "assets" / "models"
META_PATH = APP_MODELS_DIR / "model_meta.json"
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = ROOT / "artifacts"

WINDOW_SIZE = 128
SAMPLE_RATE_HZ = 50
HOP_SIZE = 64
CHANNELS = ["acc_x", "acc_y", "acc_z", "gyr_x", "gyr_y", "gyr_z"]
N_CHANNELS = len(CHANNELS)

HAR_CLASSES = ["still", "walk", "run", "bike", "vehicle"]
SPEED_CONTEXT_FEATURES = [
    "last_gps_speed_mps",
    "time_since_gps_s",
    "mode_still",
    "mode_walk",
    "mode_run",
    "mode_bike",
    "mode_vehicle",
]
GOOD_GPS_ACCURACY_M = 8.0

DT_MS = 1000.0 / SAMPLE_RATE_HZ  # 20ms
