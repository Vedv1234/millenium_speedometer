"""Monocular DEPTH via PyTorch + torchvision (round 82). A MobileNetV3-Large encoder (a
torchvision *visual-recognition* backbone) with a lightweight upsampling head regresses a
relative inverse-depth map; exported to ONNX (convert to TFLite to deploy as depth.tflite).
Trained with scale-invariant + L1 losses on the synthetic road set so it runs offline; swap in
KITTI/DIODE/NYU for a usable model.

    python train_depth_torch.py
"""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision.models import mobilenet_v3_large, MobileNet_V3_Large_Weights

from depth_config import INPUT_SIZE, ARTIFACTS
from bootstrap_depth import build_depth_set
from depth_meta import write_depth_meta
from depth_ops import abs_rel, rmse, threshold_accuracy


class DepthNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.encoder = mobilenet_v3_large(weights=MobileNet_V3_Large_Weights.DEFAULT).features
        self.head = nn.Sequential(
            nn.Conv2d(960, 256, 3, padding=1), nn.ReLU(inplace=True),
            nn.Conv2d(256, 64, 3, padding=1), nn.ReLU(inplace=True),
            nn.Conv2d(64, 1, 1),
        )

    def forward(self, x):
        size = x.shape[-2:]
        feat = self.encoder(x)
        out = self.head(feat)
        out = F.interpolate(out, size=size, mode="bilinear", align_corners=False)
        return torch.sigmoid(out).squeeze(1)  # inverse depth in [0,1]


def scale_invariant_loss(pred, gt, eps=1e-3):
    d = torch.log(pred + eps) - torch.log(gt + eps)
    return torch.sqrt((d ** 2).mean() - 0.85 * d.mean() ** 2 + 1e-9)


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    images, invd = build_depth_set(n=200, img_size=INPUT_SIZE)
    model = DepthNet().to(device)
    opt = torch.optim.Adam(model.parameters(), lr=1e-3)

    batch = 8
    for epoch in range(8):
        model.train()
        perm = np.random.default_rng(epoch).permutation(len(images))
        total = 0.0
        for k in range(0, len(perm), batch):
            idx = perm[k:k + batch]
            x = torch.from_numpy(np.transpose(images[idx], (0, 3, 1, 2))).float().to(device)
            y = torch.from_numpy(invd[idx]).float().to(device)
            pred = model(x)
            loss = F.l1_loss(pred, y) + scale_invariant_loss(pred, y)
            opt.zero_grad()
            loss.backward()
            opt.step()
            total += float(loss)
        # Report depth metrics on a small slice via the shared pure ops (on depth = 1/inv).
        model.eval()
        with torch.no_grad():
            vx = torch.from_numpy(np.transpose(images[:16], (0, 3, 1, 2))).float().to(device)
            pinv = model(vx).cpu().numpy().reshape(-1)
        ginv = invd[:16].reshape(-1)
        pd = (1.0 / np.clip(pinv + 1e-3, 1e-3, None)).tolist()
        gd = (1.0 / np.clip(ginv + 1e-3, 1e-3, None)).tolist()
        print(f"epoch {epoch+1}: loss {total:.3f}  AbsRel {abs_rel(pd, gd):.3f}  "
              f"RMSE {rmse(pd, gd):.2f}  d1 {threshold_accuracy(pd, gd):.3f}")

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    model.eval()
    dummy = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    torch.onnx.export(model, dummy, str(ARTIFACTS / "depth.onnx"),
                      input_names=["image"], output_names=["inverse_depth"],
                      opset_version=13, dynamic_axes={"image": {0: "batch"}})
    write_depth_meta(version)
    print(f"exported {ARTIFACTS/'depth.onnx'} (version={version})")
    print("Convert ONNX -> TFLite (onnx2tf) and drop depth.tflite into app/assets/models/.")


if __name__ == "__main__":
    main()
