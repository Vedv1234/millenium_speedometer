import { normalizeAngle, turnDirection, turnArrow, detectTurns, upcomingTurn, turnInstruction } from '../src/course/turns';
import type { RoutePoint } from '../src/types';

const pt = (lat: number, lon: number): RoutePoint => ({ t: 0, lat, lon, speedMps: 5, alt: null });

describe('angle helpers', () => {
  it('normalizeAngle wraps to (-180,180]', () => {
    expect(normalizeAngle(350)).toBe(-10);
    expect(normalizeAngle(-350)).toBe(10);
    expect(normalizeAngle(90)).toBe(90);
  });
  it('turnDirection by sign/magnitude', () => {
    expect(turnDirection(5)).toBe('straight');
    expect(turnDirection(90)).toBe('right');
    expect(turnDirection(-90)).toBe('left');
    expect(turnDirection(170)).toBe('u-turn');
    expect(turnArrow('left')).toBe('↰');
  });
});

describe('detectTurns', () => {
  it('finds a ~90° turn on an L-shaped route', () => {
    // East along lat=0 then north along lon=0.005 — a left turn (heading 90°→0°, delta −90).
    const east = Array.from({ length: 6 }, (_, i) => pt(0, i * 0.001));      // 0..0.005 E
    const north = Array.from({ length: 6 }, (_, i) => pt((i + 1) * 0.001, 0.005)); // turn N
    const turns = detectTurns([...east, ...north], 30, 15);
    expect(turns.length).toBeGreaterThanOrEqual(1);
    expect(['left', 'right']).toContain(turns[0].direction);
    expect(Math.abs(turns[0].deltaDeg)).toBeGreaterThan(60);
  });
  it('a straight route has no turns', () => {
    const straight = Array.from({ length: 10 }, (_, i) => pt(0, i * 0.001));
    expect(detectTurns(straight, 30, 15)).toEqual([]);
  });
});

describe('upcoming turn & instruction', () => {
  const turns = [
    { distanceM: 100, deltaDeg: 90, direction: 'right' as const },
    { distanceM: 500, deltaDeg: -90, direction: 'left' as const },
  ];
  it('returns the next turn within lookahead', () => {
    const up = upcomingTurn(turns, 30, 200)!;
    expect(up.turn.distanceM).toBe(100);
    expect(up.inM).toBe(70);
    expect(upcomingTurn(turns, 300, 100)).toBeNull(); // none within 100m
  });
  it('instruction text', () => {
    expect(turnInstruction(turns[0], 120)).toBe('Turn right in 120 m');
    expect(turnInstruction(turns[0], 5)).toBe('Turn right now');
  });
});
