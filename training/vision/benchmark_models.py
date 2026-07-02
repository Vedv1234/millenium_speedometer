"""Cross-model latency benchmark (round 87). Times the torchvision *visual-recognition* backbones
behind each on-device model on this machine and rewrites `typicalCostMs` in perception_meta.json,
so the on-device scheduler starts from realistic costs (it still adapts at runtime via the
LatencyTracker). PyTorch-only; CPU timing is a rough proxy for the phone's relative ordering.

    python benchmark_models.py
"""
from __future__ import annotations
import time

import torch

from perception_meta import write_perception_meta, DEFAULT_MODELS

# Map each registry model to a representative torchvision backbone + input size.
BACKBONES = {
    "har": None,            # IMU 1D-CNN, negligible — keep default
    "speed_fusion": None,
    "signs": ("mobilenet_v3_small", 48),
    "signs_det": ("ssdlite320_mobilenet_v3_large", 320),
    "lanes_seg": ("lraspp_mobilenet_v3_large", 256),
    "depth": ("mobilenet_v3_large", 256),
    "flow": ("raft_small", 256),
    "face_landmarks": ("mobilenet_v3_small", 128),
    "scene": ("mobilenet_v3_small", 160),
    "traffic_light": ("mobilenet_v3_small", 64),
}


def _build(name: str):
    import torchvision.models as M
    import torchvision.models.detection as D
    import torchvision.models.segmentation as S
    import torchvision.models.optical_flow as F
    if name == "ssdlite320_mobilenet_v3_large":
        return D.ssdlite320_mobilenet_v3_large(weights=None)
    if name == "lraspp_mobilenet_v3_large":
        return S.lraspp_mobilenet_v3_large(weights=None)
    if name == "raft_small":
        return F.raft_small(weights=None)
    return getattr(M, name)(weights=None)


def time_model(name: str, size: int, runs: int = 5) -> float:
    model = _build(name).eval()
    x = torch.randn(1, 3, size, size)
    args = (x, x) if name == "raft_small" else (x,)
    with torch.no_grad():
        model(*args)  # warmup
        t0 = time.perf_counter()
        for _ in range(runs):
            model(*args)
        return (time.perf_counter() - t0) / runs * 1000.0


def main() -> None:
    models = [dict(m) for m in DEFAULT_MODELS]
    for m in models:
        spec = BACKBONES.get(m["name"])
        if spec is None:
            continue
        backbone, size = spec
        try:
            ms = time_model(backbone, size)
            m["typicalCostMs"] = round(ms, 1)
            print(f"{m['name']:16s} {backbone:34s} {ms:7.1f} ms")
        except Exception as e:  # pragma: no cover - environment dependent
            print(f"{m['name']:16s} skipped ({e})")
    write_perception_meta("benchmark-" + time.strftime("%Y%m%d.%H%M%S"), models=models)


if __name__ == "__main__":
    main()
