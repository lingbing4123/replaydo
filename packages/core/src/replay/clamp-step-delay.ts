import { STEP_DELAY } from './step-delay';

export function clampStepDelayMs(ms: number): number {
  return Math.min(STEP_DELAY.maxMs, Math.max(STEP_DELAY.minMs, ms));
}
