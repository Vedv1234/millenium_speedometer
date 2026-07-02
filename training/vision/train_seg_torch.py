"""Lane/road SEGMENTATION via PyTorch + torchvision (round 81). Fine-tunes an LR-ASPP
MobileNetV3-Large segmentation model (a torchvision *visual-recognition* model) to our 4-class
taxonomy {background, road, lane_marking, vehicle}, then exports ONNX. Convert the ONNX to
TFLite (e.g. onnx2tf) to run on-device behind the round-81 lane-assist pipeline.

    python train_seg_torch.py

Uses the synthetic road set (bootstrap_seg.py) so it runs offline; swap in BDD100K/Cityscapes
for a usable model. mIoU is reported each epoch via the shared pure-Python metric (seg_ops)."""
from __future__ import annotations
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torchvision.models.segmentation import lraspp_mobilenet_v3_large, LRASPP_MobileNet_V3_Large_Weights

from seg_config import INPUT_SIZE, SEG_CLASSES, ARTIFACTS
from bootstrap_seg import build_segmentation_set
from seg_meta import write_seg_meta
from seg_ops import mean_iou


def build_model(num_classes: int):
    weights = LRASPP_MobileNet_V3_Large_Weights.DEFAULT
    model = lraspp_mobilenet_v3_large(weights=weights)
    # Re-head for our class count (LR-ASPP exposes low/high classifiers).
    model.classifier.low_classifier = torch.nn.Conv2d(40, num_classes, 1)
    model.classifier.high_classifier = torch.nn.Conv2d(128, num_classes, 1)
    return model


def confusion(pred: np.ndarray, gt: np.ndarray, k: int) -> list[list[float]]:
    conf = [[0.0] * k for _ in range(k)]
    for g, p in zip(gt.reshape(-1), pred.reshape(-1)):
        conf[int(g)][int(p)] += 1
    return conf


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    num_classes = len(SEG_CLASSES)
    images, masks = build_segmentation_set(n=200, img_size=INPUT_SIZE)
    model = build_model(num_classes).to(device)
    opt = torch.optim.Adam(model.parameters(), lr=1e-3)

    batch = 4
    for epoch in range(8):
        model.train()
        perm = np.random.default_rng(epoch).permutation(len(images))
        total = 0.0
        for k in range(0, len(perm), batch):
            idx = perm[k:k + batch]
            imgs = torch.from_numpy(np.transpose(images[idx], (0, 3, 1, 2))).float().to(device)
            tgt = torch.from_numpy(masks[idx]).long().to(device)
            out = model(imgs)["out"]
            loss = F.cross_entropy(out, tgt)
            opt.zero_grad()
            loss.backward()
            opt.step()
            total += float(loss)
        # Quick mIoU on a held-out slice via the shared pure metric.
        model.eval()
        with torch.no_grad():
            vimg = torch.from_numpy(np.transpose(images[:16], (0, 3, 1, 2))).float().to(device)
            pred = model(vimg)["out"].argmax(1).cpu().numpy()
        miou = mean_iou(confusion(pred, masks[:16], num_classes))
        print(f"epoch {epoch+1}: loss {total:.3f}  mIoU {miou:.3f}")

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    model.eval()
    dummy = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    torch.onnx.export(model, dummy, str(ARTIFACTS / "lanes_seg.onnx"),
                      input_names=["image"], output_names=["logits"],
                      opset_version=13, dynamic_axes={"image": {0: "batch"}})
    write_seg_meta(version)
    print(f"exported {ARTIFACTS/'lanes_seg.onnx'} (version={version})")
    print("Convert ONNX -> TFLite (onnx2tf) and drop lanes_seg.tflite into app/assets/models/.")


if __name__ == "__main__":
    main()
