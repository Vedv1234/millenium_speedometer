#!/usr/bin/env bash
# One-command training bootstrap. Creates a venv, installs deps, trains both models,
# and verifies the exported TFLite files load. Run from anywhere:
#   bash training/run_local.sh
set -euo pipefail

cd "$(dirname "$0")"

# --- pick a TensorFlow-compatible Python (3.11 / 3.12 / 3.13; NOT 3.14) ---
PY=""
for cand in python3.12 python3.11 python3.13 python3; do
  if command -v "$cand" >/dev/null 2>&1; then
    ver="$($cand -c 'import sys;print("%d.%d"%sys.version_info[:2])')"
    case "$ver" in
      3.11|3.12|3.13) PY="$cand"; break ;;
    esac
  fi
done
if [ -z "$PY" ]; then
  echo "ERROR: need Python 3.11, 3.12, or 3.13 (TensorFlow has no 3.14 wheels yet)." >&2
  echo "Install one, e.g.:  brew install python@3.12" >&2
  exit 1
fi
echo "==> Using $($PY --version) ($PY)"

# --- venv + deps ---
if [ ! -d .venv ]; then
  echo "==> Creating .venv"
  "$PY" -m venv .venv
fi
# shellcheck disable=SC1091
source .venv/bin/activate
python -m pip install --upgrade pip >/dev/null
echo "==> Installing requirements (TensorFlow download can take a few minutes)"
pip install -r requirements.txt

# --- parity guard before training ---
echo "==> Train/serve parity test"
python tests/test_parity.py

# --- train both models (writes app/assets/models/*.tflite + model_meta.json) ---
echo "==> Training HAR classifier"
python train_har.py
echo "==> Training speed regressor"
python train_speed.py

# --- verify the exported models actually load ---
echo "==> Verifying exported TFLite models load"
python - <<'PY'
import tensorflow as tf, pathlib
# cwd is the training/ dir (the script cd's here), so models live one level up.
d = pathlib.Path.cwd() / ".." / "app" / "assets" / "models"
for name in ("har.tflite", "speed.tflite"):
    p = (d / name).resolve()
    interp = tf.lite.Interpreter(model_path=str(p))
    interp.allocate_tensors()
    ins = [t["shape"].tolist() for t in interp.get_input_details()]
    outs = [t["shape"].tolist() for t in interp.get_output_details()]
    print(f"  OK {name}: inputs={ins} outputs={outs} ({p.stat().st_size/1024:.0f} KiB)")
print("All models load. They are now bundled in app/assets/models/.")
PY

echo ""
echo "Done. Next:"
echo "  cd ../app && npm install && npx expo prebuild -p android && npx expo run:android"
echo "To push retrained models to Firebase later: see training/README.md (upload_model.py)."
