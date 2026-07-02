"""Pure detection ops (IoU, NMS, anchors, SSD decode) — the Python mirror of
app/src/vision/{boxes,nms,anchors,decode}.ts. No torch/TF needed; unit-tested in
tests/test_detect.py alongside the jest round80 tests so both sides stay in lockstep.
Boxes are [x1,y1,x2,y2] normalized [0,1]."""
from __future__ import annotations
import math
from typing import Sequence


def area(b: Sequence[float]) -> float:
    return max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])


def iou(a: Sequence[float], b: Sequence[float]) -> float:
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    union = area(a) + area(b) - inter
    return inter / union if union > 0 else 0.0


def nms(boxes: list[Sequence[float]], scores: list[float], iou_thresh: float = 0.45, max_det: int = 50) -> list[int]:
    order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    kept: list[int] = []
    removed: set[int] = set()
    for i in order:
        if i in removed:
            continue
        kept.append(i)
        if len(kept) >= max_det:
            break
        for j in order:
            if j == i or j in removed:
                continue
            if iou(boxes[i], boxes[j]) > iou_thresh:
                removed.add(j)
    return kept


def grid_anchors(grid_size: int, scale: float, aspect_ratios: list[float]) -> list[tuple[float, float, float, float]]:
    out = []
    for gy in range(grid_size):
        for gx in range(grid_size):
            cx = (gx + 0.5) / grid_size
            cy = (gy + 0.5) / grid_size
            for ar in aspect_ratios:
                out.append((cx, cy, scale * math.sqrt(ar), scale / math.sqrt(ar)))
    return out


def generate_anchors(layers: list[dict]) -> list[tuple[float, float, float, float]]:
    anchors = []
    for L in layers:
        anchors += grid_anchors(L["gridSize"], L["scale"], L["aspectRatios"])
    return anchors


def decode_box(anchor, delta, var_center: float = 0.1, var_size: float = 0.2) -> tuple[float, float, float, float]:
    acx, acy, aw, ah = anchor
    tx, ty, tw, th = delta
    cx = acx + tx * var_center * aw
    cy = acy + ty * var_center * ah
    w = aw * math.exp(tw * var_size)
    h = ah * math.exp(th * var_size)
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
