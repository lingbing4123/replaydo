import type { ReplayFailureReason } from './replay-failure-reason';

export class ActionFailed extends Error {
  readonly reason: ReplayFailureReason;

  constructor(reason: ReplayFailureReason, detail?: string) {
    super(detail ? `${reason}: ${detail}` : reason);
    this.name = 'ActionFailed';
    this.reason = reason;
  }
}
