import { updateSession } from '@/core/guideme/update-session';
import type { ReplayFailureReason } from '@/core/replay/replay-failure-reason';
import { captureVisibleTab } from '@/lib/browser-api/capture-visible-tab';

export async function failReplayStep(stepIndex: number, reason: ReplayFailureReason): Promise<void> {
  await updateSession((session) => {
    const replay = session.replay;
    if (replay?.status !== 'running' || session.activeStepIndex !== stepIndex) return session;
    const failures = replay.failures.filter((failure) => failure.stepIndex !== stepIndex);
    return { ...session, replay: { ...replay, status: 'manual', failures: [...failures, { stepIndex, reason }] } };
  });
  let screenshot: string | null = null;
  try {
    screenshot = await captureVisibleTab('jpeg', 80);
  } catch {
    screenshot = null;
  }
  if (!screenshot) return;
  await updateSession((session) => {
    const replay = session.replay;
    if (!replay) return session;
    const failures = replay.failures.map((failure) =>
      failure.stepIndex === stepIndex ? { ...failure, screenshot } : failure,
    );
    return { ...session, replay: { ...replay, failures } };
  });
}
