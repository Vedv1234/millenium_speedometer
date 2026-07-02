import { useEffect } from 'react';
import { sharedFrameSource } from './frameSource';
import { makeDemoFrame, DemoScenario } from './demoFrames';

/**
 * Demo frame feed (integration round). When enabled, pushes a synthetic frame for the chosen
 * scenario into the shared frame source a few times a second, so the Drive screen's ADAS overlays
 * + risk HUD run with no hardware camera. This is a demonstration/testing aid; a real camera frame
 * provider uses the same `sharedFrameSource.push` seam.
 */
export function useDemoFrameFeed(enabled: boolean, scenario: DemoScenario, fps = 4): void {
  useEffect(() => {
    if (!enabled) return;
    const intervalMs = Math.max(50, Math.round(1000 / fps));
    const id = setInterval(() => {
      sharedFrameSource.push(makeDemoFrame(scenario, 64, 96, Date.now()));
    }, intervalMs);
    return () => clearInterval(id);
  }, [enabled, scenario, fps]);
}
