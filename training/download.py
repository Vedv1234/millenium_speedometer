"""Pull uploaded session recordings from Firebase Cloud Storage into data/ for training.

Requires a service-account key (see training/README.md). Reads everything under
recordings/ in the default bucket. Safe no-op messaging if creds are absent.

    GOOGLE_APPLICATION_CREDENTIALS=serviceAccount.json python download.py
"""
from __future__ import annotations
import os
from pathlib import Path
import firebase_admin
from firebase_admin import credentials, storage

from config import DATA_DIR


def _init() -> None:
    if firebase_admin._apps:
        return
    bucket = os.environ.get("FIREBASE_STORAGE_BUCKET")
    cred_path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    if not cred_path or not Path(cred_path).exists():
        raise SystemExit(
            "Set GOOGLE_APPLICATION_CREDENTIALS to your service-account JSON. See README."
        )
    if not bucket:
        raise SystemExit("Set FIREBASE_STORAGE_BUCKET=<project>.appspot.com")
    firebase_admin.initialize_app(credentials.Certificate(cred_path), {"storageBucket": bucket})


def main() -> None:
    _init()
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    bucket = storage.bucket()
    n = 0
    for blob in bucket.list_blobs(prefix="recordings/"):
        if not blob.name.endswith(".json"):
            continue
        dest = DATA_DIR / Path(blob.name).name
        blob.download_to_filename(dest)
        n += 1
        print(f"  ↓ {blob.name}")
    print(f"downloaded {n} session(s) to {DATA_DIR}")


if __name__ == "__main__":
    main()
