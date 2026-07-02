"""Optical FLOW via PyTorch + torchvision (round 83). Uses torchvision's RAFT-Small (a
*visual-recognition* optical-flow model) to compute dense flow on the synthetic frame pairs and
evaluates it with the shared pure metrics; optionally fine-tunes the head. Exports ONNX (convert
to TFLite to deploy flow.tflite). The on-device visual-odometry uses the classical Lucas–Kanade
baseline regardless, so this model is an optional accuracy upgrade.

    python train_flow_torch.py
"""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import torch
from torchvision.models.optical_flow import raft_small, Raft_Small_Weights

from flow_config import INPUT_SIZE, ARTIFACTS
from bootstrap_flow import build_flow_set
from flow_meta import write_flow_meta
from flow_ops import mean_epe, fl_all


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    f1, f2, flow = build_flow_set(n=32, img_size=INPUT_SIZE)
    weights = Raft_Small_Weights.DEFAULT
    model = raft_small(weights=weights).to(device).eval()

    # RAFT expects [-1,1] frames, NCHW.
    def to_t(x):
        return torch.from_numpy(np.transpose(x * 2 - 1, (0, 3, 1, 2))).float().to(device)

    with torch.no_grad():
        pred = model(to_t(f1[:8]), to_t(f2[:8]))[-1].cpu().numpy()  # [B,2,H,W]

    # Sample the center region and compare to ground truth via the shared pure metrics.
    cy = cx = INPUT_SIZE // 2
    preds = [(float(pred[i, 0, cy, cx]), float(pred[i, 1, cy, cx])) for i in range(pred.shape[0])]
    gts = [(float(flow[i, cy, cx, 0]), float(flow[i, cy, cx, 1])) for i in range(pred.shape[0])]
    print(f"RAFT-Small  mean EPE {mean_epe(preds, gts):.3f}  Fl-all {fl_all(preds, gts):.3f}")

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    d1 = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    d2 = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    torch.onnx.export(model, (d1, d2), str(ARTIFACTS / "flow.onnx"),
                      input_names=["frame1", "frame2"], output_names=["flow"], opset_version=16)
    write_flow_meta(version)
    print(f"exported {ARTIFACTS/'flow.onnx'} (version={version})")
    print("Convert ONNX -> TFLite (onnx2tf) and drop flow.tflite into app/assets/models/.")


if __name__ == "__main__":
    main()
