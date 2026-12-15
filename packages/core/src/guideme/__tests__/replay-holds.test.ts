import { describe, expect, it } from 'vitest';
import { initialReplay } from '../initial-replay';
import { replayHolds } from '../replay-holds';

describe('replayHolds', () => {
  it('holds every step when no replay is attached', () => {
    expect(replayHolds(undefined, 0)).toBe(true);
    expect(replayHolds(initialReplay(), 0)).toBe(false);
  });

  it('holds while paused, waiting for the user or stepping one at a time', () => {
    const replay = initialReplay();
    expect(replayHolds({ ...replay, status: 'paused' }, 0)).toBe(true);
    expect(replayHolds({ ...replay, status: 'manual' }, 0)).toBe(true);
  });

  it('stops at a breakpoint until that step is released', () => {
    const replay = { ...initialReplay(), breakpoints: [2] };

    expect(replayHolds(replay, 1)).toBe(false);
    expect(replayHolds(replay, 2)).toBe(true);
    expect(replayHolds({ ...replay, released: 1 }, 2)).toBe(true);
    expect(replayHolds({ ...replay, released: 2 }, 2)).toBe(false);
    expect(replayHolds({ ...replay, released: 2 }, 3)).toBe(false);
  });
});
