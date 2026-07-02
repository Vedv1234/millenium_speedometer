"""Train the sensor-fusion speed regressor and export speed.tflite.

Inputs : IMU window [128,6] + context [7] = [last_gps_speed, time_since_gps, mode_onehot]
Output : speed (m/s)
Labels : real GPS speed from collected windows where gpsIsGood (accuracy high).

To teach genuine GPS-dropout bridging, half the training contexts are "dropout" contexts
(last_gps_speed hidden, large time_since_gps) so the model MUST infer speed from the IMU
window itself — that's the real ML, not a passthrough of the GPS number.

Cold start: if there are too few real labels yet, we add a physically grounded
cadence->speed prior over the bootstrap windows (clearly a prior; real data dominates as
it accumulates). Run train_har.py first so model_meta normalization stats exist.

    python train_speed.py
"""
from __future__ import annotations
import json
import numpy as np
import tensorflow as tf
from sklearn.model_selection import train_test_split

from config import (
    WINDOW_SIZE, N_CHANNELS, HAR_CLASSES, SPEED_CONTEXT_FEATURES, DATA_DIR, META_PATH,
)
from dataset import load_recordings, windows_from_session, normalize
from export_tflite import export
from bootstrap_uci_har import build as build_bootstrap

MIN_REAL = 200  # below this we blend in the cadence prior


def _context(last_gps: float, dt_s: float, mode: str) -> np.ndarray:
    c = np.zeros(len(SPEED_CONTEXT_FEATURES), dtype=np.float32)
    c[0] = last_gps
    c[1] = dt_s
    if mode in HAR_CLASSES:
        c[2 + HAR_CLASSES.index(mode)] = 1.0
    return c


def gather_real() -> tuple[list[np.ndarray], list[np.ndarray], list[float]]:
    X, ctx, y = [], [], []
    for sess in load_recordings():
        mode = sess.get("modeLabel") or "walk"
        Xs, speeds, _ = windows_from_session(sess)
        for w, sp in zip(Xs, speeds):
            if sp is None:
                continue
            # Fresh-GPS context (easy) and dropout context (must use IMU): two examples.
            X.append(w); ctx.append(_context(sp, np.random.uniform(0.2, 1.0), mode)); y.append(sp)
            X.append(w); ctx.append(_context(0.0, np.random.uniform(4.0, 8.0), mode)); y.append(sp)
    return X, ctx, y


def cadence_prior() -> tuple[list[np.ndarray], list[np.ndarray], list[float]]:
    """Map per-mode motion intensity to a plausible speed. A documented cold-start prior
    only — superseded by real GPS-labeled data as the loop runs."""
    npz = DATA_DIR / "bootstrap_har.npz"
    if not npz.exists():
        build_bootstrap()
    d = np.load(npz)
    Xb, yb = d["X"], d["y"]
    typical = {"still": 0.0, "walk": 1.4, "run": 3.3, "bike": 5.5, "vehicle": 13.0}
    X, ctx, y = [], [], []
    for w, cls_idx in zip(Xb, yb):
        mode = HAR_CLASSES[cls_idx]
        intensity = float(np.mean(np.abs(np.linalg.norm(w[:, :3], axis=1) - 9.80665)))
        speed = max(0.0, typical[mode] * (0.6 + 0.4 * np.tanh(intensity)))
        X.append(w); ctx.append(_context(0.0, 6.0, mode)); y.append(speed)
    return X, ctx, y


def build_model() -> tf.keras.Model:
    win = tf.keras.Input(shape=(WINDOW_SIZE, N_CHANNELS), name="window")
    x = win
    for f in (32, 64):
        x = tf.keras.layers.Conv1D(f, 5, padding="same", activation="relu")(x)
        x = tf.keras.layers.MaxPooling1D(2)(x)
    x = tf.keras.layers.GRU(48)(x)

    ctx = tf.keras.Input(shape=(len(SPEED_CONTEXT_FEATURES),), name="context")
    h = tf.keras.layers.Concatenate()([x, ctx])
    h = tf.keras.layers.Dense(64, activation="relu")(h)
    h = tf.keras.layers.Dropout(0.2)(h)
    out = tf.keras.layers.Dense(1, activation="relu", name="speed")(h)  # speed >= 0
    m = tf.keras.Model([win, ctx], out)
    m.compile(optimizer="adam", loss="huber", metrics=["mae"])
    return m


def main() -> None:
    if not META_PATH.exists():
        raise SystemExit("Run train_har.py first (it writes model_meta normalization stats).")
    meta = json.loads(META_PATH.read_text())
    mean, std = meta["normalization"]["mean"], meta["normalization"]["std"]

    Xr, ctxr, yr = gather_real()
    print(f"real GPS-labeled windows: {len(yr)}")
    X, ctx, y = Xr, ctxr, yr
    if len(yr) < MIN_REAL:
        Xp, ctxp, yp = cadence_prior()
        print(f"  adding {len(yp)} cadence-prior windows (cold start)")
        X, ctx, y = X + Xp, ctx + ctxp, y + yp

    X = normalize(np.asarray(X, np.float32), mean, std).astype(np.float32)
    ctx = np.asarray(ctx, np.float32)
    y = np.asarray(y, np.float32)

    Xtr, Xva, ctr, cva, ytr, yva = train_test_split(X, ctx, y, test_size=0.2, random_state=42)
    model = build_model()
    model.fit(
        [Xtr, ctr], ytr, validation_data=([Xva, cva], yva), epochs=30, batch_size=64,
        callbacks=[tf.keras.callbacks.EarlyStopping(patience=5, restore_best_weights=True)],
    )
    mae = model.evaluate([Xva, cva], yva, verbose=0)[1]
    print(f"speed val MAE: {mae:.3f} m/s ({mae*3.6:.2f} km/h)")
    export(model, "speed.tflite")


if __name__ == "__main__":
    main()
