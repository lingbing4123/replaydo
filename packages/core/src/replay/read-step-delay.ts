import { clampStepDelayMs } from './clamp-step-delay';
import { STEP_DELAY } from './step-delay';

export function readStepDelayMs(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? clampStepDelayMs(value) : STEP_DELAY.defaultMs;
}
