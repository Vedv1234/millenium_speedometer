import { useEffect, useState } from 'react';
import * as Battery from 'expo-battery';

export interface BatteryState {
  level: number; // 0..1
  charging: boolean;
  lowPower: boolean; // OS low-power mode
}

/**
 * Battery state for battery-aware sensor throttling (feature 12). When the battery is low
 * and not charging, the speedometer slows its GPS polling and UI refresh to conserve power
 * (the 50 Hz IMU pipeline is left intact since the ML window contract depends on it).
 */
export function useBattery(): BatteryState {
  const [state, setState] = useState<BatteryState>({ level: 1, charging: true, lowPower: false });

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [level, batteryState, lowPower] = await Promise.all([
        Battery.getBatteryLevelAsync(),
        Battery.getBatteryStateAsync(),
        Battery.isLowPowerModeEnabledAsync(),
      ]);
      if (mounted)
        setState({ level, charging: batteryState === Battery.BatteryState.CHARGING, lowPower });
    })();

    const lvl = Battery.addBatteryLevelListener(({ batteryLevel }) =>
      setState((s) => ({ ...s, level: batteryLevel }))
    );
    const st = Battery.addBatteryStateListener(({ batteryState }) =>
      setState((s) => ({ ...s, charging: batteryState === Battery.BatteryState.CHARGING }))
    );
    const lp = Battery.addLowPowerModeListener(({ lowPowerMode }) =>
      setState((s) => ({ ...s, lowPower: lowPowerMode }))
    );

    return () => {
      mounted = false;
      lvl.remove();
      st.remove();
      lp.remove();
    };
  }, []);

  return state;
}

/** Decide whether to throttle, given battery state and the user's setting. Pure + testable. */
export function shouldThrottle(b: BatteryState, saverEnabled: boolean): boolean {
  if (!saverEnabled) return false;
  if (b.charging) return false;
  return b.lowPower || b.level <= 0.2;
}
