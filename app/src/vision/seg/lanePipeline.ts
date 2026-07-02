/**
 * Pure lane-extraction pipeline (round 81): argmax mask → lane-marking binary → morphological
 * cleanup → connected components → pick the two dominant blobs → split into left/right by
 * centroid → fit each as x=f(y) → lane-center offset, departure, and curvature. Pure and
 * testable end-to-end; the native hook just feeds it a mask. Coordinates are normalized [0,1].
 */
import { LabelMask, classBinary } from './mask';
import { open, close } from './morphology';
import { connectedComponents, componentStats, Component } from './connected';
import { fitPoly, laneCurvatureRadius } from './laneFit';
import { laneCenterOffset, departureScore, departureSide, LaneOffset, DepartureSide } from './laneGeometry';

export interface LaneResult {
  leftCoeffs: number[] | null;
  rightCoeffs: number[] | null;
  offset: LaneOffset | null;
  departure: number;
  side: DepartureSide;
  curvatureRadius: number | null;
}

const EMPTY: LaneResult = { leftCoeffs: null, rightCoeffs: null, offset: null, departure: 0, side: 'center', curvatureRadius: null };

function fitComponent(labels: Int32Array, w: number, h: number, label: number, degree: number): number[] | null {
  const ys: number[] = [];
  const xs: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (labels[y * w + x] === label) {
        ys.push(y / (h - 1 || 1));
        xs.push(x / (w - 1 || 1));
      }
    }
  }
  return fitPoly(ys, xs, degree);
}

export function extractLanes(mask: LabelMask, laneClass: number, degree = 2): LaneResult {
  const { width: w, height: h } = mask;
  if (w < 2 || h < 2) return EMPTY;
  const bin = close(open(classBinary(mask, laneClass), w, h), w, h);
  const lm = connectedComponents(bin, w, h, 8);
  if (lm.count === 0) return EMPTY;

  // The two largest components are taken to be the left and right lane markings.
  const stats = componentStats(lm).sort((a, b) => b.area - a.area);
  const top = stats.slice(0, 2);
  if (top.length < 2) return EMPTY;
  const [a, b]: Component[] = top[0].cx <= top[1].cx ? [top[0], top[1]] : [top[1], top[0]];

  const leftCoeffs = fitComponent(lm.labels, w, h, a.label, degree);
  const rightCoeffs = fitComponent(lm.labels, w, h, b.label, degree);
  if (!leftCoeffs || !rightCoeffs) return { ...EMPTY, leftCoeffs, rightCoeffs };

  const offset = laneCenterOffset(leftCoeffs, rightCoeffs, 1);
  return {
    leftCoeffs,
    rightCoeffs,
    offset,
    departure: departureScore(offset.offset),
    side: departureSide(offset.offset),
    curvatureRadius: laneCurvatureRadius(leftCoeffs, 1),
  };
}
