import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Visual-odometry status chip (round 83). Shows the camera-derived speed, its confidence, and
 * whether the metric scale has been calibrated against GPS yet. Purely presentational; fed by
 * useVisualOdometry. Useful as a "GPS-free speed" indicator during dropouts.
 */
export function VisualOdometryBadge({
  voSpeedMps,
  confidence,
  features,
  calibrated,
  units,
}: {
  voSpeedMps: number | null;
  confidence: number;
  features: number;
  calibrated: boolean;
  units: 'kmh' | 'mph';
}) {
  const factor = units === 'mph' ? 2.2369363 : 3.6;
  const label = units === 'mph' ? 'mph' : 'km/h';
  const confColor = confidence > 0.6 ? '#37e6a0' : confidence > 0.3 ? '#f7c948' : '#ff5a5a';
  return (
    <View style={styles.chip} pointerEvents="none">
      <Text style={styles.title}>📷 VO</Text>
      <Text style={styles.value}>
        {calibrated && voSpeedMps != null ? `${(voSpeedMps * factor).toFixed(0)} ${label}` : 'calibrating…'}
      </Text>
      <View style={[styles.dot, { backgroundColor: confColor }]} />
      <Text style={styles.meta}>{features} pts</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(8,16,28,0.7)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  title: { color: '#9fb0c4', fontSize: 11, fontWeight: '800' },
  value: { color: '#e7eef7', fontSize: 12, fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { color: '#7a8699', fontSize: 10 },
});
