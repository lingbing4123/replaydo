import type { Step } from '@/core/guides/types';
import { skipRuleFor } from './step-skip';

export function effectiveSteps(steps: readonly Step[]): Step[] {
  return steps.filter((step) => skipRuleFor(step) === null);
}
