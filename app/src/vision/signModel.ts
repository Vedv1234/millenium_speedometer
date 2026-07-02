import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../assets/models/sign_model_meta.json';
import { softmax } from './signPostprocess';
import { resolvedModelUri } from './modelUris';

/**
 * On-device traffic-sign / speed-limit classifier (round 79). Loads signs.tflite (bundled
 * fallback, or a newer file from Firebase) and runs RGB frames through it. The
 * preprocessing here — nearest resize to IMG_SIZE then ImageNet normalization — mirrors
 * training/vision/dataset.py::preprocess so the device sees inputs distributed like the
 * training set. Inference is optional: if the model isn't loaded the speedometer is
 * unaffected, exactly like the IMU models' Kalman fallback.
 *
 * This module is intentionally NOT imported by the jest suite (it pulls in the native
 * TFLite runtime); the pure logic it relies on lives in signPostprocess.ts / signLabels.ts.
 */
const SIZE = meta.input.size as number;
const MEAN = meta.input.normalization.mean as number[];
const STD = meta.input.normalization.std as number[];

/**
 * Resize an HxWx3 uint8 RGB buffer to [SIZE,SIZE,3] and ImageNet-normalize, returning a
 * flat Float32Array in NHWC order ready for the model. Nearest-neighbor resize matches the
 * Python trainer's dependency-free resize.
 */
export function preprocessFrame(rgb: Uint8Array, width: number, height: number): Float32Array {
  const out = new Float32Array(SIZE * SIZE * 3);
  for (let oy = 0; oy < SIZE; oy++) {
    const sy = Math.round((oy / (SIZE - 1)) * (height - 1));
    for (let ox = 0; ox < SIZE; ox++) {
      const sx = Math.round((ox / (SIZE - 1)) * (width - 1));
      const src = (sy * width + sx) * 3;
      const dst = (oy * SIZE + ox) * 3;
      for (let c = 0; c < 3; c++) {
        out[dst + c] = (rgb[src + c] / 255 - MEAN[c]) / STD[c];
      }
    }
  }
  return out;
}

export class SignModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('signs') ?? (await assetUri(require('../../assets/models/signs.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      // Vision is an optional enhancement; the speedometer keeps working without it.
      console.warn('[signs] model load failed, sign recognition disabled:', e);
      this.loaded = false;
    }
  }

  /** Classify a preprocessed frame -> class probabilities (softmaxed if needed). */
  classify(input: Float32Array): number[] | null {
    if (!this.model) return null;
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    const raw = Array.from(out[0]);
    // Models exported with a softmax head already sum to ~1; re-softmax otherwise.
    const sum = raw.reduce((a, b) => a + b, 0);
    return Math.abs(sum - 1) < 0.05 ? raw : softmax(raw);
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
