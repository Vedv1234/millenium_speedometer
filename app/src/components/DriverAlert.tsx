import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Attention } from '../vision/dms/attentionState';
import { DrowsinessLevel } from '../vision/dms/drowsiness';

/**
 * Driver-monitoring alert banner (round 84). Surfaces the attention state with a colour-tiered
 * message and the drowsiness score / PERCLOS. Purely presentational; fed by useDriverMonitor.
 * Hidden when the driver is attentive and a face is present.
 */
const STATE_STYLE: Record<Attention, { color: string; label: string }> = {
  attentive: { color: '#37e6a0', label: 'ATTENTIVE' },
  drowsy: { color: '#ff5a5a', label: '⚠ DROWSY — TAKE A BREAK' },
  distracted: { color: '#f7c948', label: '⚠ EYES ON THE ROAD' },
  no_face: { color: '#7a8699', label: 'NO FACE' },
};

export function DriverAlert({
  attention,
  drowsiness,
  drowsinessLevel,
  perclos,
}: {
  attention: Attention;
  drowsiness: number;
  drowsinessLevel: DrowsinessLevel;
  perclos: number;
}) {
  if (attention === 'attentive') return null;
  const s = STATE_STYLE[attention];
  return (
    <View style={[styles.card, { borderColor: s.color }]} pointerEvents="none">
      <Text style={[styles.title, { color: s.color }]}>{s.label}</Text>
      {attention === 'drowsy' && (
        <Text style={styles.meta}>
          drowsiness {(drowsiness * 100).toFixed(0)}% · PERCLOS {(perclos * 100).toFixed(0)}% · {drowsinessLevel}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', bottom: 12, alignSelf: 'center', borderWidth: 2, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: 'rgba(8,16,28,0.8)' },
  title: { fontWeight: '800', fontSize: 14, textAlign: 'center' },
  meta: { color: '#cdd6e4', fontSize: 11, marginTop: 2, textAlign: 'center' },
});
