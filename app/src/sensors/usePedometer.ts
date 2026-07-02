import { useEffect, useState } from 'react';
import { Pedometer } from 'expo-sensors';

/**
 * Live step count + cadence for pedestrian modes (feature 2). Uses the OS step counter
 * when available; cadence (steps/min) is derived from the step delta over time.
 */
export function usePedometer(enabled: boolean): { steps: number; cadence: number; available: boolean } {
  const [steps, setSteps] = useState(0);
  const [cadence, setCadence] = useState(0);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let sub: { remove: () => void } | null = null;
    let lastSteps = 0;
    let lastT = Date.now();

    Pedometer.isAvailableAsync()
      .then((ok) => {
        setAvailable(ok);
        if (!ok) return;
        sub = Pedometer.watchStepCount((res) => {
          const now = Date.now();
          const dMin = (now - lastT) / 60000;
          if (dMin > 0.05) {
            setCadence(Math.round((res.steps - lastSteps) / dMin));
            lastSteps = res.steps;
            lastT = now;
          }
          setSteps(res.steps);
        });
      })
      .catch(() => setAvailable(false));

    return () => sub?.remove();
  }, [enabled]);

  return { steps, cadence, available };
}
