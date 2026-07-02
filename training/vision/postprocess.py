"""Pure post-processing for sign predictions: softmax, top-k, confidence gating, and
temporal multi-frame voting. No ML deps — unit-tested and mirrored in
app/src/vision/signPostprocess.ts so the device and trainer agree exactly."""
from __future__ import annotations
import math
from collections import deque
from typing import Optional

from config import CLASS_NAMES
from labels import class_index, limit_for_index


def softmax(logits: list[float], temperature: float = 1.0) -> list[float]:
    t = max(1e-6, temperature)
    scaled = [x / t for x in logits]
    m = max(scaled)
    exps = [math.exp(x - m) for x in scaled]
    s = sum(exps) or 1.0
    return [e / s for e in exps]


def top_k(probs: list[float], k: int = 3) -> list[tuple[int, float]]:
    idx = sorted(range(len(probs)), key=lambda i: probs[i], reverse=True)
    return [(i, probs[i]) for i in idx[:k]]


def confident_class(probs: list[float], min_conf: float = 0.6) -> Optional[int]:
    """argmax if it clears the confidence gate, else None (treat as 'no detection')."""
    if not probs:
        return None
    best = max(range(len(probs)), key=lambda i: probs[i])
    return best if probs[best] >= min_conf else None


class TemporalVoter:
    """Stabilize per-frame predictions by majority vote over a sliding window of recent
    confident detections — a single misread frame can't flip the displayed sign."""

    def __init__(self, window: int = 5, min_votes: int = 3, min_conf: float = 0.6):
        self.window = window
        self.min_votes = min_votes
        self.min_conf = min_conf
        self.history: deque[int] = deque(maxlen=window)

    def push(self, probs: list[float]) -> Optional[int]:
        c = confident_class(probs, self.min_conf)
        if c is None:
            return None
        self.history.append(c)
        counts: dict[int, int] = {}
        for v in self.history:
            counts[v] = counts.get(v, 0) + 1
        winner = max(counts, key=lambda k: counts[k])
        return winner if counts[winner] >= self.min_votes else None


def detected_limit(probs: list[float], min_conf: float = 0.6) -> Optional[int]:
    """Convenience: confident class -> implied speed-limit value (or None)."""
    c = confident_class(probs, min_conf)
    return limit_for_index(c) if c is not None else None
