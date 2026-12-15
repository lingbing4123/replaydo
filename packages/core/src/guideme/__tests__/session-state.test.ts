import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { Step } from '@/core/guides/types';
import { initialReplay } from '../initial-replay';
import { advanceSession, type GuideMeSession, startSession } from '../session';
import { updateSession } from '../update-session';

const step = (id: string): Step => ({
  id,
  guideId: 'guide-1',
  index: 0,
  description: `Step ${id}`,
  action: 'click',
  url: 'https://app.test/',
  timestamp: 0,
});

const read = async (): Promise<GuideMeSession | undefined> =>
  (await fakeBrowser.storage.local.get('guideMeSession')).guideMeSession as GuideMeSession | undefined;

describe('Guide Me session state', () => {
  beforeEach(async () => {
    await fakeBrowser.storage.local.clear();
  });

  it('starts on the step it is given, not always on the first', async () => {
    await startSession('guide-1', 5, step('third'), false, { activeStepIndex: 2, tabId: 9 });

    expect(await read()).toMatchObject({
      active: true,
      activeStepIndex: 2,
      totalSteps: 5,
      tabId: 9,
    });
    expect(await read()).not.toHaveProperty('replay');
  });

  it('carries the replay state and the tab across an advance', async () => {
    await startSession('guide-1', 3, step('a'), false, { tabId: 4, replay: initialReplay() });

    await advanceSession(step('b'), 1, false, (replay) => (replay ? { ...replay, status: 'paused' } : replay));

    expect(await read()).toMatchObject({ activeStepIndex: 1, tabId: 4, replay: { status: 'paused' } });
  });

  it('advances an ordinary session exactly as before', async () => {
    await startSession('guide-1', 3, step('a'), false);

    await advanceSession(step('b'), 1, false);

    expect(await read()).toEqual({ guideId: 'guide-1', activeStepIndex: 1, totalSteps: 3, active: true });
  });

  it('changes a live session and ignores a finished one', async () => {
    await startSession('guide-1', 3, step('a'), false, { replay: initialReplay() });

    expect(
      await updateSession((session) => ({ ...session, replay: { ...session.replay!, singleStep: true } })),
    ).toMatchObject({ replay: { singleStep: true } });

    await fakeBrowser.storage.local.set({
      guideMeSession: { guideId: 'guide-1', activeStepIndex: 0, totalSteps: 3, active: false },
    });

    expect(
      await updateSession(() => ({ guideId: 'other', activeStepIndex: 0, totalSteps: 1, active: true })),
    ).toBeNull();
    expect((await read())?.active).toBe(false);
  });
});
