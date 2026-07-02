"""Keras -> TFLite conversion. Kept separate so both trainers and ad-hoc scripts share
one conversion path (op set / quantization choice).

Works on both Keras 2 (TF<=2.15) and Keras 3 (TF>=2.16, incl. TF 2.21 on Python 3.13):
Keras 3 models don't always convert via from_keras_model, so we fall back to exporting a
SavedModel and converting that."""
from __future__ import annotations
import tempfile
from pathlib import Path
import tensorflow as tf

from config import APP_MODELS_DIR


def _configure(conv: "tf.lite.TFLiteConverter") -> "tf.lite.TFLiteConverter":
    conv.optimizations = [tf.lite.Optimize.DEFAULT]
    # Allow select TF ops so GRU/dynamic ops convert cleanly; keep builtins first.
    conv.target_spec.supported_ops = [
        tf.lite.OpsSet.TFLITE_BUILTINS,
        tf.lite.OpsSet.SELECT_TF_OPS,
    ]
    return conv


def export(model: tf.keras.Model, filename: str) -> Path:
    try:
        conv = _configure(tf.lite.TFLiteConverter.from_keras_model(model))
        tflite = conv.convert()
    except Exception as e:  # noqa: BLE001 — Keras 3 path
        print(f"  from_keras_model failed ({type(e).__name__}); using SavedModel export")
        with tempfile.TemporaryDirectory() as tmp:
            # Keras 3: model.export writes an inference SavedModel with a serving sig.
            if hasattr(model, "export"):
                model.export(tmp)
            else:
                model.save(tmp)
            conv = _configure(tf.lite.TFLiteConverter.from_saved_model(tmp))
            tflite = conv.convert()

    APP_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    out = APP_MODELS_DIR / filename
    out.write_bytes(tflite)
    print(f"exported {out} ({len(tflite)/1024:.1f} KiB)")
    return out
