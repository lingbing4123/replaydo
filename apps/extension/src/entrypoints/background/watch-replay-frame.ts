import { getSession } from '@/core/guideme/session';
import type { Step } from '@/core/guides/types';
import { abortableSleep } from '@/core/replay/abortable-sleep';
import { failReplayStep } from './fail-replay-step';
import { resolveReplayFrame } from './resolve-replay-frame';
import { startReplayFrame } from './start-replay-frame';

const FRAME_WAIT_MS = 10_000;
const FRAME_POLL_MS = 500;

export async function watchReplayFrame(tabId: number, step: Step, stepIndex: number): Promise<void> {
  const url = step.frame?.url;
  if (!url) return;
  const deadline = Date.now() + FRAME_WAIT_MS;

  while (Date.now() < deadline) {
    const session = await getSession();
    if (!session?.active || session.activeStepIndex !== stepIndex) return;
    const frameId = await resolveReplayFrame(tabId, url);
    if (frameId !== null) {
      await startReplayFrame(tabId, frameId);
      return;
    }
    await abortableSleep(FRAME_POLL_MS);
  }
  await failReplayStep(stepIndex, 'frame-not-found');
}
