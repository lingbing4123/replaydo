import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { initialReplay } from '@/core/guideme/initial-replay';
import type { GuideMeSession, ReplayState } from '@/core/guideme/session';
import type { Step } from '@/core/guides/types';

const harness = vi.hoisted(() => ({
  frames: [] as { frameId: number; type: string }[],
  tabs: [] as string[],
  allFrames: [] as { frameId: number; url: string }[],
  captureVisibleTab: vi.fn(),
}));

vi.mock('@/lib/browser-api/capture-visible-tab', () => ({
  captureVisibleTab: (...args: unknown[]) => harness.captureVisibleTab(...args),
}));

vi.mock('@/lib/browser-api/send-message-to-frame', () => ({
  sendMessageToFrame: (_tabId: number, frameId: number, msg: { type: string }) => {
    harness.frames.push({ frameId, type: msg.type });
    return Promise.resolve({});
  },
}));
vi.mock('@/lib/browser-api/send-message-to-tab', () => ({
  sendMessageToTab: (_tabId: number, msg: { type: string }) => {
    harness.tabs.push(msg.type);
    return Promise.resolve({});
  },
}));
vi.mock('@/lib/browser-api/get-active-tab', () => ({ getActiveTab: () => Promise.resolve({ id: 99 }) }));
vi.mock('@/lib/browser-api/get-tab', () => ({ getTab: () => Promise.reject(new Error('no such tab')) }));
vi.mock('@/lib/browser-api/get-all-frames', () => ({ getAllFrames: () => Promise.resolve(harness.allFrames) }));
vi.mock('@mimik/core/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('../start-guide-me', () => ({ startGuideMe: vi.fn().mockResolvedValue({ started: true }) }));
vi.mock('../watch-replay-frame', () => ({ watchReplayFrame: vi.fn().mockResolvedValue(undefined) }));

import { failReplayStep } from '../fail-replay-step';
import { replayControl } from '../replay-control';
import { startGuideMe } from '../start-guide-me';
import { watchReplayFrame } from '../watch-replay-frame';

const step: Step = {
  id: 'step-2',
  guideId: 'guide-1',
  index: 1,
  description: 'Click Export',
  action: 'click',
  url: 'https://app.test/reports',
  timestamp: 0,
};

async function play(replay: ReplayState | null = initialReplay(), extra: Partial<GuideMeSession> = {}) {
  const session: GuideMeSession = {
    guideId: 'guide-1',
    activeStepIndex: 1,
    totalSteps: 3,
    active: true,
    tabId: 7,
    ...(replay ? { replay } : {}),
    ...extra,
  };
  await fakeBrowser.storage.local.set({ guideMeSession: session, guideMeStep: step });
  return session;
}

const session = async () =>
  (await fakeBrowser.storage.local.get('guideMeSession')).guideMeSession as GuideMeSession | undefined;

const top = { tab: { id: 7 }, frameId: 0, url: 'https://app.test/reports?x=1' };

beforeEach(async () => {
  vi.clearAllMocks();
  harness.frames.length = 0;
  harness.tabs.length = 0;
  harness.allFrames.length = 0;
  await fakeBrowser.storage.local.clear();
});

describe('replayControl transport', () => {
  it('pauses, and tells the page to drop whatever it is doing', async () => {
    await play({ ...initialReplay(), singleStep: true });

    expect(await replayControl.pause()).toEqual({ ok: true });

    expect(await session()).toMatchObject({ replay: { status: 'paused', singleStep: false } });
    expect(harness.tabs).toEqual(['PAUSE_REPLAY']);
  });

  it('has nothing to pause when Guide Me is in charge', async () => {
    await play(null);

    expect(await replayControl.pause()).toMatchObject({ ok: false });

    expect(harness.tabs).toEqual([]);
  });

  it('resumes on the current step and lets it past a breakpoint', async () => {
    await play({ ...initialReplay(), status: 'paused', breakpoints: [1] });

    expect(await replayControl.resume()).toEqual({ ok: true });

    expect(await session()).toMatchObject({ replay: { status: 'running', singleStep: false, released: 1 } });
    expect(harness.frames).toEqual([{ frameId: 0, type: 'RESUME_REPLAY' }]);
  });

  it('runs exactly one step on request', async () => {
    await play({ ...initialReplay(), status: 'paused' });

    await replayControl.step();

    expect(await session()).toMatchObject({ replay: { status: 'running', singleStep: true, released: 1 } });
    expect(harness.frames).toEqual([{ frameId: 0, type: 'STEP_REPLAY' }]);
  });

  it('stops the automation and hands the step back to Guide Me', async () => {
    await play({ ...initialReplay(), failures: [{ stepIndex: 0, reason: 'locator-miss' }] });

    expect(await replayControl.stop()).toEqual({ ok: true });

    expect(await session()).toMatchObject({ active: true, activeStepIndex: 1, tabId: 7 });
    expect((await session())?.replay).toBeUndefined();
    expect(harness.tabs).toEqual(['STOP_REPLAY']);
    expect(await replayControl.stop()).toMatchObject({ ok: false });
  });

  it('sets and clears a breakpoint without touching the page', async () => {
    await play();

    await replayControl.breakpoint(2, true);
    await replayControl.breakpoint(0, true);
    await replayControl.breakpoint(2, false);

    expect(await session()).toMatchObject({ replay: { breakpoints: [0] } });
    expect([...harness.frames, ...harness.tabs]).toEqual([]);
  });

  it('switches a running Guide Me session over to Auto Replay', async () => {
    await play(null);

    expect(await replayControl.start({})).toEqual({ started: true });

    expect(await session()).toMatchObject({ activeStepIndex: 1, replay: { status: 'running' } });
    expect(harness.frames).toEqual([{ frameId: 0, type: 'START_REPLAY' }]);
  });

  it('starts a guide in Auto Replay through the same door as Guide Me', async () => {
    await replayControl.start({ guideId: 'guide-1' });

    expect(startGuideMe).toHaveBeenCalledWith({ guideId: 'guide-1', mode: 'auto' });
  });

  it('does not kick a step that waits at a breakpoint', async () => {
    await play({ ...initialReplay(), breakpoints: [1] });

    await replayControl.start({});

    expect(harness.frames).toEqual([]);
  });
});

describe('replayControl when a page reports in', () => {
  it('starts the step in the page that shows it', async () => {
    await play();

    await replayControl.sync(top);

    expect(harness.frames).toEqual([{ frameId: 0, type: 'START_REPLAY' }]);
  });

  it('hands the step to the user when the page is not the one the step was recorded on', async () => {
    await play();

    await replayControl.sync({ ...top, url: 'https://app.test/somewhere-else' });

    expect(harness.frames).toEqual([]);
    expect(await session()).toMatchObject({
      replay: { status: 'manual', failures: [{ stepIndex: 1, reason: 'wrong-page' }] },
    });
  });

  it('ignores other tabs and the frames of the page', async () => {
    await play();

    await replayControl.sync({ ...top, tab: { id: 8 } });
    await replayControl.sync({ ...top, frameId: 3 });

    expect(harness.frames).toEqual([]);
    expect(await session()).toMatchObject({ replay: { status: 'running' } });
  });

  it('starts a frame step in the frame it was recorded in', async () => {
    harness.allFrames = [
      { frameId: 0, url: 'https://app.test/reports' },
      { frameId: 6, url: 'https://embed.test/picker?x=1' },
    ];
    await play();
    await fakeBrowser.storage.local.set({
      guideMeStep: { ...step, frame: { id: 6, url: 'https://embed.test/picker' } },
    });

    await replayControl.sync({ ...top, frameId: 2 });

    expect(harness.frames).toEqual([{ frameId: 6, type: 'START_REPLAY' }]);
    expect(watchReplayFrame).not.toHaveBeenCalled();
  });

  it('waits for a frame that has not loaded yet, once the page itself has', async () => {
    await play();
    await fakeBrowser.storage.local.set({
      guideMeStep: { ...step, frame: { id: 6, url: 'https://embed.test/picker' } },
    });

    await replayControl.sync(top);

    expect(harness.frames).toEqual([]);
    expect(watchReplayFrame).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ frame: { id: 6, url: 'https://embed.test/picker' } }),
      1,
    );
  });

  it('does nothing while the step is paused', async () => {
    await play({ ...initialReplay(), status: 'paused' });

    await replayControl.sync(top);
    await replayControl.sync({ ...top, url: 'https://app.test/somewhere-else' });

    expect(harness.frames).toEqual([]);
    expect(await session()).toMatchObject({ replay: { status: 'paused' } });
  });
});

describe('failReplayStep', () => {
  it('marks the step, hands it over and keeps one entry per step', async () => {
    await play({
      ...initialReplay(),
      failures: [
        { stepIndex: 1, reason: 'locator-miss' },
        { stepIndex: 0, reason: 'wrong-page' },
      ],
    });

    await failReplayStep(1, 'not-a-field');

    expect(await session()).toMatchObject({
      replay: {
        status: 'manual',
        failures: [
          { stepIndex: 0, reason: 'wrong-page' },
          { stepIndex: 1, reason: 'not-a-field' },
        ],
      },
    });
  });

  it('ignores a report about a step that is no longer current', async () => {
    await play();

    await failReplayStep(0, 'locator-miss');

    expect(await session()).toMatchObject({ replay: { status: 'running', failures: [] } });
  });

  it('ignores a report for a step the user already has', async () => {
    await play({ ...initialReplay(), status: 'paused' });

    await failReplayStep(1, 'locator-miss');

    expect(await session()).toMatchObject({ replay: { status: 'paused', failures: [] } });
  });

  it('keeps a screenshot of the page when a step fails', async () => {
    harness.captureVisibleTab.mockResolvedValueOnce('data:image/jpeg;base64,abc');
    await play();

    await failReplayStep(1, 'locator-miss');

    expect(await session()).toMatchObject({
      replay: {
        failures: [{ stepIndex: 1, reason: 'locator-miss', screenshot: 'data:image/jpeg;base64,abc' }],
      },
    });
  });
});
