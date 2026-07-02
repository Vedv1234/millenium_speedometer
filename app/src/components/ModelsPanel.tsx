import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { modelStatusRows, statusLabel } from '../vision/modelCatalog';
import { modelVersion, hasSyncedModel } from '../vision/modelUris';
import { syncModels, syncVisionModels } from '../firebase/modelSync';
import { isFirebaseConfigured } from '../firebase/config';

/**
 * On-device models panel (integration round). Surfaces the learning loop: every model's delivery
 * state (bundled placeholder + its fallback, or a synced retrained version) and a "check for
 * updates" button that pulls the latest models from Firebase. Makes model delivery observable and
 * user-controllable instead of invisible. Self-contained so SettingsScreen needn't thread state.
 */
export function ModelsPanel() {
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const rows = modelStatusRows(modelVersion, hasSyncedModel);

  const refresh = async () => {
    setBusy(true);
    try {
      await syncModels();
      await syncVisionModels();
    } catch {
      // graceful — stays on bundled models
    }
    setBusy(false);
    setTick((t) => t + 1);
  };

  return (
    <View style={styles.wrap}>
      {rows.map((r) => (
        <View key={r.name} style={styles.row}>
          <View style={styles.left}>
            <View style={[styles.dot, { backgroundColor: r.synced ? '#37e6a0' : r.fallback === 'none' ? '#7a8699' : '#5db4ff' }]} />
            <Text style={styles.label}>{r.label}</Text>
          </View>
          <Text style={styles.status}>{statusLabel(r)}</Text>
        </View>
      ))}
      <Pressable style={[styles.action, !isFirebaseConfigured && styles.disabled]} disabled={!isFirebaseConfigured || busy} onPress={refresh}>
        {busy ? <ActivityIndicator color="#5db4ff" /> : <Text style={styles.actionText}>Check for model updates</Text>}
      </Pressable>
      {!isFirebaseConfigured && <Text style={styles.note}>Add Firebase config to download retrained models. Bundled models + classical/heuristic fallbacks work offline now.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  left: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { color: '#cdd6e4', fontSize: 13 },
  status: { color: '#7a8699', fontSize: 11 },
  action: { backgroundColor: '#141b2b', borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  disabled: { opacity: 0.5 },
  actionText: { color: '#5db4ff', fontWeight: '700', fontSize: 13 },
  note: { color: '#5b6577', fontSize: 11, lineHeight: 16 },
});
