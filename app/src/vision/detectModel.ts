import { loadTensorflowModel, TensorflowModel } from 'react-native-fast-tflite';
import { Asset } from 'expo-asset';
import meta from '../../assets/models/det_model_meta.json';
import { generateAnchors } from './anchors';
import { CenterBox } from './boxes';
import {
  Detection, postprocessRaw, parsePostprocessed, letterbox, mapToOriginal, LetterboxParams,
} from './detect';
import { resolvedModelUri } from './modelUris';

/**
 * On-device sign DETECTOR wrapper (round 80). Loads signs_det.tflite, letterbox-preprocesses
 * a frame, runs inference, and post-processes the raw SSD outputs (decode + NMS using the
 * shared anchors) into normalized detections mapped back to the original frame. Optional:
 * if the model isn't present, detection silently yields nothing. NOT imported by jest (it
 * pulls the native TFLite runtime); the pure pipeline lives in detect.ts/anchors/etc.
 */
const INPUT = meta.input.size as number;
const NORM_MEAN = meta.input.normalization.mean as number[];
const NORM_STD = meta.input.normalization.std as number[];
const ANCHORS: CenterBox[] = generateAnchors(meta.anchors as any[]);
const SCORE_THRESH = meta.score_thresh as number;
const IOU_THRESH = meta.iou_thresh as number;
const OUTPUT_MODE = meta.output_mode as 'raw' | 'postprocessed';

/** Letterbox an HxWx3 uint8 RGB frame into [INPUT,INPUT,3] normalized float (NHWC). */
export function preprocessDetFrame(rgb: Uint8Array, width: number, height: number): { input: Float32Array; lb: LetterboxParams } {
  const lb = letterbox(width, height, INPUT);
  const input = new Float32Array(INPUT * INPUT * 3);
  // Fill with the normalized "gray" pad value, then paint the scaled image into place.
  for (let oy = 0; oy < INPUT; oy++) {
    for (let ox = 0; ox < INPUT; ox++) {
      const sx = (ox - lb.padX) / lb.scale;
      const sy = (oy - lb.padY) / lb.scale;
      const dst = (oy * INPUT + ox) * 3;
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue; // padding stays 0
      const src = (Math.round(sy) * width + Math.round(sx)) * 3;
      for (let c = 0; c < 3; c++) input[dst + c] = (rgb[src + c] - NORM_MEAN[c]) / NORM_STD[c];
    }
  }
  return { input, lb };
}

export class SignDetector {
  private model: TensorflowModel | null = null;
  private numClasses = (meta.classes as string[]).length + 1; // + background
  loaded = false;

  async load(uri?: string): Promise<void> {
    try {
      const source = uri ?? resolvedModelUri('signs_det') ?? (await assetUri(require('../../assets/models/signs_det.tflite')));
      this.model = await loadTensorflowModel({ url: source });
      this.loaded = true;
    } catch (e) {
      console.warn('[signs_det] detector load failed, detection disabled:', e);
      this.loaded = false;
    }
  }

  /** Detect signs in a frame; returns detections in original-frame normalized coords. */
  detect(rgb: Uint8Array, width: number, height: number): Detection[] {
    if (!this.model) return [];
    const { input, lb } = preprocessDetFrame(rgb, width, height);
    const out = this.model.runSync([input]) as unknown as Float32Array[];
    let dets: Detection[];
    if (OUTPUT_MODE === 'postprocessed') {
      // out = [boxes(yxyx), classes, scores, count]
      dets = parsePostprocessed(out[0], out[1], out[2], Math.round(out[3][0]), SCORE_THRESH);
    } else {
      // out = [deltas(numAnchors*4), classScores(numAnchors*numClasses)]
      dets = postprocessRaw(ANCHORS, out[0], out[1], this.numClasses, {
        scoreThresh: SCORE_THRESH,
        iouThresh: IOU_THRESH,
        backgroundClass: 0,
      });
    }
    return dets.map((d) => ({ ...d, box: mapToOriginal(d.box, lb) }));
  }
}

async function assetUri(moduleId: number): Promise<string> {
  const asset = Asset.fromModule(moduleId);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
