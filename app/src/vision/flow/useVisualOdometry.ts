import { useRef, useState, useCallback, useEffect } from 'react';
import { Gray } from './gradients';
import { grayscale } from '../seg/colorspace';
import { estimateEgoMotion } from './visualOdometry';
import { flowMagnitude } from './flowField';
import { calibrateFlowScale } from './egoSpeed';
import { FlowEma } from './flowTemporal';
import { fuseVoWithReference } from './voFusion';
import { MetricScaleEstimator } from '../depth/scaleCalib';

export interface VoState {
  voSpeedMps: number | null;
  fusedSpeedMps: number | null;
  confidence: number;
  features: number;
  calibrated: boolean;
}

const IDLE: VoState = { voSpeedMps: null, fusedSpeedMps: null, confidence: 0, features: 0, calibrated: false };

function toGray(rgb: Uint8Array, width: number, height: number): Gray {
  const g = grayscale(rgb);
  return { width, height, data: Float32Array.from(g) };
}

/**
 * Camera visual-odometry hook (round 83): consecutive frames → Lucas–Kanade ego-flow → camera
 * speed, auto-calibrated against trusted GPS (good accuracy) and fused back with the GPS/IMU
 * speed so the camera carries the estimate through GPS dropouts. Feed frames + optional gyro
 * rates + the current reference speed via `processFrame` — the documented native integration
 * point. Uses the classical LK baseline always; the optional flow.tflite can replace it later.
 */
export function useVisualOdometry(enabled: boolean) {
  const prevRef = useRef<{ gray: Gray; t: number } | null>(null);
  const scaleRef = useRef(new MetricScaleEstimator(0.1));
  const emaRef = useRef(new FlowEma(0.5));
  const [state, setState] = useState<VoState>(IDLE);

  useEffect(() => {
    if (!enabled) {
      prevRef.current = null;
      scaleRef.current.reset();
      emaRef.current.reset();
      setState(IDLE);
    }
  }, [enabled]);

  const processFrame = useCallback(
    (
      rgb: Uint8Array,
      width: number,
      height: number,
      imu?: { yawRatePerFrame?: number; pitchRatePerFrame?: number },
      reference?: { speedMps: number; confidence: number },
    ) => {
      if (!enabled) return;
      const now = Date.now();
      const gray = toGray(rgb, width, height);
      const prev = prevRef.current;
      prevRef.current = { gray, t: now };
      if (!prev) return;
      const dt = (now - prev.t) / 1000;
      const fps = dt > 1e-3 ? 1 / dt : 30;

      const vo = estimateEgoMotion(prev.gray, gray, {
        fps,
        yawRatePerFrame: imu?.yawRatePerFrame ?? 0,
        pitchRatePerFrame: imu?.pitchRatePerFrame ?? 0,
        focalPx: width,
      });
      const smoothed = emaRef.current.update(vo.flow);
      const flowMag = flowMagnitude(smoothed);

      // Opportunistic scale calibration: when GPS is trusted and we're actually moving, learn
      // metres-per-(px/frame) so the camera can stand in when GPS drops.
      if (reference && reference.confidence > 0.7 && reference.speedMps > 1 && flowMag > 0.2 && vo.confidence > 0.4) {
        scaleRef.current.update(calibrateFlowScale(flowMag, fps, reference.speedMps));
      }

      const scale = scaleRef.current.value;
      const voSpeedMps = scaleRef.current.ready ? flowMag * scale * fps : null;
      const fusedSpeedMps =
        voSpeedMps != null && reference
          ? fuseVoWithReference(voSpeedMps, vo.confidence, reference.speedMps, reference.confidence)
          : reference?.speedMps ?? voSpeedMps;

      setState({
        voSpeedMps,
        fusedSpeedMps: fusedSpeedMps ?? null,
        confidence: vo.confidence,
        features: vo.features,
        calibrated: scaleRef.current.ready,
      });
    },
    [enabled],
  );

  return { ...state, processFrame };
}
