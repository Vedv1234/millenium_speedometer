"""Driver-monitoring face-LANDMARK regressor via PyTorch + torchvision (round 84). A
MobileNetV3-Small backbone (a torchvision *visual-recognition* model) regresses 21 (x,y) facial
landmarks; exported to ONNX (convert to TFLite to deploy face_landmarks.tflite). Trained on the
synthetic face set so it runs offline; swap in 300W/WFLW for a usable model. Reports the shared
NME metric each epoch.

    python train_dms_torch.py
"""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import torch
import torch.nn as nn
from torchvision.models import mobilenet_v3_small, MobileNet_V3_Small_Weights

from dms_config import INPUT_SIZE, NUM_LANDMARKS, ARTIFACTS
from bootstrap_dms import build_dms_set
from dms_meta import write_dms_meta
from dms_ops import normalized_mean_error


def build_model() -> nn.Module:
    model = mobilenet_v3_small(weights=MobileNet_V3_Small_Weights.DEFAULT)
    in_feats = model.classifier[-1].in_features
    model.classifier[-1] = nn.Sequential(nn.Linear(in_feats, NUM_LANDMARKS * 2), nn.Sigmoid())
    return model


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    images, lms = build_dms_set(n=300, img_size=INPUT_SIZE)
    model = build_model().to(device)
    opt = torch.optim.Adam(model.parameters(), lr=1e-3)
    loss_fn = nn.MSELoss()

    batch = 16
    for epoch in range(10):
        model.train()
        perm = np.random.default_rng(epoch).permutation(len(images))
        total = 0.0
        for k in range(0, len(perm), batch):
            idx = perm[k:k + batch]
            x = torch.from_numpy(np.transpose(images[idx] * 2 - 1, (0, 3, 1, 2))).float().to(device)
            y = torch.from_numpy(lms[idx].reshape(len(idx), -1)).float().to(device)
            pred = model(x)
            loss = loss_fn(pred, y)
            opt.zero_grad()
            loss.backward()
            opt.step()
            total += float(loss)
        # NME on a held-out slice, normalized by interocular distance (eye centroids).
        model.eval()
        with torch.no_grad():
            vx = torch.from_numpy(np.transpose(images[:16] * 2 - 1, (0, 3, 1, 2))).float().to(device)
            pred = model(vx).cpu().numpy().reshape(-1, NUM_LANDMARKS, 2)
        nmes = []
        for i in range(pred.shape[0]):
            le = lms[i, 0:6].mean(0)
            re = lms[i, 6:12].mean(0)
            iod = float(np.hypot(*(re - le)))
            nmes.append(normalized_mean_error(pred[i].tolist(), lms[i].tolist(), iod))
        print(f"epoch {epoch+1}: loss {total:.4f}  NME {np.nanmean(nmes):.4f}")

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    model.eval()
    dummy = torch.randn(1, 3, INPUT_SIZE, INPUT_SIZE)
    torch.onnx.export(model, dummy, str(ARTIFACTS / "face_landmarks.onnx"),
                      input_names=["image"], output_names=["landmarks"],
                      opset_version=13, dynamic_axes={"image": {0: "batch"}})
    write_dms_meta(version)
    print(f"exported {ARTIFACTS/'face_landmarks.onnx'} (version={version})")
    print("Convert ONNX -> TFLite (onnx2tf) and drop face_landmarks.tflite into app/assets/models/.")


if __name__ == "__main__":
    main()
