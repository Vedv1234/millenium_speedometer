import meta from '../../assets/models/model_meta.json';

/**
 * Per-channel normalization shared with the Python trainer (training/model_meta.py).
 * Train/serve skew is the #1 correctness risk, so these constants come from the SAME
 * model_meta.json that ships next to the .tflite files.
 */
const MEAN = meta.normalization.mean as number[];
const STD = meta.normalization.std as number[];
export const CHANNELS = meta.sampling.channels.length; // 6
export const WINDOW_SIZE = meta.sampling.window_size; // 128
export const SAMPLE_RATE_HZ = meta.sampling.sample_rate_hz; // 50

/** Normalize a flattened [WINDOW_SIZE*CHANNELS] window in place-safe fashion. */
export function normalizeWindow(flat: Float32Array): Float32Array {
  const out = new Float32Array(flat.length);
  for (let i = 0; i < flat.length; i++) {
    const c = i % CHANNELS;
    const std = STD[c] || 1;
    out[i] = (flat[i] - MEAN[c]) / std;
  }
  return out;
}
