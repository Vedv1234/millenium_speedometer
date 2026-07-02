import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../../assets/models/flow_model_meta.json';
import { FlowVector, medianFlow } from './flowField';
import { Flow } from './lucasKanade';
import { resolvedModelUri } from '../modelUris';

/**
 * On-device dense optical-flow wrapper (round 83). Loads flow.tflite (e.g. a RAFT-small export),
 * normalizes a frame pair, runs inference to a dense (u,v) field, and samples it on a grid into
 * flow vectors the visual-odometry math can consume. OPTIONAL: classical Lucas–Kanade is the
 * always-available baseline (visualOdometry.ts), so missing model → loaded=false and VO falls
 * back to LK. NOT imported by jest (pulls the native TFLite runtime).
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];

/** Pack two RGB frames into the model's [-1,1] normalized tensor (6 channels, frame-stacked). */
export function preprocessFramePair(rgb1: Uint8Array, rgb2: Uint8Array, width: number, height: number): Float32Array {
  const out = new Float32Array(INPUT * INPUT * 6);
  const sample = (rgb: Uint8Array, ox: number, oy: number, c: number) => {
    const sx = Math.min(width - 1, Math.floor((ox * width) / INPUT));
    const sy = Math.min(height - 1, Math.floor((oy * height) / INPUT));
    return (rgb[(sy * width + sx) * 3 + c] / 255 - NORM_MEAN[c]) / NORM_STD[c];
  };
  for (let oy = 0; oy < INPUT; oy++) {
    for (let ox = 0; ox < INPUT; ox++) {
      const base = (oy * INPUT + ox) * 6;
      for (let c = 0; c < 3; c++) {
        out[base + c] = sample(rgb1, ox, oy, c);
        out[base + 3 + c] = sample(rgb2, ox, oy, c);
      }
    }
  }
  return out;
}

export class FlowModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('flow') ?? (await assetUri(require('../../../assets/models/flow.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[flow] model load failed, using Lucas–Kanade baseline:', e);
      this.loaded = false;
    }
  }

  /** Dense flow → sampled flow vectors on a `grid`×`grid` lattice (input-resolution px). */
  sampleVectors(rgb1: Uint8Array, rgb2: Uint8Array, width: number, height: number, grid = 8): FlowVector[] {
    if (!this.model) return [];
    const input = preprocessFramePair(rgb1, rgb2, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    const flow = out[0]; // HWC, 2 channels
    const vecs: FlowVector[] = [];
    const step = Math.max(1, Math.floor(INPUT / grid));
    for (let y = step; y < INPUT - step; y += step) {
      for (let x = step; x < INPUT - step; x += step) {
        const i = (y * INPUT + x) * 2;
        vecs.push({ x: x / INPUT, y: y / INPUT, u: flow[i], v: flow[i + 1] });
      }
    }
    return vecs;
  }

  /** Dominant (median) flow across the sampled grid. */
  dominantFlow(rgb1: Uint8Array, rgb2: Uint8Array, width: number, height: number): Flow {
    return medianFlow(this.sampleVectors(rgb1, rgb2, width, height));
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
