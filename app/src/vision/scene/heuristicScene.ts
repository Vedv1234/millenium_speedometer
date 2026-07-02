/**
 * Model-free heuristic scene classifier (round 85) — the always-available fallback (mirrors the
 * round-77 heuristic HAR). From image stats alone it guesses time-of-day (brightness), weather
 * (fog from contrast), and surface, so the scene features keep working when scene.tflite isn't
 * loaded. Returns the same shape as the model decode for a drop-in. Pure + testable.
 */
import { ImageStats } from './histogram';
import { fogLikelihood } from './visibility';
import { HeadResult } from './multiHead';

export function classifySceneHeuristic(stats: ImageStats): HeadResult[] {
  // Time of day from brightness.
  let tod = 'day';
  let todConf = 0.6;
  if (stats.brightness < 50) {
    tod = 'night';
    todConf = 0.8;
  } else if (stats.brightness < 100) {
    tod = 'dusk';
    todConf = 0.6;
  }

  // Weather: fog from low contrast / washed-out; else clear (heuristic can't see rain/snow well).
  const fog = fogLikelihood(stats);
  const weather = fog > 0.6 ? 'fog' : 'clear';
  const weatherConf = fog > 0.6 ? fog : 0.5;

  // Surface: heuristic defaults to dry (no reliable wet/ice signal from intensity alone).
  return [
    { name: 'weather', classIndex: weather === 'fog' ? 2 : 0, label: weather, confidence: weatherConf, probs: [] },
    { name: 'time_of_day', classIndex: tod === 'night' ? 2 : tod === 'dusk' ? 1 : 0, label: tod, confidence: todConf, probs: [] },
    { name: 'road_surface', classIndex: 0, label: 'dry', confidence: 0.5, probs: [] },
  ];
}
