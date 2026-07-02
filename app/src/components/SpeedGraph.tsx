import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Polyline, Line } from 'react-native-svg';
import { RoutePoint } from '../types';
import { mpsToDisplay } from '../trip/geo';
import { smoothSpeedSeries } from '../trip/smoothSpeed';

/**
 * Speed-over-time sparkline for the trip detail view (feature 2).
 */
export function SpeedGraph({
  route,
  units,
  width = 320,
  height = 120,
  smooth = false,
}: {
  route: RoutePoint[];
  units: 'kmh' | 'mph';
  width?: number;
  height?: number;
  smooth?: boolean; // moving-average de-noise (feature 10)
}) {
  if (route.length < 2) return null;
  const series = smooth ? smoothSpeedSeries(route) : route.map((p) => p.speedMps);
  const speeds = series.map((s) => mpsToDisplay(s, units));
  const max = Math.max(1, ...speeds);
  const pad = 8;
  const pts = speeds
    .map((s, i) => {
      const x = pad + (i / (speeds.length - 1)) * (width - 2 * pad);
      const y = pad + (1 - s / max) * (height - 2 * pad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <View>
      <Svg width={width} height={height} style={styles.svg}>
        <Line x1={pad} y1={pad} x2={pad} y2={height - pad} stroke="#1b2233" strokeWidth={1} />
        <Polyline points={pts} fill="none" stroke="#37e6a0" strokeWidth={2} />
      </Svg>
      <Text style={styles.cap}>
        peak {max.toFixed(0)} {units === 'kmh' ? 'km/h' : 'mph'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  svg: { backgroundColor: '#0b0f1a', borderRadius: 14 },
  cap: { color: '#5b6577', fontSize: 11, marginTop: 4, textAlign: 'right' },
});
