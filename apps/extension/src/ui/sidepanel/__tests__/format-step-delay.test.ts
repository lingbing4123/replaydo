import { describe, expect, it } from 'vitest';
import { formatStepDelay } from '../lib/format-step-delay';

const seconds = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

describe('formatStepDelay', () => {
  it('shows whole seconds without decimals', () => {
    expect(formatStepDelay(0)).toBe(seconds.format(0));
    expect(formatStepDelay(1000)).toBe(seconds.format(1));
    expect(formatStepDelay(5000)).toBe(seconds.format(5));
  });

  it('keeps half a second visible', () => {
    expect(formatStepDelay(500)).not.toBe(seconds.format(0));
    expect(formatStepDelay(500)).toBe(seconds.format(0.5));
    expect(formatStepDelay(1500)).toBe(seconds.format(1.5));
  });
});
