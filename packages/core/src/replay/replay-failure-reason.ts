export type ReplayFailureReason =
  | 'frame-not-found'
  | 'wrong-page'
  | 'locator-miss'
  | 'not-visible'
  | 'secret-field'
  | 'not-a-field'
  | 'disabled'
  | 'unsupported-action'
  | 'unsupported-key'
  | 'typed-text-missing'
  | 'no-value-provided'
  | 'assertion-failed';
