"""Train the transport-mode classifier (1D-CNN over [128,6] windows) and export har.tflite.

Combines the bootstrap dataset with any real user-labeled sessions in data/ (sessions
whose modeLabel is set), so the model genuinely improves from collected data.

    python train_har.py
"""
from __future__ import annotations
import numpy as np
import tensorflow as tf
from sklearn.model_selection import train_test_split

from config import WINDOW_SIZE, N_CHANNELS, HAR_CLASSES, DATA_DIR
from dataset import load_recordings, windows_from_session, compute_norm_stats, normalize
from model_meta import write_meta
from export_tflite import export
from bootstrap_uci_har import build as build_bootstrap


def gather() -> tuple[np.ndarray, np.ndarray]:
    npz = DATA_DIR / "bootstrap_har.npz"
    if not npz.exists():
        build_bootstrap()
    d = np.load(npz)
    X, y = list(d["X"]), list(d["y"])
    # Fold in real labeled sessions.
    real = 0
    for sess in load_recordings():
        label = sess.get("modeLabel")
        if label not in HAR_CLASSES:
            continue
        Xs, _, _ = windows_from_session(sess)
        for w in Xs:
            X.append(w)
            y.append(HAR_CLASSES.index(label))
            real += 1
    print(f"training on {len(X)} windows ({real} from real sessions)")
    return np.asarray(X, np.float32), np.asarray(y, np.int64)


def build_model() -> tf.keras.Model:
    inp = tf.keras.Input(shape=(WINDOW_SIZE, N_CHANNELS))
    x = inp
    for filters in (32, 64, 128):
        x = tf.keras.layers.Conv1D(filters, 5, padding="same", activation="relu")(x)
        x = tf.keras.layers.BatchNormalization()(x)
        x = tf.keras.layers.MaxPooling1D(2)(x)
    x = tf.keras.layers.GlobalAveragePooling1D()(x)
    x = tf.keras.layers.Dropout(0.3)(x)
    x = tf.keras.layers.Dense(64, activation="relu")(x)
    out = tf.keras.layers.Dense(len(HAR_CLASSES), activation="softmax")(x)
    m = tf.keras.Model(inp, out)
    m.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    return m


def main() -> None:
    X, y = gather()
    mean, std = compute_norm_stats(X)
    Xn = normalize(X, mean, std).astype(np.float32)
    Xtr, Xva, ytr, yva = train_test_split(Xn, y, test_size=0.2, stratify=y, random_state=42)

    model = build_model()
    model.fit(
        Xtr, ytr, validation_data=(Xva, yva), epochs=25, batch_size=64,
        callbacks=[tf.keras.callbacks.EarlyStopping(patience=4, restore_best_weights=True)],
    )
    loss, acc = model.evaluate(Xva, yva, verbose=0)
    print(f"HAR val accuracy: {acc:.3f}")

    version = _next_version()
    write_meta(version, mean, std)  # speed trainer will reuse these same stats
    export(model, "har.tflite")
    print(f"done. model_meta version={version}")


def _next_version() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).strftime("%Y%m%d.%H%M%S")


if __name__ == "__main__":
    main()
