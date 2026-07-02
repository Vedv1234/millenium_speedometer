import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TLState } from '../vision/trafficlight/tlConfig';
import { DilemmaResult } from '../vision/trafficlight/dilemmaZone';
import { RedLightRisk } from '../vision/trafficlight/redLightWarning';

/**
 * Traffic-light HUD (round 86). A coloured signal dot + the dilemma-zone advice (STOP / GO /
 * DILEMMA) and a red-light-run warning. Purely presentational; fed by useTrafficLight. Hidden
 * when no light is detected.
 */
const STATE_COLOR: Record<TLState, string> = {
  red: '#ff4d4d',
  amber: '#f7c948',
  green: '#37e6a0',
  off: '#55606e',
};

export function TrafficLightBadge({
  state,
  dilemma,
  risk,
}: {
  state: TLState;
  dilemma: DilemmaResult | null;
  risk: RedLightRisk | null;
}) {
  if (state === 'off') return null;
  return (
    <View style={styles.row} pointerEvents="none">
      <View style={[styles.dot, { backgroundColor: STATE_COLOR[state] }]} />
      <Text style={styles.state}>{state.toUpperCase()}</Text>
      {dilemma && (
        <Text style={[styles.advice, { color: dilemma.advice === 'stop' ? '#ff4d4d' : dilemma.advice === 'go' ? '#37e6a0' : '#f7c948' }]}>
          {dilemma.advice === 'dilemma' ? '⚠ DILEMMA' : dilemma.advice.toUpperCase()}
        </Text>
      )}
      {risk?.warn && <Text style={styles.warn}>⚠ CAN'T STOP</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(8,16,28,0.7)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  state: { color: '#e7eef7', fontSize: 12, fontWeight: '800' },
  advice: { fontSize: 12, fontWeight: '800' },
  warn: { color: '#ff5a5a', fontSize: 11, fontWeight: '800' },
});
