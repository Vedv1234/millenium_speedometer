/**
 * Synthetic demo frames (integration round). Lets the Drive/ADAS pipeline run visibly without a
 * hardware camera: each scenario produces a packed-RGB frame whose brightness / contrast / colour
 * deterministically drive the model-free classifiers (round-85 scene heuristic, round-86 traffic-
 * light HSV) to a known result, so the overlays + unified risk HUD demonstrably react. Pure +
 * testable; pushed into the shared frame source by `useDemoFrameFeed`.
 */
import { RgbFrame } from './frameSource';

export type DemoScenario = 'day_clear' | 'night' | 'fog' | 'rain_wet' | 'red_light' | 'green_light';

export const DEMO_SCENARIOS: DemoScenario[] = ['day_clear', 'night', 'fog', 'rain_wet', 'red_light', 'green_light'];

interface Spec {
  base: number; // base luma
  contrast: number; // checker delta
  tint?: [number, number, number]; // multiplicative-ish tint
  band?: { from: number; to: number; rgb: [number, number, number] }; // vertical fraction band
}

const SPECS: Record<DemoScenario, Spec> = {
  day_clear: { base: 170, contrast: 60 },
  night: { base: 28, contrast: 8 },
  fog: { base: 150, contrast: 3 },
  rain_wet: { base: 70, contrast: 18, tint: [0.85, 0.9, 1.05] },
  red_light: { base: 12, contrast: 4, band: { from: 0, to: 1 / 3, rgb: [225, 25, 25] } },
  green_light: { base: 12, contrast: 4, band: { from: 2 / 3, to: 1, rgb: [25, 220, 50] } },
};

export function makeDemoFrame(scenario: DemoScenario, width = 48, height = 64, t = Date.now()): RgbFrame {
  const spec = SPECS[scenario];
  const data = new Uint8Array(width * height * 3);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < height; y++) {
    const yf = y / height;
    const inBand = spec.band && yf >= spec.band.from && yf < spec.band.to;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      if (inBand && spec.band) {
        data[i] = spec.band.rgb[0];
        data[i + 1] = spec.band.rgb[1];
        data[i + 2] = spec.band.rgb[2];
        continue;
      }
      const checker = (x + y) % 2 === 0 ? spec.contrast : -spec.contrast;
      const lum = spec.base + checker;
      const tint = spec.tint ?? [1, 1, 1];
      data[i] = clamp(lum * tint[0]);
      data[i + 1] = clamp(lum * tint[1]);
      data[i + 2] = clamp(lum * tint[2]);
    }
  }
  return { data, width, height, t };
}
