import type { StepSkipRule } from '@/core/guides/types';

export function skipRuleForToggle(skip: boolean): StepSkipRule | undefined {
  return skip ? { mode: 'manual' } : undefined;
}
