import { buildWindow } from '../src/ml/windowing';
import { ImuSample } from '../src/types';
import fixture from '../../shared/fixtures/window_fixture.json';
import meta from '../assets/models/model_meta.json';

describe('buildWindow (train/serve parity)', () => {
  it('produces a window of the contracted shape', () => {
    const samples = fixture.samples as ImuSample[];
    const w = buildWindow(samples, fixture.endTime);
    expect(w).not.toBeNull();
    expect(w!.length).toBe(meta.sampling.window_size * meta.sampling.channels.length);
  });

  it('matches the Python reference at the resting endpoint', () => {
    const samples = fixture.samples as ImuSample[];
    const w = buildWindow(samples, fixture.endTime);
    const ch = meta.sampling.channels.length;
    // The window ends at fixture.endTime, whose sample is at rest (az ~ 9.81).
    const lastAz = w![(meta.sampling.window_size - 1) * ch + 2];
    expect(Number.isFinite(lastAz)).toBe(true);
    expect(lastAz).toBeCloseTo(9.81, 1);
  });

  it('linearly interpolates onto the 50Hz grid (exact on a linear ramp)', () => {
    // ax = 0.001*t over [0,4000]. Linear interp of a linear signal is exact.
    const samples: ImuSample[] = [];
    for (let t = 0; t <= 4000; t += 100) {
      samples.push({ t, ax: 0.001 * t, ay: 0, az: 0, gx: 0, gy: 0, gz: 0 });
    }
    const w = buildWindow(samples, 4000);
    const ch = meta.sampling.channels.length;
    const win = meta.sampling.window_size;
    const dt = 1000 / meta.sampling.sample_rate_hz;
    const tStart = 4000 - (win - 1) * dt;
    expect(w![0 * ch + 0]).toBeCloseTo(0.001 * tStart, 4); // first row
    expect(w![(win - 1) * ch + 0]).toBeCloseTo(4.0, 4); // last row at t=4000
  });
});
