import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Line } from 'react-native-svg';
import { RoutePoint } from '../types';
import { altitudeToDisplay } from '../trip/geo';

/**
 * Elevation-over-distance profile for the trip detail view (feature 5). Uses the altitude
 * captured per route point; renders nothing if the device reported no altitude.
 */
export function ElevationProfile({
  route,
  units,
  width = 320,
  height = 110,
}: {
  route: RoutePoint[];
  units: 'kmh' | 'mph';
  width?: number;
  height?: number;
}) {
  const alts = route.map((p) => p.alt).filter((a): a is number => a != null);
  if (alts.length < 2) return null;
  const min = Math.min(...alts);
  const max = Math.max(...alts);
  const span = Math.max(1, max - min);
  const pad = 8;

  const withAlt = route.filter((p) => p.alt != null);
  const pts = withAlt
    .map((p, i) => {
      const x = pad + (i / (withAlt.length - 1)) * (width - 2 * pad);
      const y = pad + (1 - ((p.alt as number) - min) / span) * (height - 2 * pad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const lo = altitudeToDisplay(min, units);
  const hi = altitudeToDisplay(max, units);

  return (
    <View>
      <Svg width={width} height={height} style={styles.svg}>
        <Line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#1b2233" strokeWidth={1} />
        <Polyline points={pts} fill="none" stroke="#b48dff" strokeWidth={2} />
      </Svg>
      <Text style={styles.cap}>
        {lo.value.toFixed(0)}–{hi.value.toFixed(0)} {hi.unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  svg: { backgroundColor: '#0b0f1a', borderRadius: 14 },
  cap: { color: '#5b6577', fontSize: 11, marginTop: 4, textAlign: 'right' },
});
