"""Writes/updates app/assets/models/perception_meta.json — the shared model-registry contract the
on-device scheduler reads (per-model priority / typical cost / run interval + the frame budget).
`benchmark_models.py` can refresh `typicalCostMs` from measured latencies on the dev machine."""
from __future__ import annotations
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
META_PATH = REPO / "app" / "assets" / "models" / "perception_meta.json"

DEFAULT_MODELS = [
    {"name": "speed_fusion", "capability": "speed", "priority": 10, "typicalCostMs": 2, "intervalMs": 0},
    {"name": "har", "capability": "transport_mode", "priority": 5, "typicalCostMs": 3, "intervalMs": 1000},
    {"name": "depth", "capability": "depth_collision", "priority": 9, "typicalCostMs": 40, "intervalMs": 150},
    {"name": "face_landmarks", "capability": "driver_attention", "priority": 9, "typicalCostMs": 12, "intervalMs": 100},
    {"name": "lanes_seg", "capability": "lane", "priority": 8, "typicalCostMs": 35, "intervalMs": 200},
    {"name": "traffic_light", "capability": "traffic_light", "priority": 8, "typicalCostMs": 6, "intervalMs": 150},
    {"name": "signs_det", "capability": "sign_detect", "priority": 7, "typicalCostMs": 20, "intervalMs": 150},
    {"name": "signs", "capability": "speed_limit", "priority": 7, "typicalCostMs": 8, "intervalMs": 200},
    {"name": "flow", "capability": "visual_odometry", "priority": 6, "typicalCostMs": 15, "intervalMs": 100},
    {"name": "scene", "capability": "scene_condition", "priority": 4, "typicalCostMs": 10, "intervalMs": 2000},
]


def write_perception_meta(version: str, models=None, frame_budget_ms: int = 33) -> dict:
    meta = {
        "version": version,
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "frame_budget_ms": frame_budget_ms,
        "models": models or DEFAULT_MODELS,
    }
    META_PATH.parent.mkdir(parents=True, exist_ok=True)
    META_PATH.write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {META_PATH} (version={version}, {len(meta['models'])} models)")
    return meta


if __name__ == "__main__":
    write_perception_meta("0.0.1-bootstrap")
