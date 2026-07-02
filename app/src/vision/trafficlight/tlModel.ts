import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../../assets/models/tl_model_meta.json';
import { normalizeImageNet } from '../seg/colorspace';
import { decodeTrafficLight, TLDecode } from './tlDecode';
import { resolvedModelUri } from '../modelUris';

/**
 * On-device traffic-light state classifier wrapper (round 86). Loads traffic_light.tflite,
 * resizes+normalizes a cropped light region (from the round-80 detector), runs inference, and
 * decodes the state + shape heads. NOT imported by jest (pulls the native TFLite runtime); the
 * pure HSV/bulb/state logic lives in hsvColor.ts/tlClassify.ts/etc. Missing model → loaded=false
 * and the hook falls back to the HSV classifier — "configure later, it just works".
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];

export function preprocessTlFrame(rgb: Uint8Array, width: number, height: number): Float32Array {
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

export class TrafficLightModel {
  private model: TensorflowModel | null = null;
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('traffic_light') ?? (await assetUri(require('../../../assets/models/traffic_light.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[traffic_light] model load failed, using HSV classifier:', e);
      this.loaded = false;
    }
  }

  classify(rgb: Uint8Array, width: number, height: number): TLDecode | null {
    if (!this.model) return null;
    const input = preprocessTlFrame(rgb, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    return decodeTrafficLight(out[0]);
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
