import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../assets/models/model_meta.json';
import { MODES, TransportMode } from '../types';
import { normalizeWindow } from './normalize';
import { classifyHeuristic } from './heuristicHar';

/**
 * Loads and runs the two on-device TFLite models. Models can come from either the
 * bundled assets (fallback, shipped from the training bootstrap) or a newer file
 * downloaded from Firebase (see firebase/modelSync.ts) — caller passes the URI.
 */
export class Models {
  private har: TensorflowModel | null = null;
  private speed: TensorflowModel | null = null;
  loaded = false;

  async load(harUri?: string, speedUri?: string): Promise<void> {
    try {
      const harSource =
        harUri ?? (await assetUri(require('../../assets/models/har.tflite')));
      const speedSource =
        speedUri ?? (await assetUri(require('../../assets/models/speed.tflite')));
      this.har = await loadTensorflowModel({ url: harSource });
      this.speed = await loadTensorflowModel({ url: speedSource });
      this.loaded = true;
    } catch (e) {
      // On-device inference is optional: the Kalman baseline keeps the speedometer alive.
      console.warn('[tflite] model load failed, falling back to Kalman only:', e);
      this.loaded = false;
    }
  }

  /**
   * Classify transport mode from a raw (un-normalized) [128*6] window. When the TFLite HAR
   * model isn't loaded, falls back to the physics-based heuristic classifier (round 77) so
   * the mode badge still works in local-only mode. `source` tells the caller which ran.
   */
  classifyMode(rawWindow: Float32Array): { mode: TransportMode; confidence: number; source: 'tflite' | 'heuristic' } | null {
    if (!this.har) {
      const h = classifyHeuristic(rawWindow);
      return { mode: h.mode, confidence: h.confidence, source: 'heuristic' };
    }
    const input = normalizeWindow(rawWindow);
    const out = this.har.runSync([input]) as unknown as Float32Array[];
    const probs = out[0];
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    return { mode: MODES[best] ?? 'still', confidence: probs[best], source: 'tflite' };
  }

  /** Estimate speed (m/s) from a raw window + context vector [7]. */
  estimateSpeed(rawWindow: Float32Array, context: Float32Array): number | null {
    if (!this.speed) return null;
    const input = normalizeWindow(rawWindow);
    const out = this.speed.runSync([input, context]) as unknown as Float32Array[];
    return Math.max(0, out[0][0]);
  }
}

export function buildSpeedContext(
  lastGpsSpeed: number,
  timeSinceGpsSec: number,
  mode: TransportMode
): Float32Array {
  const ctx = new Float32Array(meta.speed.context_input_shape[1]);
  ctx[0] = lastGpsSpeed;
  ctx[1] = timeSinceGpsSec;
  const idx = MODES.indexOf(mode);
  if (idx >= 0) ctx[2 + idx] = 1;
  return ctx;
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
