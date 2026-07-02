/**
 * Model-output decode for the traffic-light classifier (round 86). Splits the concatenated logits
 * into the state + shape heads, softmaxes each, and returns the argmax labels. Pure + testable;
 * mirrors the multi-head pattern from round 85.
 */
import { TL_HEADS, TLHead, tlHeadOffsets, TLState } from './tlConfig';

export interface TLDecode {
  state: TLState;
  stateConfidence: number;
  shape: string;
  shapeConfidence: number;
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return sum > 0 ? exps.map((e) => e / sum) : logits.map(() => 1 / logits.length);
}

function decodeHead(head: TLHead, logits: ArrayLike<number>, offset: number): { label: string; confidence: number } {
  const slice: number[] = [];
  for (let i = 0; i < head.classes.length; i++) slice.push(logits[offset + i]);
  const probs = softmax(slice);
  let best = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
  return { label: head.classes[best], confidence: probs[best] };
}

export function decodeTrafficLight(logits: ArrayLike<number>, heads: TLHead[] = TL_HEADS): TLDecode {
  const offsets = tlHeadOffsets(heads);
  const stateHeadIdx = heads.findIndex((h) => h.name === 'state');
  const shapeHeadIdx = heads.findIndex((h) => h.name === 'shape');
  const s = decodeHead(heads[stateHeadIdx], logits, offsets[stateHeadIdx]);
  const sh = shapeHeadIdx >= 0 ? decodeHead(heads[shapeHeadIdx], logits, offsets[shapeHeadIdx]) : { label: 'circle', confidence: 1 };
  return { state: s.label as TLState, stateConfidence: s.confidence, shape: sh.label, shapeConfidence: sh.confidence };
}
