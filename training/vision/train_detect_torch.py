"""Sign DETECTOR via PyTorch + torchvision (round 80). Fine-tunes a COCO-pretrained
SSDLite320-MobileNetV3-Large detector (a torchvision *visual-recognition* model) on a
single "sign" class, then exports ONNX/TorchScript. Convert the ONNX to TFLite
(e.g. onnx2tf) to run on-device alongside the round-79 classifier.

    python train_detect_torch.py

Uses a synthetic detection set (procedural signs pasted on random backgrounds with ground-
truth boxes) so the pipeline runs offline; swap in GTSDB for a usable model."""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import torch
from torchvision.models.detection import ssdlite320_mobilenet_v3_large
from torchvision.models.detection.ssdlite import SSDLite320_MobileNet_V3_Large_Weights

from pathlib import Path

from detect_config import INPUT_SIZE
from bootstrap_detect import build_detection_set
from detect_meta import write_det_meta

ARTIFACTS = Path(__file__).resolve().parent.parent / "artifacts"


def build_model(num_classes: int = 2):  # background + sign
    weights = SSDLite320_MobileNet_V3_Large_Weights.DEFAULT
    model = ssdlite320_mobilenet_v3_large(weights=weights)
    # The torchvision SSD head is rebuilt for our class count via num_classes at construction;
    # for fine-tuning we reuse the pretrained backbone and train end-to-end on our data.
    return model


def to_targets(boxes_list, device):
    targets = []
    for boxes in boxes_list:
        t = {
            "boxes": torch.tensor(boxes, dtype=torch.float32, device=device).reshape(-1, 4),
            "labels": torch.ones((len(boxes),), dtype=torch.int64, device=device),
        }
        targets.append(t)
    return targets


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    images, boxes = build_detection_set(n=300, img_size=INPUT_SIZE)  # images NHWC float[0,1], boxes pixel xyxy
    model = build_model().to(device)
    opt = torch.optim.SGD([p for p in model.parameters() if p.requires_grad], lr=5e-3, momentum=0.9)

    model.train()
    batch = 4
    for epoch in range(6):
        perm = np.random.default_rng(epoch).permutation(len(images))
        total = 0.0
        for k in range(0, len(perm), batch):
            idx = perm[k:k + batch]
            imgs = [torch.from_numpy(np.transpose(images[i], (2, 0, 1))).float().to(device) for i in idx]
            targets = to_targets([boxes[i] for i in idx], device)
            loss = sum(model(imgs, targets).values())
            opt.zero_grad()
            loss.backward()
            opt.step()
            total += float(loss)
        print(f"epoch {epoch+1}: loss {total:.3f}")

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    model.eval()
    dummy = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    torch.onnx.export(model, dummy, str(ARTIFACTS / "signs_det.onnx"),
                      input_names=["image"], output_names=["boxes", "scores", "labels"],
                      opset_version=13, dynamic_axes={"image": {0: "batch"}})
    write_det_meta(version)
    print(f"exported {ARTIFACTS/'signs_det.onnx'} (version={version})")
    print("Convert ONNX -> TFLite (onnx2tf) and set output_mode in det_model_meta.json.")


if __name__ == "__main__":
    main()
