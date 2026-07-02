import { Box, CenterBox, clip01 } from './boxes';
import { decodeAll, BoxVariances, DEFAULT_VARIANCES } from './decode';
import { multiClassNms } from './nms';

/**
 * Detection post-processing (round 80). Turns raw model tensors into a clean list of
 * {box, classIndex, score} detections. Two paths:
 *   - postprocessRaw:   raw SSD outputs (box deltas + per-class scores) -> decode + NMS.
 *   - parsePostprocessed: TFLite SSD with built-in NMS (boxes/classes/scores/count).
 * Plus letterbox map-back so boxes land in the original (un-resized) frame. Pure.
 */
export interface Detection {
  box: Box; // normalized [0,1] in the *original* frame after map-back
  classIndex: number;
  score: number;
}

export interface RawDetectOpts {
  scoreThresh: number;
  iouThresh: number;
  maxDet: number;
  variances?: BoxVariances;
  backgroundClass?: number; // class index to ignore (default 0 / none if <0)
}

const RAW_DEFAULTS: RawDetectOpts = { scoreThresh: 0.4, iouThresh: 0.45, maxDet: 25, backgroundClass: -1 };

/**
 * Decode raw SSD outputs. `classScores` is flat [numAnchors*numClasses] (already softmaxed
 * or sigmoided per class). Picks the best non-background class per anchor, thresholds, then
 * runs per-class NMS.
 */
export function postprocessRaw(
  anchors: CenterBox[],
  deltas: ArrayLike<number>,
  classScores: ArrayLike<number>,
  numClasses: number,
  opts: Partial<RawDetectOpts> = {}
): Detection[] {
  const o = { ...RAW_DEFAULTS, ...opts };
  const boxes = decodeAll(anchors, deltas, opts.variances ?? DEFAULT_VARIANCES);

  const candBoxes: Box[] = [];
  const candScores: number[] = [];
  const candClasses: number[] = [];
  for (let i = 0; i < anchors.length; i++) {
    let best = -1;
    let bestScore = 0;
    for (let c = 0; c < numClasses; c++) {
      if (c === o.backgroundClass) continue;
      const s = classScores[i * numClasses + c];
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    if (best >= 0 && bestScore >= o.scoreThresh) {
      candBoxes.push(clip01(boxes[i]));
      candScores.push(bestScore);
      candClasses.push(best);
    }
  }
  const kept = multiClassNms(candBoxes, candScores, candClasses, o.iouThresh, o.maxDet);
  return kept
    .map((i) => ({ box: candBoxes[i], classIndex: candClasses[i], score: candScores[i] }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Parse a TFLite SSD model that already does decode+NMS internally. `boxes` is
 * [maxDet*4] in (ymin,xmin,ymax,xmax) normalized order (TF Object Detection convention).
 */
export function parsePostprocessed(
  boxesYXYX: ArrayLike<number>,
  classes: ArrayLike<number>,
  scores: ArrayLike<number>,
  count: number,
  scoreThresh = 0.4
): Detection[] {
  const out: Detection[] = [];
  for (let i = 0; i < count; i++) {
    if (scores[i] < scoreThresh) continue;
    const b = i * 4;
    out.push({
      box: clip01({ x1: boxesYXYX[b + 1], y1: boxesYXYX[b], x2: boxesYXYX[b + 3], y2: boxesYXYX[b + 2] }),
      classIndex: Math.round(classes[i]),
      score: scores[i],
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

export interface LetterboxParams {
  scale: number; // applied to the original frame before padding
  padX: number; // pixels of left/right padding in the model input
  padY: number; // pixels of top/bottom padding
  inputSize: number; // square model input side (px)
  origWidth: number;
  origHeight: number;
}

/**
 * Compute letterbox parameters for resizing an origW×origH frame into a square inputSize
 * while preserving aspect ratio (the rest is padded).
 */
export function letterbox(origWidth: number, origHeight: number, inputSize: number): LetterboxParams {
  const scale = inputSize / Math.max(origWidth, origHeight);
  const padX = (inputSize - origWidth * scale) / 2;
  const padY = (inputSize - origHeight * scale) / 2;
  return { scale, padX, padY, inputSize, origWidth, origHeight };
}

/**
 * Map a box expressed in the (normalized) letterboxed model input back to normalized
 * coordinates of the original frame.
 */
export function mapToOriginal(box: Box, p: LetterboxParams): Box {
  const px = (n: number) => n * p.inputSize; // input-normalized -> input pixels
  const ox = (xpx: number) => (xpx - p.padX) / p.scale / p.origWidth;
  const oy = (ypx: number) => (ypx - p.padY) / p.scale / p.origHeight;
  return clip01({ x1: ox(px(box.x1)), y1: oy(px(box.y1)), x2: ox(px(box.x2)), y2: oy(px(box.y2)) });
}
