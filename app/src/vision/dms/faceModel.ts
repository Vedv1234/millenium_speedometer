import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../../assets/models/dms_model_meta.json';
import { FaceLandmarks } from './landmarks';
import { landmarksFromFlat } from './parseLandmarks';
import { resolvedModelUri } from '../modelUris';

/**
 * On-device face-landmark wrapper (round 84). Loads face_landmarks.tflite, resizes+normalizes a
 * (front-camera, pre-cropped face) frame, runs inference, and assembles the FaceLandmarks struct.
 * NOT imported by jest (pulls the native TFLite runtime); the pure DMS math lives in eyeAspectRatio
 * /perclos/headPose/etc. Missing model → loaded=false and driver monitoring no-ops, consistent
 * with the app's "configure later, it just works" design.
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];

export function preprocessFaceFrame(rgb: Uint8Array, width: number, height: number): Float32Array {
  const out = new Float32Array(INPUT * INPUT * 3);
  for (let oy = 0; oy < INPUT; oy++) {
    const sy = Math.min(height - 1, Math.floor((oy * height) / INPUT));
    for (let ox = 0; ox < INPUT; ox++) {
      const sx = Math.min(width - 1, Math.floor((ox * width) / INPUT));
      const d = (oy * INPUT + ox) * 3;
      const s = (sy * width + sx) * 3;
      for (let c = 0; c < 3; c++) out[d + c] = (rgb[s + c] / 255 - NORM_MEAN[c]) / NORM_STD[c];
    }
  }
  return out;
}

export class FaceModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('face_landmarks') ?? (await assetUri(require('../../../assets/models/face_landmarks.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[dms] face-landmark model load failed, driver monitoring disabled:', e);
      this.loaded = false;
    }
  }

  /** Detect landmarks in a face crop; returns frame-pixel landmarks (or null if no model). */
  landmarks(rgb: Uint8Array, width: number, height: number): FaceLandmarks | null {
    if (!this.model) return null;
    const input = preprocessFaceFrame(rgb, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    return landmarksFromFlat(out[0], width, height);
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
