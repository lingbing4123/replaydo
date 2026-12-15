import { describe, expect, it } from 'vitest';
import { clampStepDelayMs } from '../clamp-step-delay';
import { readStepDelayMs } from '../read-step-delay';
import { STEP_DELAY } from '../step-delay';

describe('the delay before each replayed step', () => {
  it('is one second unless a usable value was saved', () => {
    expect(STEP_DELAY.defaultMs).toBe(1000);
    for (const saved of [undefined, null, 'fast', Number.NaN, {}]) {
      expect(readStepDelayMs(saved)).toBe(1000);
    }
  });

  it('keeps a saved delay as it is', () => {
    expect(readStepDelayMs(0)).toBe(0);
    expect(readStepDelayMs(500)).toBe(500);
    expect(readStepDelayMs(2500)).toBe(2500);
  });

  it('pulls an out-of-range value back inside the range', () => {
    expect(readStepDelayMs(-4)).toBe(0);
    expect(readStepDelayMs(999_999)).toBe(30_000);
  });

  it('moves in half seconds from the control and stops at both ends', () => {
    expect(clampStepDelayMs(1000 + STEP_DELAY.stepMs)).toBe(1500);
    expect(clampStepDelayMs(500 - STEP_DELAY.stepMs)).toBe(0);
    expect(clampStepDelayMs(-500)).toBe(0);
    expect(clampStepDelayMs(30_500)).toBe(30_000);
  });
});
