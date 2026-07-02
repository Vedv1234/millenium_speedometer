/**
 * System-health summary (integration round). Folds the model-registry health, camera frame status,
 * planned FPS and current risk tier into one object the Drive screen surfaces — making the
 * orchestration observable ("are models loaded? is a camera attached? are we within budget?").
 * Pure + testable.
 */
import { RiskTier } from './types';

export interface RegistryHealth {
  total: number;
  enabled: number;
  loaded: number;
}

export interface SystemHealth {
  models: RegistryHealth;
  frameLive: boolean;
  plannedFps: number;
  risk: RiskTier;
  status: 'ok' | 'degraded' | 'idle';
  summary: string;
}

export function summarizeHealth(models: RegistryHealth, frameLive: boolean, plannedFps: number, risk: RiskTier): SystemHealth {
  let status: SystemHealth['status'];
  if (!frameLive) status = 'idle';
  else if (models.loaded < models.enabled || plannedFps < 10) status = 'degraded';
  else status = 'ok';
  const summary = !frameLive
    ? 'No camera — GPS/IMU only'
    : `${models.loaded}/${models.enabled} models · ${Math.round(plannedFps)} fps`;
  return { models, frameLive, plannedFps, risk, status, summary };
}
