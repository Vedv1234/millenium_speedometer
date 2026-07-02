import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../../assets/models/seg_model_meta.json';
import { normalizeImageNet } from './colorspace';
import { ProbMap, LabelMask, softmaxChannels, argmaxMask, resizeNearest } from './mask';
import { resolvedModelUri } from '../modelUris';

/**
 * On-device semantic-segmentation wrapper (round 81). Loads lanes_seg.tflite, resizes+normalizes
 * a frame to the model input, runs inference, and returns a per-pixel class LabelMask resized
 * back to the requested output grid. NOT imported by jest (it pulls the native TFLite runtime);
 * the pure mask/lane logic lives in mask.ts/lanePipeline.ts/etc. If the model is missing the
 * wrapper stays `loaded=false` and segmentation silently no-ops — consistent with the rest of
 * the app's "configure later, it just works" design.
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];
const NUM_CLASSES = (meta.classes as string[]).length;

/** Nearest-neighbour resize a packed RGB frame to [INPUT,INPUT,3] then ImageNet-normalize. */
export function preprocessSegFrame(rgb: Uint8Array, width: number, height: number): Float32Array {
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

export class SegModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('lanes_seg') ?? (await assetUri(require('../../../assets/models/lanes_seg.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[lanes_seg] segmentation model load failed, lane assist disabled:', e);
      this.loaded = false;
    }
  }

  /** Run segmentation; returns a class LabelMask at [outW,outH] (defaults to model grid). */
  segment(rgb: Uint8Array, width: number, height: number, outW = width, outH = height): LabelMask | null {
    if (!this.model) return null;
    const input = preprocessSegFrame(rgb, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    const logits: ProbMap = { width: INPUT, height: INPUT, channels: NUM_CLASSES, data: out[0] };
    const labels = argmaxMask(softmaxChannels(logits));
    return resizeNearest(labels, outW, outH);
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
