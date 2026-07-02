/**
 * Connected-components labeling for binary masks (round 81). Two-pass flood fill (BFS) over a
 * 0/1 mask, with per-component stats (area, bounding box, centroid). Used to separate the
 * left/right lane-marking blobs and to pull the dominant drivable region. Pure + testable.
 */
export interface Component {
  label: number;
  area: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
}

export interface LabeledMask {
  width: number;
  height: number;
  labels: Int32Array; // 0 = background, 1..count = component ids
  count: number;
}

/** Label connected foreground (==1) pixels. conn=4 (default) or 8. */
export function connectedComponents(m: Uint8Array, w: number, h: number, conn: 4 | 8 = 4): LabeledMask {
  const labels = new Int32Array(w * h);
  const offsets =
    conn === 8
      ? [-1, -w - 1, -w, -w + 1, 1, w + 1, w, w - 1]
      : [-1, 1, -w, w];
  const dirs =
    conn === 8
      ? [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let count = 0;
  const queue = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (m[i] !== 1 || labels[i] !== 0) continue;
    count++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    labels[i] = count;
    while (head < tail) {
      const p = queue[head++];
      const px = p % w;
      const py = (p / w) | 0;
      for (let d = 0; d < offsets.length; d++) {
        const nx = px + dirs[d][0];
        const ny = py + dirs[d][1];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const q = ny * w + nx;
        if (m[q] === 1 && labels[q] === 0) {
          labels[q] = count;
          queue[tail++] = q;
        }
      }
    }
  }
  return { width: w, height: h, labels, count };
}

/** Per-component area / bbox / centroid for a labeled mask. */
export function componentStats(lm: LabeledMask): Component[] {
  const { width: w, height: h, labels, count } = lm;
  const acc: Component[] = [];
  for (let k = 1; k <= count; k++) {
    acc.push({ label: k, area: 0, x1: w, y1: h, x2: -1, y2: -1, cx: 0, cy: 0 });
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = labels[y * w + x];
      if (k === 0) continue;
      const c = acc[k - 1];
      c.area++;
      c.cx += x;
      c.cy += y;
      if (x < c.x1) c.x1 = x;
      if (y < c.y1) c.y1 = y;
      if (x > c.x2) c.x2 = x;
      if (y > c.y2) c.y2 = y;
    }
  }
  for (const c of acc) {
    if (c.area > 0) {
      c.cx /= c.area;
      c.cy /= c.area;
    }
  }
  return acc;
}

/** Largest-area component, or null if the mask is empty. */
export function largestComponent(lm: LabeledMask): Component | null {
  const stats = componentStats(lm);
  let best: Component | null = null;
  for (const c of stats) if (!best || c.area > best.area) best = c;
  return best;
}
