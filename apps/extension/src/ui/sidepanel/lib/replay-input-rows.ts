import { effectiveSteps } from '@/core/guideme/effective-steps';
import { secretFieldReason } from '@/core/guideme/secret-field';
import { actionSteps, stepNumbers } from '@/core/guides/blocks';
import type { Step } from '@/core/guides/types';

export interface ReplayInputRow {
  step: Step;
  number: number;
  recorded: string | null;
}

export function replayInputRows(steps: readonly Step[]): ReplayInputRow[] {
  const numbers = stepNumbers([...steps]);
  return effectiveSteps(actionSteps([...steps]))
    .filter((step) => step.action === 'input')
    .filter((step) => !step.elementMeta || secretFieldReason(step.elementMeta) === null)
    .map((step) => ({ step, number: numbers.get(step.id) ?? 0, recorded: step.inputValue ?? null }));
}
