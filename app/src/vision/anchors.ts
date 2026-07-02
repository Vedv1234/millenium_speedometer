import { CenterBox } from './boxes';

/**
 * SSD-style prior/anchor box generation (round 80). A single-shot detector predicts box
 * offsets relative to a fixed grid of prior boxes at multiple scales and aspect ratios.
 * The exact same anchors must be generated on-device and at training time, so this is pure
 * and mirrored in training/vision/detect_ops.py. Coordinates are normalized [0,1].
 */
export interface AnchorLayer {
  gridSize: number; // feature-map is gridSize x gridSize
  scale: number; // base box side as a fraction of the image
  aspectRatios: number[]; // e.g. [1, 2, 0.5]
}

/** Generate center-form anchors for one feature-map layer. */
export function gridAnchors(layer: AnchorLayer): CenterBox[] {
  const out: CenterBox[] = [];
  const { gridSize, scale, aspectRatios } = layer;
  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const cx = (gx + 0.5) / gridSize;
      const cy = (gy + 0.5) / gridSize;
      for (const ar of aspectRatios) {
        const w = scale * Math.sqrt(ar);
        const h = scale / Math.sqrt(ar);
        out.push({ cx, cy, w, h });
      }
    }
  }
  return out;
}

/** Concatenate anchors across all detector layers, preserving order (matches the model). */
export function generateAnchors(layers: AnchorLayer[]): CenterBox[] {
  return layers.flatMap(gridAnchors);
}
