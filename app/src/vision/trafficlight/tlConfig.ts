/**
 * Traffic-light taxonomy (round 86), read from the shared tl_model_meta.json so the device and
 * the Python trainer agree on state/shape classes and concatenated-logit offsets. Pure → jest-safe.
 */
import meta from '../../../assets/models/tl_model_meta.json';

export interface TLHead {
  name: string;
  classes: string[];
}

export const TL_HEADS: TLHead[] = meta.heads as TLHead[];
export const TL_INPUT_SIZE: number = meta.input.size as number;
export const TL_NORM_MEAN: number[] = meta.input.normalization.mean as number[];
export const TL_NORM_STD: number[] = meta.input.normalization.std as number[];

export const TL_STATES = (TL_HEADS.find((h) => h.name === 'state')?.classes ?? []) as string[];
export const TL_SHAPES = (TL_HEADS.find((h) => h.name === 'shape')?.classes ?? []) as string[];

export type TLState = 'red' | 'amber' | 'green' | 'off';

export function tlHeadOffsets(heads: TLHead[] = TL_HEADS): number[] {
  const offsets: number[] = [];
  let acc = 0;
  for (const h of heads) {
    offsets.push(acc);
    acc += h.classes.length;
  }
  return offsets;
}
