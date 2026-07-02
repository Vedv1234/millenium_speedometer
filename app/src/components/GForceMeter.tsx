import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

const G = 9.80665;
const SIZE = 120;
const R = SIZE / 2 - 6;
const C = SIZE / 2;
const MAX_G = 1.0; // edge of the plot = 1g

/**
 * Live g-force meter (feature 6): plots horizontal acceleration as a dot inside a 1g
 * circle. Device-frame (not vehicle-frame, since we don't track orientation), so it
 * reads relative lateral/longitudinal load rather than calibrated cornering g.
 */
export function GForceMeter({ ax, ay }: { ax: number; ay: number }) {
  const gx = Math.max(-MAX_G, Math.min(MAX_G, ax / G));
  const gy = Math.max(-MAX_G, Math.min(MAX_G, ay / G));
  const dotX = C + (gx / MAX_G) * R;
  const dotY = C - (gy / MAX_G) * R;
  const mag = Math.sqrt(gx * gx + gy * gy);
  const color = mag > 0.7 ? '#ff6b6b' : mag > 0.4 ? '#ffb84d' : '#37e6a0';

  return (
    <View style={styles.wrap}>
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={C} cy={C} r={R} stroke="#1b2233" strokeWidth={2} fill="#0b0f1a" />
        <Circle cx={C} cy={C} r={R / 2} stroke="#1b2233" strokeWidth={1} fill="none" />
        <Line x1={C} y1={6} x2={C} y2={SIZE - 6} stroke="#1b2233" strokeWidth={1} />
        <Line x1={6} y1={C} x2={SIZE - 6} y2={C} stroke="#1b2233" strokeWidth={1} />
        <Circle cx={dotX} cy={dotY} r={7} fill={color} />
      </Svg>
      <Text style={styles.label}>{mag.toFixed(2)} g</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 4 },
  label: { color: '#cfd6e4', fontSize: 12, fontWeight: '600' },
});
