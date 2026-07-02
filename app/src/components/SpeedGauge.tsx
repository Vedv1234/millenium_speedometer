import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, G, Line } from 'react-native-svg';
import { SpeedEstimate } from '../types';

const SIZE = 280;
const STROKE = 18;
const R = (SIZE - STROKE) / 2;
const CX = SIZE / 2;
const CY = SIZE / 2;
const START = 135; // degrees
const SWEEP = 270; // degrees of arc

export type GaugeStyle = 'arc' | 'analog' | 'digital';

interface Props {
  estimate: SpeedEstimate;
  maxKmh?: number;
  units?: 'kmh' | 'mph';
  accent?: string;
  overLimit?: boolean;
  style?: GaugeStyle;
  largeText?: boolean; // accessibility (feature 15)
  highContrast?: boolean;
  amberPct?: number; // gauge color zones (feature 12)
  redPct?: number;
}

export function SpeedGauge({
  estimate,
  maxKmh = 180,
  units = 'kmh',
  accent = '#5db4ff',
  overLimit = false,
  style = 'arc',
  largeText = false,
  highContrast = false,
  amberPct = 1,
  redPct = 1,
}: Props) {
  const kmh = estimate.speedMps * 3.6;
  const display = units === 'kmh' ? kmh : kmh * 0.621371;
  const maxDisplay = units === 'kmh' ? maxKmh : maxKmh * 0.621371;
  const frac = Math.max(0, Math.min(1, kmh / maxKmh));

  const baseColor =
    estimate.source === 'gps'
      ? '#37e6a0'
      : estimate.source === 'fusion'
      ? accent
      : estimate.source === 'kalman'
      ? '#ffb84d'
      : '#6b7280';
  // Color zones (feature 12): dial shifts amber→red as a fraction of the gauge max.
  const sourceColor = overLimit || frac >= redPct ? '#ff6b6b' : frac >= amberPct ? '#ffb84d' : baseColor;

  const numberBlock = (
    <View style={styles.center}>
      <Text style={[styles.value, largeText && { fontSize: 92 }]}>{display.toFixed(display < 10 ? 1 : 0)}</Text>
      <Text style={[styles.unit, highContrast && { color: '#fff' }]}>{units === 'kmh' ? 'km/h' : 'mph'}</Text>
      <View style={[styles.badge, { borderColor: sourceColor }]}>
        <Text style={[styles.badgeText, { color: sourceColor }]}>
          {estimate.source.toUpperCase()} · {estimate.mode}
        </Text>
      </View>
      <Text style={styles.sub}>max {maxDisplay.toFixed(0)}</Text>
    </View>
  );

  if (style === 'digital') {
    return (
      <View style={styles.wrap}>
        <View style={[styles.digitalBox, { borderColor: sourceColor }]}>
          <Text style={styles.digitalValue}>{display.toFixed(display < 10 ? 1 : 0)}</Text>
          <Text style={styles.unit}>{units === 'kmh' ? 'km/h' : 'mph'}</Text>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${frac * 100}%`, backgroundColor: sourceColor }]} />
          </View>
          <Text style={[styles.badgeText, { color: sourceColor, marginTop: 8 }]}>
            {estimate.source.toUpperCase()} · {estimate.mode}
          </Text>
        </View>
      </View>
    );
  }

  if (style === 'analog') {
    const angle = START + SWEEP * frac;
    const needle = polar(angle, R - STROKE - 6);
    const ticks = Array.from({ length: 11 }, (_, i) => START + (SWEEP * i) / 10);
    return (
      <View style={styles.wrap}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={CX} cy={CY} r={R} stroke="#1b2233" strokeWidth={2} fill="#0b0f1a" />
          {ticks.map((a, i) => {
            const o = polar(a, R - 4);
            const inner = polar(a, R - (i % 5 === 0 ? 22 : 14));
            return <Line key={i} x1={o.x} y1={o.y} x2={inner.x} y2={inner.y} stroke="#3f4858" strokeWidth={i % 5 === 0 ? 3 : 1.5} />;
          })}
          <Line x1={CX} y1={CY} x2={needle.x} y2={needle.y} stroke={sourceColor} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={CX} cy={CY} r={8} fill={sourceColor} />
        </Svg>
        <View style={styles.analogReadout}>
          <Text style={styles.analogValue}>{display.toFixed(0)}</Text>
          <Text style={styles.unit}>{units === 'kmh' ? 'km/h' : 'mph'}</Text>
        </View>
      </View>
    );
  }

  // default: arc
  return (
    <View style={styles.wrap}>
      <Svg width={SIZE} height={SIZE}>
        <G>
          <Path d={arcPath(START, START + SWEEP)} stroke="#1b2233" strokeWidth={STROKE} fill="none" strokeLinecap="round" />
          <Path d={arcPath(START, START + SWEEP * frac)} stroke={sourceColor} strokeWidth={STROKE} fill="none" strokeLinecap="round" />
          <Circle cx={CX} cy={CY} r={R - STROKE} fill="#0b0f1a" />
        </G>
      </Svg>
      {numberBlock}
    </View>
  );
}

function polar(angleDeg: number, r: number) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

function arcPath(startDeg: number, endDeg: number): string {
  const start = polar(startDeg, R);
  const end = polar(endDeg, R);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${R} ${R} 0 ${large} 1 ${end.x} ${end.y}`;
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center' },
  value: { color: '#fff', fontSize: 72, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unit: { color: '#9aa5b8', fontSize: 16, marginTop: -6 },
  badge: { marginTop: 10, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  sub: { color: '#5b6577', fontSize: 12, marginTop: 8 },
  // digital
  digitalBox: { width: SIZE, borderWidth: 2, borderRadius: 20, paddingVertical: 28, alignItems: 'center' },
  digitalValue: { color: '#fff', fontSize: 92, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: 2 },
  barTrack: { width: SIZE - 80, height: 8, borderRadius: 4, backgroundColor: '#1b2233', marginTop: 16, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  // analog
  analogReadout: { position: 'absolute', bottom: 56, alignItems: 'center' },
  analogValue: { color: '#fff', fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
