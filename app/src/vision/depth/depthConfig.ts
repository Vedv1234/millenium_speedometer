/**
 * Depth-model config (round 82), read from the shared depth_model_meta.json so the device and
 * the Python trainer agree on input size, normalization, scale reference, and range. Pure (no
 * native deps) → safe for jest.
 */
import meta from '../../../assets/models/depth_model_meta.json';

export const DEPTH_INPUT_SIZE: number = meta.input.size as number;
export const DEPTH_NORM_MEAN: number[] = meta.input.normalization.mean as number[];
export const DEPTH_NORM_STD: number[] = meta.input.normalization.std as number[];
export const DEPTH_OUTPUT_KIND: string = meta.output.kind as string;
export const DEPTH_MAX_RANGE_M: number = meta.max_range_m as number;
export const LANE_WIDTH_M: number = meta.scale.lane_width_m as number;
