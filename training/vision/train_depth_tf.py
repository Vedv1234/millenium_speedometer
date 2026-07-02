"""Monocular DEPTH via TensorFlow/Keras (round 82). MobileNetV2 encoder + U-Net decoder
regresses a relative inverse-depth map, exported straight to depth.tflite. Mirrors the
torchvision path in train_depth_torch.py — pick whichever ecosystem you have set up.

    python train_depth_tf.py

Swap build_depth_set for a real depth dataset (KITTI/DIODE/NYU) for a usable model."""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import tensorflow as tf

from depth_config import INPUT_SIZE, NORM_MEAN, NORM_STD, ARTIFACTS
from bootstrap_depth import build_depth_set
from depth_meta import write_depth_meta


def build_model() -> tf.keras.Model:
    base = tf.keras.applications.MobileNetV2(
        input_shape=(INPUT_SIZE, INPUT_SIZE, 3), include_top=False, weights="imagenet")
    skips = [base.get_layer(n).output for n in
             ["block_1_expand_relu", "block_3_expand_relu", "block_6_expand_relu", "out_relu"]]
    x = skips[-1]
    for filt, skip in zip([256, 128, 64], reversed(skips[:-1])):
        x = tf.keras.layers.Conv2DTranspose(filt, 3, strides=2, padding="same", activation="relu")(x)
        x = tf.keras.layers.Concatenate()([x, skip])
    x = tf.keras.layers.Conv2DTranspose(32, 3, strides=2, padding="same", activation="relu")(x)
    x = tf.keras.layers.Conv2DTranspose(1, 3, strides=2, padding="same", activation="sigmoid")(x)
    return tf.keras.Model(base.input, x)


def main() -> None:
    images, invd = build_depth_set(n=200, img_size=INPUT_SIZE)
    x = ((images - np.array(NORM_MEAN)) / np.array(NORM_STD)).astype("float32")
    y = invd[..., None].astype("float32")
    model = build_model()
    model.compile(optimizer="adam", loss="mae", metrics=["mse"])
    model.fit(x, y, epochs=8, batch_size=8, validation_split=0.1)

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    conv = tf.lite.TFLiteConverter.from_keras_model(model)
    conv.optimizations = [tf.lite.Optimize.DEFAULT]
    tflite = conv.convert()
    out = ARTIFACTS / "depth.tflite"
    out.write_bytes(tflite)
    write_depth_meta(version)
    print(f"wrote {out} ({len(tflite)} bytes, version={version}) — copy into app/assets/models/")


if __name__ == "__main__":
    main()
