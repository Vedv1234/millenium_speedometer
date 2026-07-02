import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../../assets/models/depth_model_meta.json';
import { normalizeImageNet } from '../seg/colorspace';
import { DepthMap, disparityToDepth, resizeNearest } from './depthMap';
import { resolvedModelUri } from '../modelUris';

/**
 * On-device monocular-depth wrapper (round 82). Loads depth.tflite, resizes+normalizes a frame,
 * runs inference to a relative inverse-depth (disparity) grid, converts to depth, and resizes
 * back to the frame. NOT imported by jest (it pulls the native TFLite runtime); the pure depth
 * math lives in depthMap.ts/collision.ts/etc. Missing model → loaded=false, depth no-ops,
 * consistent with the app's "configure later, it just works" design.
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];
const OUTPUT_KIND = meta.output.kind as string;

/** Nearest-resize a packed RGB frame to [INPUT,INPUT,3] then ImageNet-normalize. */
export function preprocessDepthFrame(rgb: Uint8Array, width: number, height: number): Float32Array {
  const resized = new Uint8Array(INPUT * INPUT * 3);
  for (let oy = 0; oy < INPUT; oy++) {
    const sy = Math.min(height - 1, Math.floor((oy * height) / INPUT));
    for (let ox = 0; ox < INPUT; ox++) {
      const sx = Math.min(width - 1, Math.floor((ox * width) / INPUT));
      const d = (oy * INPUT + ox) * 3;
      const s = (sy * width + sx) * 3;
      resized[d] = rgb[s];
      resized[d + 1] = rgb[s + 1];
      resized[d + 2] = rgb[s + 2];
    }
  }
  return normalizeImageNet(resized, NORM_MEAN, NORM_STD);
}

export class DepthModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('depth') ?? (await assetUri(require('../../../assets/models/depth.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[depth] model load failed, forward-collision disabled:', e);
      this.loaded = false;
    }
  }

  /** Run depth; returns a depth map (smaller=closer) resized to the requested grid. */
  estimate(rgb: Uint8Array, width: number, height: number, outW = width, outH = height): DepthMap | null {
    if (!this.model) return null;
    const input = preprocessDepthFrame(rgb, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    let depth: DepthMap = { width: INPUT, height: INPUT, data: out[0] };
    if (OUTPUT_KIND === 'inverse_depth' || OUTPUT_KIND === 'disparity') depth = disparityToDepth(depth);
    return resizeNearest(depth, outW, outH);
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
