import { useEffect, useRef, useState, useCallback } from 'react';
import { SegModel } from './segModel';
import { MaskEma } from './maskTemporal';
import { extractLanes, LaneResult } from './lanePipeline';
import { drivableRatio, clearAheadFraction } from './drivable';
import { LabelMask } from './mask';
import { ROAD_CLASS, LANE_CLASS } from './segLabels';

export interface LaneAssistState {
  lanes: LaneResult | null;
  drivable: number; // fraction of frame that's road
  clearAhead: number; // fraction of height clear straight ahead
  mask: LabelMask | null; // for the overlay
  departing: boolean;
}

const IDLE: LaneAssistState = { lanes: null, drivable: 0, clearAhead: 0, mask: null, departing: false };

/**
 * Lane-assist pipeline hook (round 81): camera frame → segmentation model → temporal-smoothed
 * mask → lane fit / departure + drivable-area metrics. Feed frames via `processFrame` (the
 * documented native integration point, same pattern as round 79/80). Runs at the model grid
 * for the heavy work and exposes everything the LaneOverlay needs. No-ops until the model loads.
 */
export function useLaneAssist(enabled: boolean, departureThreshold = 0.6) {
  const modelRef = useRef<SegModel | null>(null);
  const emaRef = useRef(new MaskEma(0.4));
  const [state, setState] = useState<LaneAssistState>(IDLE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setReady(false);
      setState(IDLE);
      emaRef.current.reset();
      return;
    }
    const m = new SegModel();
    m.load().then(() => {
      if (cancelled) return;
      modelRef.current = m;
      setReady(m.loaded);
    });
    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [enabled]);

  const processFrame = useCallback(
    (rgb: Uint8Array, width: number, height: number) => {
      const m = modelRef.current;
      if (!m || !m.loaded) return;
      const mask = m.segment(rgb, width, height, width, height);
      if (!mask) return;
      const lanes = extractLanes(mask, LANE_CLASS);
      const drivable = drivableRatio(mask, ROAD_CLASS);
      const clear = clearAheadFraction(mask, ROAD_CLASS);
      setState({
        lanes,
        drivable,
        clearAhead: clear,
        mask,
        departing: lanes.departure >= departureThreshold,
      });
    },
    [departureThreshold],
  );

  return { ...state, ready, processFrame };
}
