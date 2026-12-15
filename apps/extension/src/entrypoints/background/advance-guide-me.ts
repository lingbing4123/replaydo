import { completeSession, getSession } from '@/core/guideme/session';
import type { GuideMeStepCompletedResponse } from '@/lib/messaging';
import { guideMeSteps } from './guide-me-steps';
import { moveToStep } from './move-to-step';

export async function advanceGuideMe(stepIndex: number): Promise<GuideMeStepCompletedResponse> {
  const session = await getSession();
  if (!session) return { advanced: false };

  const { effective } = await guideMeSteps(session.guideId);
  const next = effective.find((entry) => entry.at > stepIndex);
  if (!next) {
    await completeSession();
    return { advanced: true, completed: true };
  }

  await moveToStep(next, (replay) => {
    if (!replay) return replay;
    const wait = replay.singleStep || replay.status === 'paused';
    return { ...replay, released: null, singleStep: false, status: wait ? 'paused' : 'running' };
  });
  return { advanced: true };
}
