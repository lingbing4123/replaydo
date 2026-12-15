import { effectiveSteps } from '@/core/guideme/effective-steps';
import { actionSteps } from '@/core/guides/blocks';
import { getStepsForGuide } from '@/core/guides/service';
import type { Step } from '@/core/guides/types';

export interface PlacedStep {
  step: Step;
  at: number;
}

export async function guideMeSteps(guideId: string): Promise<{
  all: Step[];
  effective: PlacedStep[];
}> {
  const all = actionSteps(await getStepsForGuide(guideId));
  const at = new Map(all.map((step, index) => [step, index]));
  const effective = effectiveSteps(all);
  return { all, effective: effective.map((step) => ({ step, at: at.get(step) ?? 0 })) };
}
