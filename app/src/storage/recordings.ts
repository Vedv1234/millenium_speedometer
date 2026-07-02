import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImuSample, GpsFix, SessionRecord, RecordedWindow, TransportMode } from '../types';
import { buildWindow } from '../ml/windowing';
import meta from '../../assets/models/model_meta.json';

const GOOD_GPS_M = meta.speed.good_gps_accuracy_m;
const HOP_MS = (meta.sampling.hop_size / meta.sampling.sample_rate_hz) * 1000;
const INDEX_KEY = 'recordings:index';

/**
 * Accumulates labeled training windows during a recording session and persists them
 * locally (so data survives even in local-only mode). A window is emitted every HOP_MS;
 * its speed label is the latest GPS speed, marked "good" only when accuracy is high.
 */
export class SessionRecorder {
  private windows: RecordedWindow[] = [];
  private lastEmit = 0;
  readonly sessionId = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  readonly startedUtc = new Date().toISOString();

  constructor(public modeLabel: TransportMode | null = null) {}

  maybeCapture(now: number, imu: ImuSample[], lastGps: GpsFix | null): boolean {
    if (now - this.lastEmit < HOP_MS) return false;
    const w = buildWindow(imu, now);
    if (!w) return false;
    this.lastEmit = now;
    const good = !!lastGps && lastGps.hasSpeed && (lastGps.accuracyM ?? 999) <= GOOD_GPS_M;
    this.windows.push({
      tStart: now,
      imu: Array.from(w),
      gpsSpeedMps: lastGps?.speedMps ?? null,
      gpsAccuracyM: lastGps?.accuracyM ?? null,
      gpsIsGood: good,
    });
    return true;
  }

  get count(): number {
    return this.windows.length;
  }

  toRecord(): SessionRecord {
    return {
      sessionId: this.sessionId,
      startedUtc: this.startedUtc,
      modeLabel: this.modeLabel,
      windows: this.windows,
    };
  }

  async saveLocal(): Promise<void> {
    await AsyncStorage.setItem(`recording:${this.sessionId}`, JSON.stringify(this.toRecord()));
    const idx = await listLocalSessions();
    idx.push(this.sessionId);
    await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(idx));
  }
}

export async function listLocalSessions(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(INDEX_KEY);
  return raw ? (JSON.parse(raw) as string[]) : [];
}

export async function loadLocalSession(id: string): Promise<SessionRecord | null> {
  const raw = await AsyncStorage.getItem(`recording:${id}`);
  return raw ? (JSON.parse(raw) as SessionRecord) : null;
}
