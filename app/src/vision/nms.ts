import { Box, iou } from './boxes';

/**
 * Non-maximum suppression (round 80). A detector emits many overlapping boxes around each
 * object; NMS keeps the highest-scoring box and drops others that overlap it beyond an IoU
 * threshold. Pure + testable; mirrored in training/vision/detect_ops.py. Returns the kept
 * indices into the input arrays, score-sorted.
 */
export function nms(boxes: Box[], scores: number[], iouThresh = 0.45, maxDet = 50): number[] {
  const order = scores
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.s - a.s)
    .map((o) => o.i);

  const kept: number[] = [];
  const removed = new Set<number>();
  for (const i of order) {
    if (removed.has(i)) continue;
    kept.push(i);
    if (kept.length >= maxDet) break;
    for (const j of order) {
      if (j === i || removed.has(j)) continue;
      if (iou(boxes[i], boxes[j]) > iouThresh) removed.add(j);
    }
  }
  return kept;
}

/**
 * Per-class NMS: suppression is applied independently within each class so two different
 * sign types can overlap without suppressing each other. Returns kept indices.
 */
export function multiClassNms(
  boxes: Box[],
  scores: number[],
  classes: number[],
  iouThresh = 0.45,
  maxDetPerClass = 20
): number[] {
  const byClass = new Map<number, number[]>();
  for (let i = 0; i < boxes.length; i++) {
    const c = classes[i];
    if (!byClass.has(c)) byClass.set(c, []);
    byClass.get(c)!.push(i);
  }
  const out: number[] = [];
  for (const [, idxs] of byClass) {
    const subBoxes = idxs.map((i) => boxes[i]);
    const subScores = idxs.map((i) => scores[i]);
    const keptLocal = nms(subBoxes, subScores, iouThresh, maxDetPerClass);
    for (const k of keptLocal) out.push(idxs[k]);
  }
  return out;
}
