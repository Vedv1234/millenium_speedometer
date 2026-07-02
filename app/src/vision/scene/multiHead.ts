/**
 * Multi-head softmax & decoding (round 85). The scene model emits one concatenated logits vector;
 * this splits it per head, softmaxes each, and picks the argmax class. Pure + testable; mirrored
 * in training/vision/scene_ops.py.
 */
import { SceneHead, SCENE_HEADS, headOffsets } from './sceneLabels';

export interface HeadResult {
  name: string;
  classIndex: number;
  label: string;
  confidence: number;
  probs: number[];
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return sum > 0 ? exps.map((e) => e / sum) : logits.map(() => 1 / logits.length);
}

/** Softmax a single head's slice and return the argmax label + probabilities. */
export function decodeHead(head: SceneHead, logits: ArrayLike<number>, offset: number): HeadResult {
  const slice: number[] = [];
  for (let i = 0; i < head.classes.length; i++) slice.push(logits[offset + i]);
  const probs = softmax(slice);
  let best = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
  return { name: head.name, classIndex: best, label: head.classes[best], confidence: probs[best], probs };
}

/** Decode all heads from a concatenated logits vector. */
export function decodeAllHeads(logits: ArrayLike<number>, heads: SceneHead[] = SCENE_HEADS): HeadResult[] {
  const offsets = headOffsets(heads);
  return heads.map((h, i) => decodeHead(h, logits, offsets[i]));
}
