/**
 * Affine quantization helpers for int8/uint8 TFLite models (round 78). Quantized models
 * cut size and speed up inference but require the app to convert float inputs to integers
 * (and outputs back) using the model's per-tensor scale and zero-point. This mirrors
 * TFLite's `real = scale * (q - zeroPoint)`. Pure + testable.
 */
export type QuantType = 'int8' | 'uint8';

const RANGE: Record<QuantType, { min: number; max: number }> = {
  int8: { min: -128, max: 127 },
  uint8: { min: 0, max: 255 },
};

export function quantize(real: number, scale: number, zeroPoint: number, type: QuantType = 'int8'): number {
  const { min, max } = RANGE[type];
  const q = Math.round(real / (scale || 1) + zeroPoint);
  return Math.min(max, Math.max(min, q));
}

export function dequantize(q: number, scale: number, zeroPoint: number): number {
  return (q - zeroPoint) * scale;
}

export function quantizeArray(reals: ArrayLike<number>, scale: number, zeroPoint: number, type: QuantType = 'int8'): Int32Array {
  const out = new Int32Array(reals.length);
  for (let i = 0; i < reals.length; i++) out[i] = quantize(reals[i], scale, zeroPoint, type);
  return out;
}

/**
 * Derive symmetric int8 scale/zero-point from an observed value range — handy for
 * preparing a calibration set or sanity-checking exported model params.
 */
export function deriveQuantParams(min: number, max: number, type: QuantType = 'int8'): { scale: number; zeroPoint: number } {
  const { min: qMin, max: qMax } = RANGE[type];
  const span = max - min || 1;
  const scale = span / (qMax - qMin);
  const zeroPoint = Math.round(qMin - min / scale);
  return { scale, zeroPoint: Math.min(qMax, Math.max(qMin, zeroPoint)) };
}
