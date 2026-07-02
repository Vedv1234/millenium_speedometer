"""Push the freshly trained models + meta to Cloud Storage at models/latest/*, where
the app's modelSync.ts picks them up. This closes the learning loop.

    GOOGLE_APPLICATION_CREDENTIALS=serviceAccount.json \
    FIREBASE_STORAGE_BUCKET=<project>.appspot.com python upload_model.py
"""
from __future__ import annotations
import os
from pathlib import Path
import firebase_admin
from firebase_admin import credentials, storage

from config import APP_MODELS_DIR

FILES = ["har.tflite", "speed.tflite", "model_meta.json"]


def _init() -> None:
    if firebase_admin._apps:
        return
    cred_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    bucket = os.environ.get("FIREBASE_STORAGE_BUCKET")
    if not cred_path or not bucket:
        raise SystemExit("Set GOOGLE_APPLICATION_CREDENTIALS and FIREBASE_STORAGE_BUCKET. See README.")
    firebase_admin.initialize_app(credentials.Certificate(cred_path), {"storageBucket": bucket})


def main() -> None:
    _init()
    bucket = storage.bucket()
    for f in FILES:
        src = APP_MODELS_DIR / f
        if not src.exists():
            raise SystemExit(f"missing {src} — run train_har.py and train_speed.py first")
        blob = bucket.blob(f"models/latest/{f}")
        blob.upload_from_filename(str(src))
        print(f"  ↑ models/latest/{f}")
    print("uploaded. App will pick up the new version on next launch (modelSync.ts).")


if __name__ == "__main__":
    main()
