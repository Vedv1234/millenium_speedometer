import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LaneResult } from '../vision/seg/lanePipeline';
import { evalPoly } from '../vision/seg/laneFit';

/**
 * Lane-assist HUD (round 81). Draws the fitted left/right lane lines as short segment ladders
 * (no SVG dependency — a stack of thin Views sampled along each polynomial) plus a centered
 * offset bar and a departure warning. Purely presentational; fed by useLaneAssist.
 */
export function LaneOverlay({ lanes, width, height, departing }: { lanes: LaneResult | null; width: number; height: number; departing: boolean }) {
  if (!lanes || !lanes.offset) return null;
  const rows = 12;
  const seg = (coeffs: number[] | null, color: string) => {
    if (!coeffs) return null;
    return Array.from({ length: rows }, (_, r) => {
      const yf = r / (rows - 1);
      const xf = Math.min(1, Math.max(0, evalPoly(coeffs, yf)));
      return <View key={`${color}-${r}`} style={[styles.dot, { left: xf * width - 2, top: yf * height - 2, backgroundColor: color }]} />;
    });
  };
  const offset = lanes.offset.offset;
  const barCenter = width / 2;
  const barX = barCenter + Math.max(-1, Math.min(1, offset)) * (width / 4);
  return (
    <View style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      {seg(lanes.leftCoeffs, '#37e6a0')}
      {seg(lanes.rightCoeffs, '#37e6a0')}
      <View style={[styles.bar, { left: barCenter - 1 }]} />
      <View style={[styles.marker, { left: barX - 4, borderTopColor: departing ? '#ff5a5a' : '#37e6a0' }]} />
      {departing && (
        <Text style={[styles.warn, { left: width / 2 - 70 }]}>
          ⚠ LANE DEPARTURE {lanes.side === 'left' ? '◄' : '►'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', width: 4, height: 4, borderRadius: 2 },
  bar: { position: 'absolute', bottom: 8, width: 2, height: 24, backgroundColor: '#88a' },
  marker: { position: 'absolute', bottom: 28, width: 0, height: 0, borderLeftWidth: 4, borderRightWidth: 4, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  warn: { position: 'absolute', top: 6, color: '#ff5a5a', fontWeight: '800', fontSize: 12, width: 140, textAlign: 'center' },
});
