import { i18n } from '@mimik/core/env';

const REASON_KEYS: Record<string, string> = {
  'frame-not-found': 'replay.reasonFrameNotFound',
  'wrong-page': 'replay.reasonWrongPage',
  'locator-miss': 'replay.reasonLocatorMiss',
  'not-visible': 'replay.reasonNotVisible',
  'secret-field': 'replay.reasonSecretField',
  'not-a-field': 'replay.reasonNotAField',
  disabled: 'replay.reasonDisabled',
  'unsupported-action': 'replay.reasonUnsupportedAction',
  'unsupported-key': 'replay.reasonUnsupportedKey',
  'typed-text-missing': 'replay.reasonTypedTextMissing',
  'no-value-provided': 'replay.reasonNoValueProvided',
  'assertion-failed': 'replay.reasonAssertionFailed',
};

export function replayReasonLabel(reason: string): string {
  return i18n.t(REASON_KEYS[reason] ?? 'replay.reasonUnsupportedAction');
}
