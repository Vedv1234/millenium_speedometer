import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * GPS signal-quality indicator (feature 13). Maps horizontal accuracy (metres) to a
 * 0–4 bar strength, since lower accuracy radius = better fix.
 */
export function signalLevel(accuracyM: number | null): number {
  if (accuracyM == null) return 0;
  if (accuracyM <= 5) return 4;
  if (accuracyM <= 10) return 3;
  if (accuracyM <= 20) return 2;
  if (accuracyM <= 40) return 1;
  return 0;
}

export function SignalBars({ accuracyM }: { accuracyM: number | null }) {
  const level = signalLevel(accuracyM);
  const color = level >= 3 ? '#37e6a0' : level >= 2 ? '#ffb84d' : '#ff6b6b';
  return (
    <View style={styles.wrap}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.bar,
              { height: 6 + i * 4, backgroundColor: i < level ? color : '#2a3346' },
            ]}
          />
        ))}
      </View>
      <Text style={styles.label}>GPS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 3 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 18 },
  bar: { width: 5, borderRadius: 1.5 },
  label: { color: '#5b6577', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
});
