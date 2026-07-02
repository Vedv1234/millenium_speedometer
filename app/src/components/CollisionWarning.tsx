import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FollowingVerdict } from '../vision/depth/collision';
import { useSemanticColors } from '../state/useSemanticColors';

/**
 * Forward-collision HUD (round 82). Shows the lead-vehicle distance, time-to-collision, and a
 * colour-tiered following-distance verdict (the 2-second rule). Purely presentational; fed by
 * useForwardCollision. Hidden until depth + scale are available. Colours respect colour-blind mode.
 */
export function CollisionWarning({
  distanceM,
  ttcSec,
  following,
}: {
  distanceM: number | null;
  ttcSec: number | null;
  following: FollowingVerdict;
}) {
  const sem = useSemanticColors();
  const TIER_COLOR: Record<string, string> = {
    safe: sem.success,
    close: sem.caution,
    danger: sem.danger,
    unknown: sem.muted,
  };
  if (distanceM == null && following.tier === 'unknown') return null;
  const color = TIER_COLOR[following.tier] ?? TIER_COLOR.unknown;
  return (
    <View style={[styles.card, { borderColor: color }]} pointerEvents="none">
      <Text style={[styles.tier, { color }]}>
        {following.tier === 'danger' ? '⚠ TOO CLOSE' : following.tier === 'close' ? 'CLOSE' : 'GAP OK'}
      </Text>
      <View style={styles.row}>
        {distanceM != null && <Text style={styles.metric}>{distanceM.toFixed(0)} m</Text>}
        {Number.isFinite(following.seconds) && <Text style={styles.metric}>{following.seconds.toFixed(1)} s gap</Text>}
        {ttcSec != null && <Text style={[styles.metric, { color }]}>TTC {ttcSec.toFixed(1)} s</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', top: 8, alignSelf: 'center', borderWidth: 2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(8,16,28,0.7)' },
  tier: { fontWeight: '800', fontSize: 13, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, marginTop: 2 },
  metric: { color: '#cdd6e4', fontSize: 11, fontWeight: '700' },
});
