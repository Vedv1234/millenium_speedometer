import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { verifyPin } from '../privacy/pin';
import { tap } from '../utils/haptics';
import { t } from '../i18n/strings';

/** Full-screen PIN gate shown when the app lock is enabled (features 10, 16). Localized. */
export function LockScreen({ pinHash, onUnlock, accent = '#5db4ff', locale = 'en' }: { pinHash: string; onUnlock: () => void; accent?: string; locale?: string }) {
  const [entry, setEntry] = useState('');
  const [error, setError] = useState(false);

  const press = (d: string) => {
    tap();
    setError(false);
    const next = (entry + d).slice(0, 8);
    setEntry(next);
    if (next.length >= 4 && verifyPin(next, pinHash)) {
      onUnlock();
      setEntry('');
    }
  };
  const submit = () => {
    if (verifyPin(entry, pinHash)) { onUnlock(); setEntry(''); }
    else { setError(true); setEntry(''); }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'];
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{t(locale, 'lock.enter')}</Text>
      <View style={styles.dots}>
        {Array.from({ length: Math.max(4, entry.length) }).map((_, i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i < entry.length ? accent : '#1b2233' }]} />
        ))}
      </View>
      {error && <Text style={styles.err}>{t(locale, 'lock.wrong')}</Text>}
      <View style={styles.pad}>
        {keys.map((k) => (
          <Pressable
            key={k}
            style={styles.key}
            accessibilityRole="button"
            accessibilityLabel={k === '⌫' ? t(locale, 'lock.delete') : k}
            onPress={() => {
              if (k === '⌫') { tap(); setEntry((e) => e.slice(0, -1)); }
              else if (k === 'OK') submit();
              else press(k);
            }}
          >
            <Text style={[styles.keyText, (k === 'OK' || k === '⌫') && { color: accent }]}>{k}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#06080f', alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 20 },
  dots: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  err: { color: '#ff6b6b', marginBottom: 8 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 260, justifyContent: 'center', gap: 12, marginTop: 12 },
  key: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#0b0f1a', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1b2233' },
  keyText: { color: '#fff', fontSize: 24, fontWeight: '700' },
});
