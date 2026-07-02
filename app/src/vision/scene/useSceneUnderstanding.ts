import { useEffect, useRef, useState, useCallback } from 'react';
import { SceneModel } from './sceneModel';
import { SceneVoter } from './temporalVote';
import { imageStats } from './histogram';
import { classifySceneHeuristic } from './heuristicScene';
import { assembleScene, SceneAssessment } from './sceneAssess';

const IDLE: SceneAssessment = {
  weather: 'clear', timeOfDay: 'day', roadSurface: 'dry', confidence: 0,
  visibility: 1, glare: false, friction: 0.8,
  advice: { speedFactor: 1, recommendedSpeedKmh: null, followingSeconds: 2, reasons: [] },
};

/**
 * Scene-understanding hook (round 85): road-facing frame → scene model (weather / time-of-day /
 * road-surface) with a heuristic fallback → temporal smoothing → image-stat visibility/glare →
 * friction + condition-aware speed advice. `getPostedLimit` lets it fold in the round-79 sign
 * limit. Feed frames via `processFrame`. Works with no model (heuristic), and feeds friction back
 * into the round-82 collision math via the returned `friction`.
 */
export function useSceneUnderstanding(enabled: boolean, getPostedLimit?: () => number | null) {
  const modelRef = useRef<SceneModel | null>(null);
  const voterRef = useRef(new SceneVoter(0.3));
  const [scene, setScene] = useState<SceneAssessment>(IDLE);
  const [usingModel, setUsingModel] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!enabled) {
      setScene(IDLE);
      voterRef.current.reset();
      setUsingModel(false);
      return;
    }
    const m = new SceneModel();
    m.load().then(() => {
      if (cancelled) return;
      modelRef.current = m;
      setUsingModel(m.loaded);
    });
    return () => {
      cancelled = true;
      modelRef.current = null;
    };
  }, [enabled]);

  const processFrame = useCallback((rgb: Uint8Array, width: number, height: number) => {
    if (!enabled) return;
    const stats = imageStats(rgb);
    const m = modelRef.current;
    const raw = m && m.loaded ? m.classify(rgb, width, height) : null;
    const heads = raw ?? classifySceneHeuristic(stats);
    const smoothed = voterRef.current.update(heads);
    const limit = getPostedLimit ? getPostedLimit() : null;
    setScene(assembleScene(smoothed, stats, limit));
  }, [enabled, getPostedLimit]);

  return { ...scene, usingModel, processFrame };
}
