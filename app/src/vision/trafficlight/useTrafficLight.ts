import { useEffect, useRef, useState, useCallback } from 'react';
import { TrafficLightModel } from './tlModel';
import { TrafficLightTracker } from './tlStateMachine';
import { classifyTrafficLight } from './tlClassify';
import { evaluateDilemma, DilemmaResult } from './dilemmaZone';
import { redLightRisk, RedLightRisk } from './redLightWarning';
import { TLState } from './tlConfig';

export interface TrafficLightState {
  state: TLState;
  confidence: number;
  shape: string;
  dilemma: DilemmaResult | null;
  risk: RedLightRisk | null;
  usingModel: boolean;
}

const IDLE: TrafficLightState = { state: 'off', confidence: 0, shape: 'circle', dilemma: null, risk: null, usingModel: false };

/**
 * Traffic-light hook (round 86): cropped light region (from the round-80 detector) → state
 * classifier (with HSV fallback) → debounced legal-transition state machine → dilemma-zone
 * advisory + red-light-run warning, using own speed + the round-85 friction. Feed the crop +
 * speed + distance-to-stop-line + friction via `processFrame`. Works with no model loaded.
 */
export function useTrafficLight(enabled: boolean) {
  const modelRef = useRef<TrafficLightModel | null>(null);
  const trackerRef = useRef(new TrafficLightTracker());
  const [state, setState] = useState<TrafficLightState>(IDLE);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setState(IDLE);
      trackerRef.current.reset();
      return;
    }
    const m = new TrafficLightModel();
    m.load().then(() => {
      if (cancelled) return;
      modelRef.current = m;
      setState((s) => ({ ...s, usingModel: m.loaded }));
    });
    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [enabled]);

  const processFrame = useCallback(
    (
      rgb: Uint8Array,
      width: number,
      height: number,
      ctx: { speedMps: number; distanceToStopLineM: number; friction?: number; amberSec?: number },
    ) => {
      if (!enabled) return;
      const m = modelRef.current;
      const model = m && m.loaded ? m.classify(rgb, width, height) : null;
      const obs = model ?? classifyTrafficLight(rgb, width, height);
      const observedState: TLState = (model ? model.state : (obs as { state: TLState }).state) as TLState;
      const confidence = model ? model.stateConfidence : (obs as { confidence: number }).confidence;
      const shape = model ? model.shape : 'circle';

      const stable = trackerRef.current.update(observedState, Date.now());
      const friction = ctx.friction ?? 0.7;
      const dilemma =
        stable.state === 'amber'
          ? evaluateDilemma(ctx.speedMps, ctx.distanceToStopLineM, friction, ctx.amberSec ?? 3.5)
          : null;
      const risk = redLightRisk(stable.state, ctx.distanceToStopLineM, ctx.speedMps, friction);
      setState({ state: stable.state, confidence, shape, dilemma, risk, usingModel: !!model });
    },
    [enabled],
  );

  return { ...state, processFrame };
}
