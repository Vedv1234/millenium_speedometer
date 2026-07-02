import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, Linking } from 'react-native';
import { useLocation } from '../sensors/useLocation';
import { useImu } from '../sensors/useImu';
import { SessionRecorder, listLocalSessions, loadLocalSession } from '../storage/recordings';
import { uploadSession } from '../firebase/upload';
import { isFirebaseConfigured } from '../firebase/config';
import { MODES, TransportMode } from '../types';
import { useSettings } from '../state/settings';
import { t } from '../i18n/strings';

/**
 * Data-collection screen: this is what makes the learning loop REAL. The user records
 * a session (optionally tagging the transport mode for HAR ground truth); windows with
 * good GPS get a speed label automatically. Sessions persist locally and upload to
 * Firebase for offline retraining.
 */
const TICK_MS = 200;

export function RecordScreen() {
  const { settings } = useSettings();
  const { fix, permission, error, retry } = useLocation();
  const { bufferRef } = useImu();
  const [recording, setRecording] = useState(false);
  const [mode, setMode] = useState<TransportMode | null>(null);
  const [count, setCount] = useState(0);
  const [sessions, setSessions] = useState<string[]>([]);
  const recorderRef = useRef<SessionRecorder | null>(null);

  useEffect(() => {
    listLocalSessions().then(setSessions);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => {
      const rec = recorderRef.current;
      if (!rec) return;
      if (rec.maybeCapture(Date.now(), bufferRef.current, fix)) setCount(rec.count);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [recording, bufferRef, fix]);

  const start = () => {
    recorderRef.current = new SessionRecorder(mode);
    setCount(0);
    setRecording(true);
  };

  const stop = async () => {
    setRecording(false);
    const rec = recorderRef.current;
    if (!rec || rec.count === 0) return;
    await rec.saveLocal();
    const record = rec.toRecord();
    let msg = `Saved ${rec.count} windows locally.`;
    if (isFirebaseConfigured) {
      const ok = await uploadSession(record);
      msg += ok ? ' Uploaded to Firebase.' : ' Upload failed (check rules/auth).';
    } else {
      msg += ' Firebase not configured — kept on device.';
    }
    Alert.alert('Session complete', msg);
    setSessions(await listLocalSessions());
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.h1}>{t(settings.locale, 'record.title')}</Text>
      <Text style={styles.p}>
        Tag the activity, hit record, and move. Windows with strong GPS become speed
        labels; your tag becomes the activity label. This is what the models learn from.
      </Text>

      <View style={styles.modes}>
        {MODES.map((m) => (
          <Pressable
            key={m}
            onPress={() => !recording && setMode(m === mode ? null : m)}
            style={[styles.chip, mode === m && styles.chipOn]}
          >
            <Text style={[styles.chipText, mode === m && styles.chipTextOn]}>{m}</Text>
          </Pressable>
        ))}
      </View>

      {!permission && (
        <View style={styles.permBanner}>
          <Text style={styles.permText}>
            {error ?? 'Requesting location…'} — GPS speed labels need location access. You can still
            record IMU-only data for activity labels.
          </Text>
          {error && (
            <View style={styles.permRow}>
              <Pressable style={styles.permBtn} onPress={retry}><Text style={styles.permBtnText}>{t(settings.locale, 'common.retry')}</Text></Pressable>
              <Pressable style={styles.permBtn} onPress={() => Linking.openSettings().catch(() => {})}><Text style={styles.permBtnText}>{t(settings.locale, 'common.openSettings')}</Text></Pressable>
            </View>
          )}
        </View>
      )}

      <Pressable onPress={recording ? stop : start} style={[styles.btn, recording && styles.btnStop]}>
        <Text style={styles.btnText}>{recording ? `${t(settings.locale, 'record.stop')} (${count})` : t(settings.locale, 'record.start')}</Text>
      </Pressable>

      <Text style={styles.status}>
        GPS: {fix?.speedMps != null ? `${(fix.speedMps * 3.6).toFixed(0)} km/h` : 'no fix'} ·{' '}
        {fix?.accuracyM != null ? `±${fix.accuracyM.toFixed(0)}m` : '—'}
      </Text>

      <Text style={styles.h2}>{t(settings.locale, 'record.saved')} ({sessions.length})</Text>
      {sessions.map((id) => (
        <SessionRow key={id} id={id} />
      ))}
    </ScrollView>
  );
}

function SessionRow({ id }: { id: string }) {
  const [info, setInfo] = useState<string>('');
  useEffect(() => {
    loadLocalSession(id).then((s) => {
      if (s) setInfo(`${s.windows.length} windows · ${s.modeLabel ?? 'untagged'}`);
    });
  }, [id]);
  return (
    <View style={styles.row}>
      <Text style={styles.rowId}>{id.slice(0, 18)}…</Text>
      <Text style={styles.rowInfo}>{info}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 14 },
  h1: { color: '#fff', fontSize: 22, fontWeight: '800' },
  h2: { color: '#cfd6e4', fontSize: 16, fontWeight: '700', marginTop: 16 },
  p: { color: '#9aa5b8', fontSize: 14, lineHeight: 20 },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#2a3346', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: '#5db4ff', borderColor: '#5db4ff' },
  chipText: { color: '#9aa5b8', fontWeight: '600' },
  chipTextOn: { color: '#06080f' },
  btn: { backgroundColor: '#37e6a0', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 8 },
  btnStop: { backgroundColor: '#ff6b6b' },
  btnText: { color: '#06080f', fontSize: 16, fontWeight: '800' },
  status: { color: '#9aa5b8', fontSize: 13, textAlign: 'center' },
  permBanner: { backgroundColor: 'rgba(255,107,107,0.12)', borderRadius: 10, padding: 12, gap: 8 },
  permText: { color: '#ffb4b4', fontSize: 13, lineHeight: 18 },
  permRow: { flexDirection: 'row', gap: 12 },
  permBtn: { borderWidth: 1, borderColor: '#ff6b6b', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 6 },
  permBtnText: { color: '#ff6b6b', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1b2233' },
  rowId: { color: '#cfd6e4', fontSize: 13 },
  rowInfo: { color: '#5b6577', fontSize: 13 },
});
