jest.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: (k: string) => Promise.resolve(store[k] ?? null),
      setItem: (k: string, v: string) => { store[k] = v; return Promise.resolve(); },
      removeItem: (k: string) => { delete store[k]; return Promise.resolve(); },
      clear: () => { store = {}; return Promise.resolve(); },
    },
  };
});

import { addPendingId, removePendingId, markTripPending, loadPendingIds, pendingUploadCount, flushPendingUploads } from '../src/storage/pendingUploads';
import AsyncStorage from '@react-native-async-storage/async-storage';

describe('pending-upload queue model', () => {
  it('adds without duplicates and caps to max (drops oldest)', () => {
    expect(addPendingId([], 'a')).toEqual(['a']);
    expect(addPendingId(['a'], 'a')).toEqual(['a']); // dedup
    expect(addPendingId(['a', 'b'], 'a')).toEqual(['b', 'a']); // re-adding moves to newest
    expect(addPendingId(['a', 'b', 'c'], 'd', 3)).toEqual(['b', 'c', 'd']); // cap drops oldest
  });
  it('removes ids', () => {
    expect(removePendingId(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    expect(removePendingId(['a'], 'x')).toEqual(['a']);
  });
});

describe('pending-upload persistence + flush', () => {
  beforeEach(async () => { await AsyncStorage.clear(); });

  it('persists pending trips and counts them', async () => {
    await markTripPending('t1');
    await markTripPending('t2');
    await markTripPending('t1'); // dedup
    expect(await loadPendingIds()).toEqual(['t2', 't1']);
    expect(await pendingUploadCount()).toBe(2);
  });

  it('flush uploads successes and keeps failures queued', async () => {
    await markTripPending('ok1');
    await markTripPending('fail');
    await markTripPending('ok2');
    const uploader = async (id: string) => id !== 'fail';
    const res = await flushPendingUploads(uploader);
    expect(res.uploaded).toBe(2);
    expect(res.remaining).toBe(1);
    expect(await loadPendingIds()).toEqual(['fail']);
  });

  it('a thrown uploader keeps the id queued', async () => {
    await markTripPending('boom');
    const res = await flushPendingUploads(async () => { throw new Error('offline'); });
    expect(res.uploaded).toBe(0);
    expect(await loadPendingIds()).toEqual(['boom']);
  });

  it('flush on an empty queue is a no-op', async () => {
    const res = await flushPendingUploads(async () => true);
    expect(res).toEqual({ uploaded: 0, remaining: 0 });
  });
});
