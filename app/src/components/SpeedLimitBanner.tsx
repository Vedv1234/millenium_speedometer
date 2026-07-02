import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { evaluateOverspeed } from '../vision/speedLimit';

/**
 * Speed-limit sign banner (round 79). Renders the currently detected posted limit as a
 * European-style red-ring roundel and warns (color-tiered) when the live speed exceeds it.
 * Driven by the on-device sign classifier's stabilized output; purely presentational.
 */
export function SpeedLimitBanner({
  limit,
  speedMps,
  units,
  tolerancePct,
}: {
  limit: number; // posted limit in display units
  speedMps: number;
  units: 'kmh' | 'mph';
  tolerancePct: number;
}) {
  const r = evaluateOverspeed(speedMps, limit, units, tolerancePct, tolerancePct + 0.1);
  const ringColor = r.severity === 'danger' ? '#ff3b3b' : r.severity === 'warn' ? '#ffb84d' : '#d11';
  const unit = units === 'kmh' ? 'km/h' : 'mph';

  return (
    <View style={styles.row}>
      <View style={[styles.roundel, { borderColor: ringColor }]}>
        <Text style={styles.limitText}>{limit}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>Speed limit · {unit}</Text>
        {r.over ? (
          <Text style={[styles.warn, { color: ringColor }]}>
            {r.severity === 'danger' ? '⚠ ' : ''}Over by {r.overBy.toFixed(0)} {unit}
          </Text>
        ) : (
          <Text style={styles.ok}>Within limit</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0b0f1a', borderRadius: 14, padding: 12, width: 300, borderWidth: 1, borderColor: '#1b2233' },
  roundel: { width: 54, height: 54, borderRadius: 27, borderWidth: 5, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  limitText: { color: '#111', fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  label: { color: '#9aa5b8', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  warn: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  ok: { color: '#37e6a0', fontSize: 14, fontWeight: '700', marginTop: 2 },
});
