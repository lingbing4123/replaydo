import { localStorage } from '@/core/env';
import { initialReplay } from '@/core/guideme/initial-replay';
import { replayHolds } from '@/core/guideme/replay-holds';
import { isSamePage } from '@/core/guideme/same-page';
import { getSession } from '@/core/guideme/session';
import { updateSession } from '@/core/guideme/update-session';
import type { Step } from '@/core/guides/types';
import { sendMessageToTab } from '@/lib/browser-api/send-message-to-tab';
import type { ReplayResponse, StartGuideMeResponse, StartReplayData } from '@/lib/messaging';
import { TabMessage, type TabMessageType } from '@/lib/tab-messages';
import { failReplayStep } from './fail-replay-step';
import { guideMeTab } from './guide-me-tab';
import { kickReplay } from './replay-kick';
import { resolveReplayFrame } from './resolve-replay-frame';
import { startGuideMe } from './start-guide-me';
import { startReplayFrame } from './start-replay-frame';
import { watchReplayFrame } from './watch-replay-frame';

interface ReplaySender {
  tab?: { id?: number };
  frameId?: number;
  url?: string;
}

const NOT_RUNNING: ReplayResponse = { ok: false, error: 'not-running' };

async function activeStep(): Promise<Step | null> {
  return (await localStorage.get(['guideMeStep'])).guideMeStep ?? null;
}

export const replayControl = {
  async start(data: StartReplayData): Promise<StartGuideMeResponse> {
    if (data.guideId) return startGuideMe({ guideId: data.guideId, mode: 'auto', overrides: data.overrides });
    const session = await updateSession((current) =>
      current.replay ? current : { ...current, replay: initialReplay() },
    );
    const step = session ? await activeStep() : null;
    if (!session || !step) return { started: false, error: 'No session' };
    await kickReplay(session, step, false);
    return { started: true };
  },

  async pause(): Promise<ReplayResponse> {
    const session = await updateSession((current) =>
      current.replay ? { ...current, replay: { ...current.replay, status: 'paused', singleStep: false } } : current,
    );
    if (!session?.replay) return NOT_RUNNING;
    await this.tell(session.tabId, TabMessage.PAUSE_REPLAY);
    return { ok: true };
  },

  resume(): Promise<ReplayResponse> {
    return this.release(false);
  },

  step(): Promise<ReplayResponse> {
    return this.release(true);
  },

  async stop(): Promise<ReplayResponse> {
    const before = await getSession();
    if (!before?.replay) return NOT_RUNNING;
    await updateSession((current) => {
      const { replay: _replay, ...guide } = current;
      return guide;
    });
    await this.tell(before.tabId, TabMessage.STOP_REPLAY);
    return { ok: true };
  },

  async breakpoint(stepIndex: number, on: boolean): Promise<ReplayResponse> {
    const session = await updateSession((current) => {
      if (!current.replay) return current;
      const breakpoints = current.replay.breakpoints.filter((at) => at !== stepIndex);
      return { ...current, replay: { ...current.replay, breakpoints: on ? [...breakpoints, stepIndex] : breakpoints } };
    });
    return session?.replay ? { ok: true } : NOT_RUNNING;
  },

  async sync(sender: ReplaySender): Promise<void> {
    const session = await getSession();
    if (!session?.active || !session.replay || replayHolds(session.replay, session.activeStepIndex)) return;
    const tabId = sender.tab?.id;
    if (tabId === undefined || (session.tabId !== undefined && session.tabId !== tabId)) return;
    const step = await activeStep();
    if (!step) return;

    if (step.frame) {
      const frameId = await resolveReplayFrame(tabId, step.frame.url);
      if (frameId !== null) await startReplayFrame(tabId, frameId);
      else if (sender.frameId === 0) await watchReplayFrame(tabId, step, session.activeStepIndex);
      return;
    }
    if (sender.frameId !== 0) return;
    if (isSamePage(sender.url, step.url)) await startReplayFrame(tabId, 0);
    else await failReplayStep(session.activeStepIndex, 'wrong-page');
  },

  async release(singleStep: boolean): Promise<ReplayResponse> {
    const session = await updateSession((current) =>
      current.replay
        ? {
            ...current,
            replay: { ...current.replay, status: 'running', singleStep, released: current.activeStepIndex },
          }
        : current,
    );
    const step = session ? await activeStep() : null;
    if (!session?.replay || !step) return NOT_RUNNING;
    const type = singleStep ? TabMessage.STEP_REPLAY : TabMessage.RESUME_REPLAY;
    await kickReplay(session, step, false, type);
    return { ok: true };
  },

  async tell(tabId: number | undefined, type: TabMessageType): Promise<void> {
    const tab = await guideMeTab(tabId);
    if (tab?.id) await sendMessageToTab(tab.id, { type }).catch(() => {});
  },
};
