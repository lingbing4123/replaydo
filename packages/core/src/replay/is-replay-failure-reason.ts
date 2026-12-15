import type { ReplayFailureReason } from './replay-failure-reason';

const REASONS: ReplayFailureReason[] = [
  'frame-not-found',
  'wrong-page',
  'locator-miss',
  'not-visible',
  'secret-field',
  'not-a-field',
  'disabled',
  'unsupported-action',
  'unsupported-key',
  'typed-text-missing',
  'no-value-provided',
];

export function isReplayFailureReason(value: unknown): value is ReplayFailureReason {
  return typeof value === 'string' && (REASONS as string[]).includes(value);
}
