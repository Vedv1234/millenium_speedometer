"""Alternative trainer using PyTorch + torchvision transfer learning (MobileNetV3-Small,
an ImageNet-pretrained *visual-recognition* model). Exports ONNX (and TorchScript) for
research / cross-framework use. The TensorFlow trainer (train_tf.py) remains the path that
produces the bundled signs.tflite the app loads; this gives a PyTorch option as requested.

    python train_torch.py

Convert the ONNX to TFLite with onnx2tf/onnx-tf if you want this model on-device."""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
from torchvision import models

from config import IMG_SIZE, N_CLASSES, ARTIFACTS_DIR
from dataset import load_gtsrb
from sign_meta import write_sign_meta


def build_model() -> nn.Module:
    net = models.mobilenet_v3_small(weights=models.MobileNet_V3_Small_Weights.IMAGENET1K_V1)
    # Replace the classifier head for our class count.
    in_features = net.classifier[-1].in_features
    net.classifier[-1] = nn.Linear(in_features, N_CLASSES)
    return net


def to_tensor(X: np.ndarray) -> torch.Tensor:
    # dataset.py yields NHWC float; torch wants NCHW.
    return torch.from_numpy(np.transpose(X, (0, 3, 1, 2)).copy())


def main() -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    X, y = load_gtsrb()
    n = len(X)
    perm = np.random.default_rng(42).permutation(n)
    split = int(n * 0.8)
    tr, va = perm[:split], perm[split:]

    train_ds = TensorDataset(to_tensor(X[tr]), torch.from_numpy(y[tr]))
    val_ds = TensorDataset(to_tensor(X[va]), torch.from_numpy(y[va]))
    train_dl = DataLoader(train_ds, batch_size=64, shuffle=True)
    val_dl = DataLoader(val_ds, batch_size=128)

    net = build_model().to(device)
    opt = torch.optim.Adam(net.parameters(), lr=1e-4)
    loss_fn = nn.CrossEntropyLoss()

    for epoch in range(8):
        net.train()
        for xb, yb in train_dl:
            xb, yb = xb.to(device), yb.to(device)
            opt.zero_grad()
            loss_fn(net(xb), yb).backward()
            opt.step()
        # quick val accuracy
        net.eval()
        correct = total = 0
        with torch.no_grad():
            for xb, yb in val_dl:
                pred = net(xb.to(device)).argmax(1).cpu()
                correct += int((pred == yb).sum())
                total += len(yb)
        print(f"epoch {epoch+1}: val acc {correct/max(1,total):.3f}")

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    dummy = torch.randn(1, 3, IMG_SIZE, IMG_SIZE)
    onnx_path = ARTIFACTS_DIR / "signs.onnx"
    torch.onnx.export(net.cpu().eval(), dummy, str(onnx_path),
                      input_names=["image"], output_names=["logits"], opset_version=13)
    torch.jit.script(net).save(str(ARTIFACTS_DIR / "signs.torchscript.pt"))
    write_sign_meta(version)
    print(f"exported {onnx_path} + TorchScript (version={version})")
    print("Convert ONNX -> TFLite (e.g. `onnx2tf -i signs.onnx`) to run on-device.")


if __name__ == "__main__":
    main()
