import type { LocatorAttempt } from './locator';

export class LocatorMiss extends Error {
  readonly attempts: LocatorAttempt[];

  constructor(attempts: LocatorAttempt[], timeoutMs: number) {
    const tried = attempts.map((a) => `${a.strategy} ${a.selector} (${a.outcome})`).join('; ');
    super(`No visible element within ${timeoutMs}ms. ${tried}`);
    this.name = 'LocatorMiss';
    this.attempts = attempts;
  }
}
