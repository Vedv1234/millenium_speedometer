import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { speak } from '../utils/speech';
import { tap } from '../utils/haptics';

/**
 * Work/rest interval training timer with spoken cues (feature 8). Self-contained: counts
 * down the current phase, announces phase changes, and loops until stopped.
 */
const WORK_OPTS = [30, 60, 120];
const REST_OPTS = [15, 30, 60];

export function IntervalTimer({ accent = '#5db4ff' }: { accent?: string }) {
  const [work, setWork] = useState(60);
  const [rest, setRest] = useState(30);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [remaining, setRemaining] = useState(60);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  const start = () => {
    tap();
    setRunning(true);
    setPhase('work');
    setRemaining(work);
    speak('Work');
    timer.current = setInterval(() => {
      setRemaining((r) => {
        if (r > 1) return r - 1;
        // phase switch
        const next = phaseRef.current === 'work' ? 'rest' : 'work';
        setPhase(next);
        speak(next === 'work' ? 'Work' : 'Rest');
        return next === 'work' ? work : rest;
      });
    }, 1000);
  };

  const stop = () => {
    tap();
    setRunning(false);
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Interval timer</Text>
      {running ? (
        <>
          <Text style={[styles.phase, { color: phase === 'work' ? accent : '#37e6a0' }]}>{phase.toUpperCase()}</Text>
          <Text style={styles.count}>{remaining}s</Text>
          <Pressable onPress={stop} style={[styles.btn, { backgroundColor: '#ff6b6b' }]}><Text style={styles.btnText}>Stop</Text></Pressable>
        </>
      ) : (
        <>
          <Row label="Work" value={work} opts={WORK_OPTS} onPick={setWork} accent={accent} />
          <Row label="Rest" value={rest} opts={REST_OPTS} onPick={setRest} accent={accent} />
          <Pressable onPress={start} style={[styles.btn, { backgroundColor: accent }]}><Text style={styles.btnText}>Start</Text></Pressable>
        </>
      )}
    </View>
  );
}

function Row({ label, value, opts, onPick, accent }: { label: string; value: number; opts: number[]; onPick: (n: number) => void; accent: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {opts.map((o) => (
          <Pressable key={o} onPress={() => onPick(o)} style={[styles.chip, value === o && { backgroundColor: accent, borderColor: accent }]}>
            <Text style={[styles.chipText, value === o && { color: '#06080f' }]}>{o}s</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 16, gap: 10, width: 300, alignItems: 'center' },
  title: { color: '#9aa5b8', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  phase: { fontSize: 18, fontWeight: '800' },
  count: { color: '#fff', fontSize: 48, fontWeight: '900', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  label: { color: '#cfd6e4', fontSize: 14 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#2a3346', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { color: '#9aa5b8', fontWeight: '700', fontSize: 12 },
  btn: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 40 },
  btnText: { color: '#06080f', fontWeight: '800', fontSize: 15 },
});
