import { replayHolds } from '@/core/guideme/replay-holds';
import type { GuideMeSession } from '@/core/guideme/session';
import type { Step } from '@/core/guides/types';
import { TabMessage, type TabMessageType } from '@/lib/tab-messages';
import { failReplayStep } from './fail-replay-step';
import { guideMeTab } from './guide-me-tab';
import { resolveReplayFrame } from './resolve-replay-frame';
import { startReplayFrame } from './start-replay-frame';

export async function kickReplay(
  session: GuideMeSession,
  step: Step,
  navigated: boolean,
  type: TabMessageType = TabMessage.START_REPLAY,
): Promise<void> {
  if (!session.replay || replayHolds(session.replay, session.activeStepIndex)) return;
  const tab = await guideMeTab(session.tabId);
  if (!tab?.id) return;

  if (!step.frame) {
    await startReplayFrame(tab.id, 0, type);
    return;
  }

  const frameId = await resolveReplayFrame(tab.id, step.frame.url);
  if (frameId !== null) await startReplayFrame(tab.id, frameId, type);
  else if (!navigated) await failReplayStep(session.activeStepIndex, 'frame-not-found');
}
