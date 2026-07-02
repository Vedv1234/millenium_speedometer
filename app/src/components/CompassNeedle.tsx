import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Polygon, G, Text as SvgText } from 'react-native-svg';
import { bearingToCompass } from '../trip/geo';

/**
 * Small compass that rotates a needle to the current heading (feature 3). Heading comes
 * from GPS course over ground; when unknown we dim the needle.
 */
export function CompassNeedle({ headingDeg, size = 64 }: { headingDeg: number | null; size?: number }) {
  const c = size / 2;
  const known = headingDeg != null;
  const rot = headingDeg ?? 0;
  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={c - 2} stroke="#1b2233" strokeWidth={2} fill="#0b0f1a" />
        <SvgText x={c} y={12} fill="#5b6577" fontSize={9} textAnchor="middle">N</SvgText>
        <G rotation={rot} origin={`${c}, ${c}`} opacity={known ? 1 : 0.3}>
          <Polygon points={`${c},${c - (c - 8)} ${c - 6},${c} ${c + 6},${c}`} fill="#ff6b6b" />
          <Polygon points={`${c},${c + (c - 8)} ${c - 6},${c} ${c + 6},${c}`} fill="#5db4ff" />
        </G>
      </Svg>
      <Text style={styles.label}>{known ? `${Math.round(rot)}° ${bearingToCompass(rot)}` : '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 4 },
  label: { color: '#cfd6e4', fontSize: 12, fontWeight: '600' },
});
