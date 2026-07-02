/**
 * Optical-flow model config (round 83), read from the shared flow_model_meta.json so the device
 * and the Python trainer agree on input size, normalization, and output kind. Pure (no native
 * deps) → safe for jest.
 */
import meta from '../../../assets/models/flow_model_meta.json';

export const FLOW_INPUT_SIZE: number = meta.input.size as number;
export const FLOW_NORM_MEAN: number[] = meta.input.normalization.mean as number[];
export const FLOW_NORM_STD: number[] = meta.input.normalization.std as number[];
export const FLOW_OUTPUT_KIND: string = meta.output.kind as string;
export const FLOW_MAX_FEATURES: number = meta.max_features as number;
