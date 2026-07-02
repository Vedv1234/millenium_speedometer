import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SystemHealth } from '../perception/health';
import { useSemanticColors } from '../state/useSemanticColors';

/**
 * ADAS status / observability panel (integration round). Shows whether a camera is attached, how
 * many models are loaded, the planned frame rate, and the current risk tier — so the orchestration
 * is visible instead of opaque. Purely presentational; colours respect colour-blind mode.
 */
export function AdasStatusPanel({ health }: { health: SystemHealth }) {
  const sem = useSemanticColors();
  const STATUS_COLOR: Record<SystemHealth['status'], string> = {
    ok: sem.success,
    degraded: sem.caution,
    idle: sem.muted,
  };
  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: STATUS_COLOR[health.status] }]} />
        <Text style={styles.title}>ADAS {health.status}</Text>
      </View>
      <Text style={styles.detail}>{health.summary}</Text>
      <Text style={styles.detail}>risk: {health.risk}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(10,16,26,0.85)', borderRadius: 10, padding: 10, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  title: { color: '#e7eef7', fontSize: 13, fontWeight: '800', textTransform: 'capitalize' },
  detail: { color: '#9fb0c4', fontSize: 11 },
});
