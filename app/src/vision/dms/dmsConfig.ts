/**
 * DMS model config (round 84), read from the shared dms_model_meta.json so the device and the
 * Python trainer agree on input size, normalization, landmark count, and index layout. Pure (no
 * native deps) → safe for jest.
 */
import meta from '../../../assets/models/dms_model_meta.json';

export const DMS_INPUT_SIZE: number = meta.input.size as number;
export const DMS_NORM_MEAN: number[] = meta.input.normalization.mean as number[];
export const DMS_NORM_STD: number[] = meta.input.normalization.std as number[];
export const DMS_NUM_LANDMARKS: number = meta.output.num_landmarks as number;
export const DMS_INDICES = meta.indices as {
  leftEye: number[];
  rightEye: number[];
  mouth: number[];
  noseTip: number;
};
