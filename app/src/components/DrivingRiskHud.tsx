import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { RiskResult } from '../perception/risk';
import { SurfacedAlert } from '../perception/alertArbiter';
import { RiskTier } from '../perception/types';
import { useSemanticColors } from '../state/useSemanticColors';

/**
 * Unified driving-risk HUD (round 87). One bar that fuses every hazard into a single risk meter +
 * the single most-important arbitrated alert, instead of a clutter of per-feature warnings.
 * Purely presentational; fed by useDrivingIntelligence. Colours respect the colour-blind setting.
 */
export function DrivingRiskHud({ risk, alert }: { risk: RiskResult; alert: SurfacedAlert | null }) {
  const sem = useSemanticColors();
  const TIER_COLOR: Record<RiskTier, string> = {
    none: sem.success,
    info: sem.info,
    caution: sem.caution,
    warning: sem.warning,
    critical: sem.danger,
  };
  if (risk.tier === 'none' && !alert) return null;
  const color = TIER_COLOR[risk.tier];
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.meterTrack}>
        <View style={[styles.meterFill, { width: `${Math.round(risk.score * 100)}%`, backgroundColor: color }]} />
      </View>
      {alert && (
        <Text style={[styles.alert, { color: TIER_COLOR[alert.tier] }]}>
          {alert.tier === 'critical' ? '⚠ ' : ''}{alert.message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 4, left: 12, right: 12, alignItems: 'center' },
  meterTrack: { width: '100%', height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  meterFill: { height: 4, borderRadius: 2 },
  alert: { marginTop: 3, fontSize: 13, fontWeight: '800' },
});
