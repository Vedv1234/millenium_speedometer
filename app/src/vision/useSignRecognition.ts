import { useEffect, useRef, useState, useCallback } from 'react';
import { SignModel, preprocessFrame } from './signModel';
import { TemporalVoter } from './signPostprocess';
import { SpeedLimitTracker } from './speedLimit';

/**
 * Wires the on-device sign classifier to the speed-limit tracker (round 79). Feed RGB
 * frames from a camera source (e.g. expo-camera's frame processor in the dev build) via
 * `processFrame`; the hook stabilizes detections with a temporal voter and exposes the
 * current posted limit. When `enabled` is false or the model/camera isn't available it
 * simply reports no limit — the speedometer is unaffected.
 *
 * Camera integration is the one remaining native wiring step (documented in the README):
 * pipe decoded frame bytes into `processFrame`. Everything downstream already works and is
 * unit-tested.
 */
export function useSignRecognition(enabled: boolean) {
  const modelRef = useRef<SignModel | null>(null);
  const voterRef = useRef(new TemporalVoter());
  const trackerRef = useRef(new SpeedLimitTracker());
  const [limit, setLimit] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setReady(false);
      setLimit(null);
      return;
    }
    const m = new SignModel();
    m.load().then(() => {
      if (!cancelled) {
        modelRef.current = m;
        setReady(m.loaded);
      }
    });
    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [enabled]);

  const processFrame = useCallback((rgb: Uint8Array, width: number, height: number) => {
    const m = modelRef.current;
    if (!m || !m.loaded) return;
    const probs = m.classify(preprocessFrame(rgb, width, height));
    if (!probs) return;
    const cls = voterRef.current.push(probs);
    const now = Date.now();
    const next = trackerRef.current.update(cls, now);
    setLimit(trackerRef.current.currentLimit(now) ?? next);
  }, []);

  return { limit, ready, processFrame };
}
