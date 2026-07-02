"""Train the traffic-sign / speed-limit classifier with TensorFlow + Keras transfer
learning (MobileNetV2 backbone, an ImageNet-pretrained *visual-recognition* model) and
export signs.tflite for on-device inference via react-native-fast-tflite.

    python train_tf.py

Uses the synthetic bootstrap set if real GTSRB data isn't prepared; drop a real
gtsrb_prepared.npz into training/data/gtsrb/ to train a genuinely usable model."""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import tensorflow as tf
from sklearn.model_selection import train_test_split

from config import IMG_SIZE, N_CHANNELS, N_CLASSES, APP_MODELS_DIR
from dataset import load_gtsrb, class_weights
from sign_meta import write_sign_meta


def build_model() -> tf.keras.Model:
    base = tf.keras.applications.MobileNetV2(
        input_shape=(IMG_SIZE, IMG_SIZE, N_CHANNELS), include_top=False, weights="imagenet",
    )
    base.trainable = False  # feature extractor first; fine-tune below
    inp = tf.keras.Input(shape=(IMG_SIZE, IMG_SIZE, N_CHANNELS))
    x = base(inp, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.3)(x)
    out = tf.keras.layers.Dense(N_CLASSES, activation="softmax")(x)
    model = tf.keras.Model(inp, out)
    model.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    return model, base


def export_tflite(model: tf.keras.Model) -> None:
    conv = tf.lite.TFLiteConverter.from_keras_model(model)
    conv.optimizations = [tf.lite.Optimize.DEFAULT]
    conv.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS, tf.lite.OpsSet.SELECT_TF_OPS]
    tflite = conv.convert()
    APP_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    out = APP_MODELS_DIR / "signs.tflite"
    out.write_bytes(tflite)
    print(f"exported {out} ({len(tflite)/1024:.0f} KiB)")


def main() -> None:
    X, y = load_gtsrb()
    Xtr, Xva, ytr, yva = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    model, base = build_model()

    cw = class_weights(ytr)
    model.fit(Xtr, ytr, validation_data=(Xva, yva), epochs=8, batch_size=64, class_weight=cw,
              callbacks=[tf.keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True)])

    # Fine-tune the top of the backbone for a few epochs.
    base.trainable = True
    for layer in base.layers[:-30]:
        layer.trainable = False
    model.compile(optimizer=tf.keras.optimizers.Adam(1e-5),
                  loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    model.fit(Xtr, ytr, validation_data=(Xva, yva), epochs=5, batch_size=64, class_weight=cw,
              callbacks=[tf.keras.callbacks.EarlyStopping(patience=2, restore_best_weights=True)])

    _, acc = model.evaluate(Xva, yva, verbose=0)
    print(f"sign classifier val accuracy: {acc:.3f}")

    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    write_sign_meta(version)
    export_tflite(model)
    print(f"done. sign_model_meta version={version}")


if __name__ == "__main__":
    main()
