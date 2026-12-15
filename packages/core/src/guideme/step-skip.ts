import type { Step, StepSkipRule } from '@/core/guides/types';

export function skipRuleFor(step: Step): StepSkipRule | null {
  const stored = step.skipRule;
  if (stored?.skip === false) return null;
  return stored ?? null;
}
