import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../../assets/models/scene_model_meta.json';
import { normalizeImageNet } from '../seg/colorspace';
import { decodeAllHeads, HeadResult } from './multiHead';
import { resolvedModelUri } from '../modelUris';

/**
 * On-device scene classifier wrapper (round 85). Loads scene.tflite, resizes+normalizes a road-
 * facing frame, runs inference, and decodes the concatenated logits into per-head results
 * (weather / time-of-day / road-surface). NOT imported by jest (pulls the native TFLite runtime);
 * the pure decode/assess logic lives in multiHead.ts/sceneAssess.ts. Missing model → loaded=false
 * and the hook falls back to the heuristic classifier — "configure later, it just works".
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];

export function preprocessSceneFrame(rgb: Uint8Array, width: number, height: number): Float32Array {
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

export class SceneModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('scene') ?? (await assetUri(require('../../../assets/models/scene.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[scene] model load failed, using heuristic scene classifier:', e);
      this.loaded = false;
    }
  }

  classify(rgb: Uint8Array, width: number, height: number): HeadResult[] | null {
    if (!this.model) return null;
    const input = preprocessSceneFrame(rgb, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    return decodeAllHeads(out[0]);
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
