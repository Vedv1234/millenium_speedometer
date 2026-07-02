/**
 * Segmentation class taxonomy (round 81), read from the shared seg_model_meta.json so the
 * device and the Python trainer agree on class indices. Pure (no native deps) → safe for jest.
 */
import meta from '../../../assets/models/seg_model_meta.json';

export const SEG_CLASSES: string[] = meta.classes as string[];
export const ROAD_CLASS: number = meta.road_class as number;
export const LANE_CLASS: number = meta.lane_class as number;
export const VEHICLE_CLASS: number = meta.vehicle_class as number;
export const SEG_INPUT_SIZE: number = meta.input.size as number;
export const SEG_NORM_MEAN: number[] = meta.input.normalization.mean as number[];
export const SEG_NORM_STD: number[] = meta.input.normalization.std as number[];

export function segClassName(index: number): string {
  return SEG_CLASSES[index] ?? `class_${index}`;
}
