import type { Step } from '@/core/guides/types';

type TypingStep = Pick<Step, 'action' | 'inputValue' | 'inputRedacted'>;

export function inputWasRedacted(step: TypingStep, bundleRemovedTypedText: boolean): boolean {
  if (step.action !== 'input' || step.inputValue !== undefined) return false;
  return step.inputRedacted === true || bundleRemovedTypedText;
}
