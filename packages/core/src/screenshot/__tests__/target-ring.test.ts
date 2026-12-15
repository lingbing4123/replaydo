import { describe, expect, it } from 'vitest';
import { MIN_TARGET_RING_PX, TARGET_RADIUS, targetRing } from '../target-ring';

describe('targetRing', () => {
  it('leaves an ordinary element alone apart from the fixed corner radius', () => {
    expect(targetRing({ x: 10, y: 20, width: 200, height: 90 })).toEqual({
      x: 10,
      y: 20,
      width: 200,
      height: 90,
      radius: TARGET_RADIUS,
    });
  });

  it('grows a tiny element to a box that still reads as a rounded frame', () => {
    const ring = targetRing({ x: 100, y: 100, width: 4, height: 10 });

    expect(ring.width).toBe(MIN_TARGET_RING_PX);
    expect(ring.height).toBe(MIN_TARGET_RING_PX);
    expect(ring.radius).toBe(MIN_TARGET_RING_PX / 2);
    expect(ring.x).toBe(100 - (MIN_TARGET_RING_PX - 4) / 2);
    expect(ring.y).toBe(100 - (MIN_TARGET_RING_PX - 10) / 2);
  });

  it('keeps the corner radius inside half of the shorter side', () => {
    const ring = targetRing({ x: 0, y: 0, width: 40, height: 18 });

    expect(ring.radius).toBe(9);
    expect(ring.radius).toBeLessThanOrEqual(Math.min(ring.width, ring.height) / 2);
  });
});
