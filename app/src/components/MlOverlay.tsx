import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SpeedEstimate } from '../types';
import { mpsToDisplay } from '../trip/geo';

/**
 * Live ML-evaluation overlay (feature 6): shows the fused speed against raw GPS and the
 * Kalman baseline, plus a running mean-absolute deviation of ML-vs-GPS while GPS is
 * healthy. This makes the "the ML actually adds value (and isn't simulated)" claim
 * visible and demoable rather than asserted.
 */
/** Subset of SpeedEstimator.diagnostics() consumed by the overlay (round 77). */
export interface MlDiagnostics {
  modeSource: 'tflite' | 'heuristic';
  corrector: { gain: number; offset: number; n: number };
  verdict: { mlBetter: boolean; improvementFrac: number } | null;
  drift?: { score: number; drifted: boolean; n: number };
  rejectedFixes?: number;
}

export function MlOverlay({ estimate, units, diag }: { estimate: SpeedEstimate; units: 'kmh' | 'mph'; diag?: MlDiagnostics }) {
  const errAccum = useRef({ sum: 0, n: 0 });
  const [mad, setMad] = useState<number | null>(null);

  useEffect(() => {
    // Only score ML-vs-GPS when both exist and GPS is fresh (the honest reference).
    if (estimate.mlMps != null && estimate.rawGpsMps != null && estimate.gpsAgeMs < 2000) {
      errAccum.current.sum += Math.abs(estimate.mlMps - estimate.rawGpsMps);
      errAccum.current.n += 1;
      setMad(errAccum.current.sum / errAccum.current.n);
    }
  }, [estimate]);

  const unit = units === 'kmh' ? 'km/h' : 'mph';
  const fmt = (v: number | null) => (v == null ? '—' : mpsToDisplay(v, units).toFixed(1));

  return (
    <View style={styles.box}>
      <Text style={styles.title}>ML evaluation</Text>
      <Row label="Fused (shown)" value={`${fmt(estimate.speedMps)} ${unit}`} color="#fff" />
      <Row label="Raw GPS" value={`${fmt(estimate.rawGpsMps)} ${unit}`} color="#37e6a0" />
      <Row label="ML model" value={`${fmt(estimate.mlMps)} ${unit}`} color="#5db4ff" />
      <Row label="Kalman" value={`${fmt(estimate.kalmanMps)} ${unit}`} color="#ffb84d" />
      <View style={styles.divider} />
      <Row
        label="ML vs GPS (MAD)"
        value={mad == null ? 'collecting…' : `${mpsToDisplay(mad, units).toFixed(2)} ${unit}`}
        color="#9aa5b8"
      />
      {diag && (
        <>
          <View style={styles.divider} />
          <Row label="Classifier" value={diag.modeSource === 'tflite' ? 'TFLite HAR' : 'heuristic'} color="#9aa5b8" />
          <Row
            label="Online correction"
            value={diag.corrector.n < 5 ? 'learning…' : `×${diag.corrector.gain.toFixed(2)} ${diag.corrector.offset >= 0 ? '+' : ''}${diag.corrector.offset.toFixed(2)}`}
            color="#c9a7ff"
          />
          <Row
            label="ML vs Kalman"
            value={diag.verdict == null ? 'collecting…' : diag.verdict.mlBetter ? `ML better ${(diag.verdict.improvementFrac * 100).toFixed(0)}%` : 'baseline ahead'}
            color={diag.verdict?.mlBetter ? '#37e6a0' : '#ffb84d'}
          />
          {diag.drift && diag.drift.n > 0 && (
            <Row
              label="Sensor drift"
              value={diag.drift.drifted ? `⚠ ${diag.drift.score.toFixed(2)}σ` : `ok (${diag.drift.score.toFixed(2)}σ)`}
              color={diag.drift.drifted ? '#ff6b6b' : '#9aa5b8'}
            />
          )}
          {diag.rejectedFixes != null && diag.rejectedFixes > 0 && (
            <Row label="Rejected GPS fixes" value={`${diag.rejectedFixes}`} color="#ffb84d" />
          )}
        </>
      )}
    </View>
  );
}

function Row({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 14, width: 300, gap: 6, borderWidth: 1, borderColor: '#1b2233' },
  title: { color: '#9aa5b8', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: '#9aa5b8', fontSize: 13 },
  value: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  divider: { height: 1, backgroundColor: '#1b2233', marginVertical: 4 },
});
