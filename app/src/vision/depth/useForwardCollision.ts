import { useEffect, useRef, useState, useCallback } from 'react';
import { Box } from '../boxes';
import { DepthModel } from './depthModel';
import { DepthEma } from './depthTemporal';
import { MetricScaleEstimator, scaleByKnownObject } from './scaleCalib';
import { leadVehicleDistanceM } from './leadVehicle';
import { timeToCollision, evaluateFollowing, FollowingVerdict } from './collision';
import { freeSpaceAheadM } from './freeSpace';
import { applyScale } from './depthMap';
import { DEPTH_MAX_RANGE_M } from './depthConfig';

export interface ForwardCollisionState {
  distanceM: number | null; // metric lead distance, once scale is calibrated
  ttcSec: number | null; // time-to-collision
  following: FollowingVerdict;
  freeAheadM: number; // free distance straight ahead
  scaleReady: boolean;
  ready: boolean;
}

const IDLE: ForwardCollisionState = {
  distanceM: null,
  ttcSec: null,
  following: { seconds: Infinity, tier: 'unknown', safeGap: 0, brakingDistance: 0 },
  freeAheadM: DEPTH_MAX_RANGE_M,
  scaleReady: false,
  ready: false,
};

/**
 * Forward-collision / following-distance hook (round 82): camera frame → monocular depth →
 * temporal smoothing → metric scale → lead-vehicle distance (using the round-80 detection box),
 * time-to-collision from the closing rate, the 2-second-rule verdict, and a detector-free
 * free-space scan. Feed frames + the primary vehicle box + own speed via `processFrame`. Metric
 * distances appear once `calibrate()` has been given a known reference. No-ops until the model
 * loads — the documented native integration point, same pattern as rounds 79–81.
 */
export function useForwardCollision(enabled: boolean) {
  const modelRef = useRef<DepthModel | null>(null);
  const emaRef = useRef(new DepthEma(0.4));
  const scaleRef = useRef(new MetricScaleEstimator(0.2));
  const prevRef = useRef<{ dist: number; t: number } | null>(null);
  const [state, setState] = useState<ForwardCollisionState>(IDLE);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setState(IDLE);
      emaRef.current.reset();
      scaleRef.current.reset();
      prevRef.current = null;
      return;
    }
    const m = new DepthModel();
    m.load().then(() => {
      if (cancelled) return;
      modelRef.current = m;
      setState((s) => ({ ...s, ready: m.loaded }));
    });
    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [enabled]);

  /** Provide a known reference: the relative depth observed at a point known to be `knownMeters` away. */
  const calibrate = useCallback((relativeDepth: number, knownMeters: number) => {
    scaleRef.current.update(scaleByKnownObject(relativeDepth, knownMeters));
  }, []);

  const processFrame = useCallback((rgb: Uint8Array, width: number, height: number, leadBox: Box | null, speedMps: number) => {
    const m = modelRef.current;
    if (!m || !m.loaded) return;
    const depth = m.estimate(rgb, width, height, width, height);
    if (!depth) return;
    const smooth = emaRef.current.update(depth);
    const scale = scaleRef.current.value;
    const scaleReady = scaleRef.current.ready;
    const metric = scaleReady ? applyScale(smooth, scale) : smooth;

    // Prefer a detected lead-vehicle box; otherwise fall back to the detection-free free-space
    // distance straight ahead (monocular FCW still works without a vehicle detector).
    const freeAheadM = scaleReady ? freeSpaceAheadM(metric, DEPTH_MAX_RANGE_M) : DEPTH_MAX_RANGE_M;
    const boxDist = leadBox ? leadVehicleDistanceM(smooth, leadBox, scale) : null;
    const distanceM = boxDist != null ? boxDist : scaleReady && freeAheadM < DEPTH_MAX_RANGE_M ? freeAheadM : null;

    // Closing rate from the change in distance → TTC.
    const now = Date.now();
    let ttcSec: number | null = null;
    if (distanceM != null && prevRef.current) {
      const dt = (now - prevRef.current.t) / 1000;
      if (dt > 0) {
        const closing = (prevRef.current.dist - distanceM) / dt;
        ttcSec = timeToCollision(distanceM, closing);
      }
    }
    if (distanceM != null) prevRef.current = { dist: distanceM, t: now };

    const following = evaluateFollowing(scaleReady ? distanceM : null, speedMps);

    setState({ distanceM: scaleReady ? distanceM : null, ttcSec, following, freeAheadM, scaleReady, ready: true });
  }, []);

  return { ...state, processFrame, calibrate };
}
