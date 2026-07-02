import { useEffect, useRef, useState, useCallback } from 'react';
import { SignDetector } from './detectModel';
import { SignModel, preprocessFrame } from './signModel';
import { IoUTracker, primaryTrack, Track } from './tracker';
import { SpeedLimitTracker } from './speedLimit';
import { estimateApproach } from './approach';
import { roiCrop, cropRgb } from './roiCrop';
import { limitForIndex } from './signLabels';
import { Box } from './boxes';

/**
 * Full-frame road-sign pipeline (round 80): detect signs → track them across frames →
 * crop the primary (closest) track → classify it for the speed limit → feed the limit
 * tracker, gated by an "approaching" check so we act on signs we're driving toward. Feed
 * camera frames via `processFrame` (the documented native integration point). Exposes the
 * live tracks (for the bounding-box overlay) and the current posted limit.
 */
export function useRoadSignDetection(enabled: boolean) {
  const detectorRef = useRef<SignDetector | null>(null);
  const classifierRef = useRef<SignModel | null>(null);
  const trackerRef = useRef(new IoUTracker());
  const limitRef = useRef(new SpeedLimitTracker());
  const prevBoxRef = useRef<{ id: number; box: Box; t: number } | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [limit, setLimit] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setReady(false);
      setTracks([]);
      setLimit(null);
      return;
    }
    const det = new SignDetector();
    const clf = new SignModel();
    Promise.all([det.load(), clf.load()]).then(() => {
      if (cancelled) return;
      detectorRef.current = det;
      classifierRef.current = clf;
      setReady(det.loaded);
    });
    return () => {
      cancelled = true;
      detectorRef.current = null;
      classifierRef.current = null;
    };
  }, [enabled]);

  const processFrame = useCallback((rgb: Uint8Array, width: number, height: number) => {
    const det = detectorRef.current;
    if (!det || !det.loaded) return;
    const detections = det.detect(rgb, width, height);
    const live = trackerRef.current.update(detections);
    setTracks(live);

    const primary = primaryTrack(live);
    const now = Date.now();
    if (!primary) {
      setLimit(limitRef.current.currentLimit(now));
      return;
    }

    // Approach gating: only act when the sign is growing (we're driving toward it).
    const prev = prevBoxRef.current && prevBoxRef.current.id === primary.id ? prevBoxRef.current : null;
    const approach = estimateApproach(prev?.box ?? null, primary.box, prev ? (now - prev.t) / 1000 : 0);
    prevBoxRef.current = { id: primary.id, box: primary.box, t: now };

    // Crop the primary sign and classify it for the fine-grained limit.
    const clf = classifierRef.current;
    if (clf && clf.loaded) {
      const rect = roiCrop(primary.box, width, height);
      const crop = cropRgb(rgb, width, rect);
      const probs = clf.classify(preprocessFrame(crop.data, crop.width, crop.height));
      if (probs) {
        let best = 0;
        for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
        if (probs[best] >= 0.6 && (approach.approaching || approach.proximity > 0.2)) {
          limitRef.current.update(best, now);
        }
      }
    } else if (approach.approaching) {
      // No classifier loaded — fall back to the detector track's voted class if it carries one.
      const lim = limitForIndex(primary.classIndex);
      if (lim != null) limitRef.current.update(primary.classIndex, now);
    }
    setLimit(limitRef.current.currentLimit(now));
  }, []);

  return { tracks, limit, ready, processFrame };
}
