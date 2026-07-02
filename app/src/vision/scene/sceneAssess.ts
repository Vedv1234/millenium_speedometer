/**
 * Scene assessment assembly (round 85). Combines the decoded heads + image stats into the final
 * actionable result: named scene classes, visibility, estimated friction, glare flag, and the
 * condition-aware speed advice. Pure (no native deps) → testable; the hook just supplies heads +
 * stats. `minConfidence` abstains a head (keeps the previous/`unknown`) when the model is unsure.
 */
import { HeadResult } from './multiHead';
import { ImageStats } from './histogram';
import { visibilityScore, hasGlare } from './visibility';
import { SceneClasses, estimateFriction } from './friction';
import { safeSpeedAdvice, SpeedAdvice } from './safeSpeedAdvice';

export interface SceneAssessment {
  weather: string;
  timeOfDay: string;
  roadSurface: string;
  confidence: number; // min head confidence (overall trust)
  visibility: number;
  glare: boolean;
  friction: number;
  advice: SpeedAdvice;
}

function pick(heads: HeadResult[], name: string, fallback: string, minConfidence: number): { label: string; conf: number } {
  const h = heads.find((x) => x.name === name);
  if (!h || h.confidence < minConfidence) return { label: fallback, conf: h?.confidence ?? 0 };
  return { label: h.label, conf: h.confidence };
}

export function assembleScene(
  heads: HeadResult[],
  stats: ImageStats,
  postedLimitKmh: number | null = null,
  minConfidence = 0.4,
): SceneAssessment {
  const weather = pick(heads, 'weather', 'clear', minConfidence);
  const tod = pick(heads, 'time_of_day', 'day', minConfidence);
  const surface = pick(heads, 'road_surface', 'dry', minConfidence);
  const classes: SceneClasses = { weather: weather.label, roadSurface: surface.label };

  const visibility = visibilityScore(stats);
  return {
    weather: weather.label,
    timeOfDay: tod.label,
    roadSurface: surface.label,
    confidence: Math.min(weather.conf, tod.conf, surface.conf),
    visibility,
    glare: hasGlare(stats),
    friction: estimateFriction(classes),
    advice: safeSpeedAdvice(classes, visibility, postedLimitKmh),
  };
}
