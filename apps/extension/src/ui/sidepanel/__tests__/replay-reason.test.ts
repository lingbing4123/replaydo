import { describe, expect, it } from 'vitest';
import { replayReasonLabel } from '../lib/replay-reason';

describe('replayReasonLabel', () => {
  it('names the reason a step was handed back', () => {
    expect(replayReasonLabel('locator-miss')).toBe('replay.reasonLocatorMiss');
    expect(replayReasonLabel('typed-text-missing')).toBe('replay.reasonTypedTextMissing');
    expect(replayReasonLabel('secret-field')).toBe('replay.reasonSecretField');
    expect(replayReasonLabel('assertion-failed')).toBe('replay.reasonAssertionFailed');
  });

  it('falls back to a generic reason for one it does not know', () => {
    expect(replayReasonLabel('something-new')).toBe('replay.reasonUnsupportedAction');
  });
});
