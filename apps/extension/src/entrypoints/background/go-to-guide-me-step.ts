import { getSession } from '@/core/guideme/session';
import type { GuideMe_GoToResponse } from '@/lib/messaging';
import { guideMeSteps } from './guide-me-steps';
import { moveToStep } from './move-to-step';

export async function goToGuideMeStep(stepIndex: number): Promise<GuideMe_GoToResponse> {
  const session = await getSession();
  if (!session) return { moved: false };

  const { all, effective } = await guideMeSteps(session.guideId);
  const target = all[stepIndex];
  if (!target || !effective.some((entry) => entry.at === stepIndex)) return { moved: false };

  await moveToStep({ step: target, at: stepIndex }, (replay) =>
    replay
      ? { ...replay, released: null, singleStep: false, status: replay.status === 'manual' ? 'running' : replay.status }
      : replay,
  );
  return { moved: true };
}
