import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

/**
 * Circular progress ring for the daily distance goal (feature 9).
 */
export function ProgressRing({
  fraction,
  size = 88,
  accent = '#5db4ff',
  centerLabel,
  caption,
}: {
  fraction: number;
  size?: number;
  accent?: string;
  centerLabel: string;
  caption?: string;
}) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke="#1b2233" strokeWidth={stroke} fill="none" />
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke={f >= 1 ? '#37e6a0' : accent}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ}`}
          strokeDashoffset={circ * (1 - f)}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={styles.value}>{centerLabel}</Text>
        {caption && <Text style={styles.caption}>{caption}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center' },
  value: { color: '#fff', fontSize: 16, fontWeight: '800' },
  caption: { color: '#5b6577', fontSize: 9 },
});
