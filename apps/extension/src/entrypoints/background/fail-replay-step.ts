import { updateSession } from '@/core/guideme/update-session';
import type { ReplayFailureReason } from '@/core/replay/replay-failure-reason';

export async function failReplayStep(stepIndex: number, reason: ReplayFailureReason): Promise<void> {
  await updateSession((session) => {
    const replay = session.replay;
    if (replay?.status !== 'running' || session.activeStepIndex !== stepIndex) return session;
    const failures = replay.failures.filter((failure) => failure.stepIndex !== stepIndex);
    return { ...session, replay: { ...replay, status: 'manual', failures: [...failures, { stepIndex, reason }] } };
  });
}
