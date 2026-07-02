/**
 * Sensor sample-rate analysis (round 78). The windowing spec assumes a fixed 50 Hz grid;
 * if the device actually delivers a different rate, or drops samples, the resampled
 * windows degrade and train/serve skew creeps in. These pure helpers measure the real rate
 * and its health from a buffer of timestamps (ms). Pure + testable.
 */
export interface SampleRateReport {
  hz: number; // estimated actual rate
  medianDtMs: number;
  jitterMs: number; // std of inter-sample intervals
  droppedFraction: number; // fraction of expected samples missing vs targetHz
  healthy: boolean;
}

export function analyzeSampleRate(timestampsMs: number[], targetHz = 50): SampleRateReport {
  if (timestampsMs.length < 3) {
    return { hz: 0, medianDtMs: 0, jitterMs: 0, droppedFraction: 1, healthy: false };
  }
  const dts: number[] = [];
  for (let i = 1; i < timestampsMs.length; i++) dts.push(timestampsMs[i] - timestampsMs[i - 1]);
  const sorted = [...dts].sort((a, b) => a - b);
  const medianDtMs = sorted[Math.floor(sorted.length / 2)];
  const mean = dts.reduce((a, b) => a + b, 0) / dts.length;
  const jitterMs = Math.sqrt(dts.reduce((a, b) => a + (b - mean) ** 2, 0) / dts.length);
  const hz = medianDtMs > 0 ? 1000 / medianDtMs : 0;

  // Dropped: how many extra target-period gaps appear inside the actual intervals.
  const targetDt = 1000 / targetHz;
  const span = timestampsMs[timestampsMs.length - 1] - timestampsMs[0];
  const expected = span / targetDt;
  const actual = timestampsMs.length - 1;
  const droppedFraction = expected > 0 ? Math.max(0, (expected - actual) / expected) : 1;

  const healthy = hz >= targetHz * 0.7 && droppedFraction < 0.2 && jitterMs < targetDt;
  return { hz, medianDtMs, jitterMs, droppedFraction, healthy };
}
