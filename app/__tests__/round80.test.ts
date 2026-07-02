import { Box, area, iou, toCorners, toCenter, clip01, blendBox, toPixels } from '../src/vision/boxes';
import { nms, multiClassNms } from '../src/vision/nms';
import { gridAnchors, generateAnchors } from '../src/vision/anchors';
import { decodeBox, decodeAll } from '../src/vision/decode';
import { postprocessRaw, parsePostprocessed, letterbox, mapToOriginal } from '../src/vision/detect';
import { IoUTracker, primaryTrack } from '../src/vision/tracker';
import { estimateApproach } from '../src/vision/approach';
import { roiCrop, cropRgb } from '../src/vision/roiCrop';

const B = (x1: number, y1: number, x2: number, y2: number): Box => ({ x1, y1, x2, y2 });

describe('box geometry', () => {
  it('area, iou, and corner/center round-trip', () => {
    expect(area(B(0, 0, 1, 1))).toBe(1);
    expect(iou(B(0, 0, 1, 1), B(0, 0, 0.5, 1))).toBeCloseTo(0.5, 6);
    expect(iou(B(0, 0, 1, 1), B(2, 2, 3, 3))).toBe(0);
    const c = toCenter(B(0.4, 0.3, 0.6, 0.7));
    expect(c).toEqual({ cx: 0.5, cy: 0.5, w: expect.closeTo(0.2, 6), h: expect.closeTo(0.4, 6) });
    expect(toCorners(c)).toEqual({ x1: closeTo(0.4), y1: closeTo(0.3), x2: closeTo(0.6), y2: closeTo(0.7) });
  });
  it('clip and pixel scaling and blend', () => {
    expect(clip01(B(-0.2, 0.5, 1.5, 0.8))).toEqual({ x1: 0, y1: 0.5, x2: 1, y2: 0.8 });
    expect(toPixels(B(0, 0, 0.5, 0.5), 100, 200)).toEqual({ x1: 0, y1: 0, x2: 50, y2: 100 });
    expect(blendBox(B(0, 0, 1, 1), B(1, 1, 2, 2), 0.5)).toEqual({ x1: 0.5, y1: 0.5, x2: 1.5, y2: 1.5 });
  });
});

const closeTo = (n: number) => expect.closeTo(n, 6) as unknown as number;

describe('nms', () => {
  it('suppresses overlapping lower-score boxes', () => {
    const boxes = [B(0, 0, 1, 1), B(0.05, 0.05, 1, 1), B(0.6, 0.6, 1.6, 1.6)];
    const kept = nms(boxes, [0.9, 0.8, 0.7], 0.5);
    expect(kept).toContain(0);
    expect(kept).not.toContain(1);
    expect(kept).toContain(2);
  });
  it('per-class nms keeps overlapping boxes of different classes', () => {
    const boxes = [B(0, 0, 1, 1), B(0.02, 0.02, 1, 1)];
    const kept = multiClassNms(boxes, [0.9, 0.85], [1, 2], 0.5);
    expect(kept.sort()).toEqual([0, 1]);
  });
});

describe('anchors + decode', () => {
  it('generates the right number of anchors', () => {
    expect(gridAnchors({ gridSize: 5, scale: 0.2, aspectRatios: [1, 2] })).toHaveLength(50);
    const layers = [
      { gridSize: 20, scale: 0.1, aspectRatios: [1, 0.75, 1.33] },
      { gridSize: 10, scale: 0.25, aspectRatios: [1, 0.75, 1.33] },
    ];
    expect(generateAnchors(layers)).toHaveLength(20 * 20 * 3 + 10 * 10 * 3);
  });
  it('zero delta decodes to the anchor box', () => {
    const box = decodeBox({ cx: 0.5, cy: 0.5, w: 0.2, h: 0.4 }, [0, 0, 0, 0]);
    expect(box.x1).toBeCloseTo(0.4, 6);
    expect(box.y2).toBeCloseTo(0.7, 6);
  });
  it('positive tx shifts the center right; decodeAll length matches', () => {
    const box = decodeBox({ cx: 0.5, cy: 0.5, w: 0.2, h: 0.2 }, [1, 0, 0, 0]);
    expect(toCenter(box).cx).toBeGreaterThan(0.5);
    const anchors = [{ cx: 0.5, cy: 0.5, w: 0.2, h: 0.2 }, { cx: 0.2, cy: 0.2, w: 0.1, h: 0.1 }];
    expect(decodeAll(anchors, [0, 0, 0, 0, 0, 0, 0, 0])).toHaveLength(2);
  });
});

describe('detection postprocess', () => {
  it('postprocessRaw decodes, thresholds, and NMSes', () => {
    const anchors = [
      { cx: 0.5, cy: 0.5, w: 0.2, h: 0.2 },
      { cx: 0.5, cy: 0.5, w: 0.2, h: 0.2 }, // duplicate -> NMS should drop one
      { cx: 0.1, cy: 0.1, w: 0.1, h: 0.1 }, // low score -> thresholded out
    ];
    const deltas = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    // 2 classes (0=bg, 1=sign): [bg, sign] per anchor
    const scores = [0.1, 0.9, 0.1, 0.85, 0.95, 0.05];
    const dets = postprocessRaw(anchors, deltas, scores, 2, { scoreThresh: 0.5, iouThresh: 0.5, backgroundClass: 0 });
    expect(dets).toHaveLength(1);
    expect(dets[0].classIndex).toBe(1);
  });
  it('parsePostprocessed reads yxyx boxes and thresholds', () => {
    const dets = parsePostprocessed([0.1, 0.2, 0.5, 0.6], [1], [0.8], 1, 0.4);
    expect(dets[0].box).toEqual({ x1: 0.2, y1: 0.1, x2: 0.6, y2: 0.5 });
    expect(parsePostprocessed([0, 0, 1, 1], [1], [0.2], 1, 0.4)).toHaveLength(0);
  });
  it('letterbox maps a centered box back to the original frame', () => {
    const lb = letterbox(640, 480, 320); // scale 0.5, padX 0, padY 40
    expect(lb.scale).toBeCloseTo(0.5, 6);
    expect(lb.padY).toBeCloseTo(40, 6);
    // a box covering the padded image center maps within [0,1] of the original
    const orig = mapToOriginal(B(0.25, 0.25, 0.75, 0.75), lb);
    expect(orig.x1).toBeGreaterThanOrEqual(0);
    expect(orig.x2).toBeLessThanOrEqual(1);
  });
});

describe('IoU tracker', () => {
  it('confirms a track after minHits and keeps a stable id', () => {
    const t = new IoUTracker({ minHits: 3, iouThresh: 0.3, maxAge: 5 });
    const det = { box: B(0.4, 0.4, 0.6, 0.6), classIndex: 1, score: 0.9 };
    expect(t.update([det])).toHaveLength(0); // hit 1, not confirmed
    t.update([{ ...det, box: B(0.41, 0.41, 0.61, 0.61) }]);
    const confirmed = t.update([{ ...det, box: B(0.42, 0.42, 0.62, 0.62) }]);
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0].id).toBe(1);
    expect(confirmed[0].hits).toBe(3);
  });
  it('ages out a disappeared track', () => {
    const t = new IoUTracker({ minHits: 1, maxAge: 2 });
    t.update([{ box: B(0, 0, 0.2, 0.2), classIndex: 1, score: 0.9 }]);
    t.update([]); // miss 1
    t.update([]); // miss 2
    expect(t.update([])).toHaveLength(0); // miss 3 > maxAge -> dropped
  });
  it('primaryTrack picks the largest box', () => {
    const small = { id: 1, box: B(0, 0, 0.1, 0.1), classIndex: 1, score: 0.9, hits: 3, age: 3, timeSinceUpdate: 0, confirmed: true };
    const big = { id: 2, box: B(0, 0, 0.5, 0.5), classIndex: 1, score: 0.9, hits: 3, age: 3, timeSinceUpdate: 0, confirmed: true };
    expect(primaryTrack([small, big])!.id).toBe(2);
    expect(primaryTrack([])).toBeNull();
  });
});

describe('approach + roi crop', () => {
  it('detects a growing box as approaching with a TTC', () => {
    const a = estimateApproach(B(0.45, 0.45, 0.55, 0.55), B(0.4, 0.4, 0.6, 0.6), 1);
    expect(a.approaching).toBe(true);
    expect(a.growthPerSec).toBeGreaterThan(0);
    expect(a.ttcSec).not.toBeNull();
    const none = estimateApproach(null, B(0.4, 0.4, 0.6, 0.6), 0);
    expect(none.approaching).toBe(false);
  });
  it('computes a padded, clamped crop rect and extracts pixels', () => {
    const rect = roiCrop(B(0.25, 0.25, 0.75, 0.75), 100, 100, 0.1);
    expect(rect.x).toBe(20);
    expect(rect.w).toBe(60);
    const rgb = new Uint8Array(100 * 100 * 3).fill(7);
    const crop = cropRgb(rgb, 100, { x: 0, y: 0, w: 2, h: 2 });
    expect(crop.data).toHaveLength(2 * 2 * 3);
    expect(crop.data[0]).toBe(7);
  });
});
