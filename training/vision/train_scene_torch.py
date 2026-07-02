"""Multi-head SCENE / road-condition classifier via PyTorch + torchvision (round 85). A shared
MobileNetV3-Small backbone (a torchvision *visual-recognition* model) with three linear heads
(weather / time-of-day / road-surface). Exports the concatenated-logits model to ONNX (convert to
TFLite to deploy scene.tflite). Reports per-head accuracy + ECE via the shared pure ops. Trains on
the synthetic scene set; swap in BDD100K attributes for a usable model.

    python train_scene_torch.py
"""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import torch
import torch.nn as nn
from torchvision.models import mobilenet_v3_small, MobileNet_V3_Small_Weights

from scene_config import INPUT_SIZE, HEADS, ARTIFACTS
from bootstrap_scene import build_scene_set
from scene_meta import write_scene_meta
from scene_ops import softmax, accuracy, expected_calibration_error

HEAD_SIZES = [len(h["classes"]) for h in HEADS]
TOTAL = sum(HEAD_SIZES)


class SceneNet(nn.Module):
    def __init__(self):
        super().__init__()
        m = mobilenet_v3_small(weights=MobileNet_V3_Small_Weights.DEFAULT)
        in_feats = m.classifier[-1].in_features
        m.classifier[-1] = nn.Linear(in_feats, TOTAL)  # concatenated logits
        self.net = m

    def forward(self, x):
        return self.net(x)


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    images, labels = build_scene_set(n=400, img_size=INPUT_SIZE)
    model = SceneNet().to(device)
    opt = torch.optim.Adam(model.parameters(), lr=1e-3)
    ce = nn.CrossEntropyLoss()

    batch = 16
    for epoch in range(10):
        model.train()
        perm = np.random.default_rng(epoch).permutation(len(images))
        total = 0.0
        for k in range(0, len(perm), batch):
            idx = perm[k:k + batch]
            x = torch.from_numpy(np.transpose(images[idx], (0, 3, 1, 2))).float().to(device)
            y = torch.from_numpy(labels[idx]).long().to(device)
            logits = model(x)
            loss = 0.0
            off = 0
            for hi, size in enumerate(HEAD_SIZES):
                loss = loss + ce(logits[:, off:off + size], y[:, hi])
                off += size
            opt.zero_grad()
            loss.backward()
            opt.step()
            total += float(loss)
        _report(model, images[:64], labels[:64], device)
        print(f"epoch {epoch+1}: loss {total:.3f}")

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    model.eval()
    dummy = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    torch.onnx.export(model, dummy, str(ARTIFACTS / "scene.onnx"),
                      input_names=["image"], output_names=["logits"],
                      opset_version=13, dynamic_axes={"image": {0: "batch"}})
    write_scene_meta(version)
    print(f"exported {ARTIFACTS/'scene.onnx'} (version={version})")
    print("Convert ONNX -> TFLite (onnx2tf) and drop scene.tflite into app/assets/models/.")


def _report(model, imgs, labels, device):
    model.eval()
    with torch.no_grad():
        logits = model(torch.from_numpy(np.transpose(imgs, (0, 3, 1, 2))).float().to(device)).cpu().numpy()
    off = 0
    for hi, (h, size) in enumerate(zip(HEADS, HEAD_SIZES)):
        preds, confs, correct = [], [], []
        for i in range(logits.shape[0]):
            p = softmax(list(logits[i, off:off + size]))
            best = max(range(size), key=lambda j: p[j])
            preds.append(best)
            confs.append(p[best])
            correct.append(best == int(labels[i, hi]))
        acc = accuracy(preds, [int(labels[i, hi]) for i in range(len(preds))])
        ece = expected_calibration_error(confs, correct)
        print(f"  {h['name']}: acc {acc:.3f}  ECE {ece:.3f}")
        off += size


if __name__ == "__main__":
    main()
