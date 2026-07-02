import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Accelerometer, Gyroscope, Magnetometer } from 'expo-sensors';

/**
 * Live sensor diagnostics (feature 16): raw accelerometer, gyroscope and magnetometer
 * readings at a low refresh rate. Useful for verifying the IMU works and is calibrated.
 * Subscribes only while mounted so it doesn't drain battery in the background.
 */
const G = 9.80665;

export function SensorDiagnostics() {
  const [acc, setAcc] = useState({ x: 0, y: 0, z: 0 });
  const [gyr, setGyr] = useState({ x: 0, y: 0, z: 0 });
  const [mag, setMag] = useState({ x: 0, y: 0, z: 0 });

  useEffect(() => {
    Accelerometer.setUpdateInterval(200);
    Gyroscope.setUpdateInterval(200);
    Magnetometer.setUpdateInterval(200);
    const a = Accelerometer.addListener(setAcc);
    const g = Gyroscope.addListener(setGyr);
    const m = Magnetometer.addListener(setMag);
    return () => {
      a.remove();
      g.remove();
      m.remove();
    };
  }, []);

  const accMag = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z) * G;

  return (
    <View style={styles.box}>
      <Row label="Accel (m/s²)" v={`${(acc.x * G).toFixed(1)}, ${(acc.y * G).toFixed(1)}, ${(acc.z * G).toFixed(1)}`} />
      <Row label="  |a|" v={`${accMag.toFixed(2)} (≈g)`} />
      <Row label="Gyro (rad/s)" v={`${gyr.x.toFixed(2)}, ${gyr.y.toFixed(2)}, ${gyr.z.toFixed(2)}`} />
      <Row label="Mag (µT)" v={`${mag.x.toFixed(1)}, ${mag.y.toFixed(1)}, ${mag.z.toFixed(1)}`} />
    </View>
  );
}

function Row({ label, v }: { label: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#0b0f1a', borderRadius: 12, padding: 12, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: '#9aa5b8', fontSize: 13 },
  value: { color: '#cfd6e4', fontSize: 13, fontVariant: ['tabular-nums'] },
});
