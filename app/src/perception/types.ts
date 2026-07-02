/**
 * Shared perception-fusion types (round 87). The fusion/orchestration layer is model-agnostic: it
 * works with timestamped, confidence-tagged values from any source (GPS/IMU + the round 79–86
 * vision models) and unifies them into one driving-scene state + risk picture. Pure → jest-safe.
 */
export type Capability =
  | 'speed'
  | 'transport_mode'
  | 'speed_limit'
  | 'sign_detect'
  | 'lane'
  | 'depth_collision'
  | 'visual_odometry'
  | 'scene_condition'
  | 'driver_attention'
  | 'traffic_light';

/** A timestamped, confidence-tagged reading from one source. */
export interface SourceValue<T> {
  value: T;
  confidence: number; // 0..1
  t: number; // ms epoch
}

export type RiskTier = 'none' | 'info' | 'caution' | 'warning' | 'critical';

export interface ModelSpec {
  name: string;
  capability: Capability | string;
  priority: number; // higher = more important
  typicalCostMs: number;
  intervalMs: number; // min ms between runs (0 = every frame)
}
