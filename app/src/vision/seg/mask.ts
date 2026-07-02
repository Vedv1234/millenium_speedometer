/**
 * Semantic-segmentation mask core (round 81). A LabelMask holds one class index per pixel;
 * a ProbMap holds per-class scores/probabilities in HWC layout (index (y*w+x)*C + c). These
 * are the foundation for lane-assist post-processing and are pure + testable. Mirrored in
 * training/vision/seg_ops.py so the device and the trainer agree on softmax/argmax/resize.
 */
export interface LabelMask {
  width: number;
  height: number;
  data: Uint8Array; // class index per pixel, row-major
}

export interface ProbMap {
  width: number;
  height: number;
  channels: number;
  data: Float32Array; // HWC: (y*width + x)*channels + c
}

/** Per-pixel softmax over the channel axis (turns raw logits into probabilities). */
export function softmaxChannels(logits: ProbMap): ProbMap {
  const { width, height, channels, data } = logits;
  const out = new Float32Array(data.length);
  const n = width * height;
  for (let p = 0; p < n; p++) {
    const base = p * channels;
    let max = -Infinity;
    for (let c = 0; c < channels; c++) if (data[base + c] > max) max = data[base + c];
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      const e = Math.exp(data[base + c] - max);
      out[base + c] = e;
      sum += e;
    }
    if (sum > 0) for (let c = 0; c < channels; c++) out[base + c] /= sum;
  }
  return { width, height, channels, data: out };
}

/** Argmax over channels → a LabelMask of class indices. */
export function argmaxMask(p: ProbMap): LabelMask {
  const { width, height, channels, data } = p;
  const n = width * height;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const base = i * channels;
    let best = 0;
    let bestV = data[base];
    for (let c = 1; c < channels; c++) {
      if (data[base + c] > bestV) {
        bestV = data[base + c];
        best = c;
      }
    }
    out[i] = best;
  }
  return { width, height, data: out };
}

/** Pull a single class channel out as a width*height probability array. */
export function classProbMap(p: ProbMap, c: number): Float32Array {
  const n = p.width * p.height;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = p.data[i * p.channels + c];
  return out;
}

/** Nearest-neighbour resize of a label mask (model grid → frame grid). */
export function resizeNearest(m: LabelMask, outW: number, outH: number): LabelMask {
  const out = new Uint8Array(outW * outH);
  for (let y = 0; y < outH; y++) {
    const sy = Math.min(m.height - 1, Math.floor((y * m.height) / outH));
    for (let x = 0; x < outW; x++) {
      const sx = Math.min(m.width - 1, Math.floor((x * m.width) / outW));
      out[y * outW + x] = m.data[sy * m.width + sx];
    }
  }
  return { width: outW, height: outH, data: out };
}

/** Count pixels assigned to a given class. */
export function countClass(m: LabelMask, c: number): number {
  let n = 0;
  for (let i = 0; i < m.data.length; i++) if (m.data[i] === c) n++;
  return n;
}

/** Binary 0/1 mask for one class (row-major, width*height). */
export function classBinary(m: LabelMask, c: number): Uint8Array {
  const out = new Uint8Array(m.data.length);
  for (let i = 0; i < m.data.length; i++) out[i] = m.data[i] === c ? 1 : 0;
  return out;
}
