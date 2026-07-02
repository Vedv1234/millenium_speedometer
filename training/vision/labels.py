"""Pure label-mapping helpers for the sign model. No ML deps — unit-tested in
tests/test_vision.py and mirrored in app/src/vision/signLabels.ts."""
from __future__ import annotations
from typing import Optional

from config import SIGN_CLASSES, CLASS_NAMES, GTSRB_TO_TAXON


def class_name(idx: int) -> str:
    return CLASS_NAMES[idx] if 0 <= idx < len(CLASS_NAMES) else "other"


def class_index(name: str) -> int:
    return CLASS_NAMES.index(name) if name in CLASS_NAMES else CLASS_NAMES.index("other")


def limit_for_index(idx: int) -> Optional[int]:
    """Speed-limit value a class implies. None = not a numeric limit; 0 = end-of-limit."""
    if 0 <= idx < len(SIGN_CLASSES):
        return SIGN_CLASSES[idx]["limit"]
    return None


def gtsrb_to_index(gtsrb_id: int) -> int:
    """Map a raw GTSRB ClassId to our taxonomy index (unknown ids -> 'other')."""
    name = GTSRB_TO_TAXON.get(gtsrb_id, "other")
    return class_index(name)


def is_speed_limit(idx: int) -> bool:
    lim = limit_for_index(idx)
    return lim is not None and lim > 0
