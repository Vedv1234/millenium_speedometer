/**
 * Scene taxonomy (round 85), read from the shared scene_model_meta.json so the device and the
 * Python trainer agree on heads, class order, and concatenated-logit offsets. Pure → safe for jest.
 */
import meta from '../../../assets/models/scene_model_meta.json';

export interface SceneHead {
  name: string;
  classes: string[];
}

export const SCENE_HEADS: SceneHead[] = meta.heads as SceneHead[];
export const SCENE_INPUT_SIZE: number = meta.input.size as number;
export const SCENE_NORM_MEAN: number[] = meta.input.normalization.mean as number[];
export const SCENE_NORM_STD: number[] = meta.input.normalization.std as number[];

/** Offset of each head within the concatenated logits vector. */
export function headOffsets(heads: SceneHead[] = SCENE_HEADS): number[] {
  const offsets: number[] = [];
  let acc = 0;
  for (const h of heads) {
    offsets.push(acc);
    acc += h.classes.length;
  }
  return offsets;
}

export const SCENE_TOTAL_CLASSES = SCENE_HEADS.reduce((n, h) => n + h.classes.length, 0);
