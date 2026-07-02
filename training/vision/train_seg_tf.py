"""Lane/road SEGMENTATION via TensorFlow/Keras (round 81). A compact MobileNetV2-encoder +
lightweight decoder (U-Net-style skip head) trained on the synthetic road set, exported straight
to lanes_seg.tflite for on-device use. Mirrors the torchvision LR-ASPP path in train_seg_torch.py
— pick whichever ecosystem you have set up.

    python train_seg_tf.py

Swap build_segmentation_set for a real driving dataset (BDD100K/Cityscapes) for a usable model."""
from __future__ import annotations
from datetime import datetime, timezone

import numpy as np
import tensorflow as tf

from seg_config import INPUT_SIZE, SEG_CLASSES, NORM_MEAN, NORM_STD, ARTIFACTS
from bootstrap_seg import build_segmentation_set
from seg_meta import write_seg_meta


def build_model(num_classes: int) -> tf.keras.Model:
    base = tf.keras.applications.MobileNetV2(
        input_shape=(INPUT_SIZE, INPUT_SIZE, 3), include_top=False, weights="imagenet")
    skips = [base.get_layer(n).output for n in
             ["block_1_expand_relu", "block_3_expand_relu", "block_6_expand_relu", "out_relu"]]
    x = skips[-1]
    for filt, skip in zip([256, 128, 64], reversed(skips[:-1])):
        x = tf.keras.layers.Conv2DTranspose(filt, 3, strides=2, padding="same", activation="relu")(x)
        x = tf.keras.layers.Concatenate()([x, skip])
    x = tf.keras.layers.Conv2DTranspose(32, 3, strides=2, padding="same", activation="relu")(x)
    x = tf.keras.layers.Conv2DTranspose(num_classes, 3, strides=2, padding="same")(x)  # logits
    return tf.keras.Model(base.input, x)


def normalize(images: np.ndarray) -> np.ndarray:
    return (images - np.array(NORM_MEAN)) / np.array(NORM_STD)


def main() -> None:
    num_classes = len(SEG_CLASSES)
    images, masks = build_segmentation_set(n=200, img_size=INPUT_SIZE)
    x = normalize(images).astype("float32")
    y = masks.astype("int32")
    model = build_model(num_classes)
    model.compile(optimizer="adam",
                  loss=tf.keras.losses.SparseCategoricalCrossentropy(from_logits=True),
                  metrics=["accuracy"])
    model.fit(x, y, epochs=8, batch_size=8, validation_split=0.1)

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    version = datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")
    conv = tf.lite.TFLiteConverter.from_keras_model(model)
    conv.optimizations = [tf.lite.Optimize.DEFAULT]
    tflite = conv.convert()
    out = ARTIFACTS / "lanes_seg.tflite"
    out.write_bytes(tflite)
    write_seg_meta(version)
    print(f"wrote {out} ({len(tflite)} bytes, version={version}) — copy into app/assets/models/")


if __name__ == "__main__":
    main()
