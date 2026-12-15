import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { GuideMeSession } from '@/core/guideme/session';
import type { ElementMeta, Step } from '@/core/guides/types';

const harness = vi.hoisted(() => ({
  navigations: [] as string[],
  starts: [] as { frameId: number; type: string }[],
  frames: [] as { frameId: number; url: string }[],
  activeTab: { id: 7, url: 'https://mail.test/inbox' } as { id: number; url: string },
  posted: [] as unknown[],
}));

vi.hoisted(() => {
  globalThis.BroadcastChannel = class {
    postMessage(message: unknown) {
      harness.posted.push(message);
    }
    addEventListener() {}
    removeEventListener() {}
    close() {}
  } as unknown as typeof BroadcastChannel;
});

vi.mock('@/lib/browser-api/update-tab', () => ({
  updateTab: (_tabId: number, props: { url?: string }) => {
    harness.navigations.push(props.url ?? '');
    return Promise.resolve(undefined);
  },
}));
vi.mock('@/lib/browser-api/get-active-tab', () => ({ getActiveTab: () => Promise.resolve({ ...harness.activeTab }) }));
vi.mock('@/lib/browser-api/get-tab', () => ({ getTab: () => Promise.reject(new Error('no such tab')) }));
vi.mock('@/lib/browser-api/send-message-to-frame', () => ({
  sendMessageToFrame: (_tabId: number, frameId: number, msg: { type: string }) => {
    harness.starts.push({ frameId, type: msg.type });
    return Promise.resolve({});
  },
}));
vi.mock('@/lib/browser-api/send-message-to-tab', () => ({ sendMessageToTab: () => Promise.resolve({}) }));
vi.mock('@/lib/browser-api/get-all-frames', () => ({ getAllFrames: () => Promise.resolve(harness.frames) }));
vi.mock('@mimik/core/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

import { createGuide, createStep } from '@/core/guides/service';
import { advanceGuideMe } from '../advance-guide-me';
import { goToGuideMeStep } from '../go-to-guide-me-step';
import { startGuideMe } from '../start-guide-me';

const meta: ElementMeta = {
  source: 'dom',
  tag: 'button',
  cssSelector: 'button',
  textContent: 'Continue',
  ariaLabel: 'Continue',
  placeholder: null,
  altText: null,
  name: null,
  role: 'button',
  rect: { x: 0, y: 0, width: 80, height: 30 },
  devicePixelRatio: 1,
};

const site = (path: string) => `https://app.test${path}`;

async function recordGuide(specs: Partial<Step>[]): Promise<string> {
  const guideId = crypto.randomUUID();
  await createGuide(guideId);
  for (const [index, spec] of specs.entries()) {
    await createStep({
      id: `${guideId}-${index}`,
      guideId,
      index,
      description: `Step ${index}`,
      action: 'click',
      url: site(`/page-${index}`),
      timestamp: index,
      elementMeta: meta,
      ...spec,
    });
  }
  return guideId;
}

const session = async () =>
  (await fakeBrowser.storage.local.get('guideMeSession')).guideMeSession as GuideMeSession | undefined;

const stepInPlay = async () => (await fakeBrowser.storage.local.get('guideMeStep')).guideMeStep as Step | undefined;

const signIn = [
  { url: site('/login'), description: 'Type your password', skipRule: { mode: 'manual' as const } },
  { url: site('/login/verify'), description: 'Click Continue', skipRule: { mode: 'manual' as const } },
  { url: site('/auth/otp'), description: 'Click Next', skipRule: { mode: 'manual' as const } },
];
const business = [
  { url: site('/dashboard'), description: 'Click Reports' },
  { url: site('/reports'), description: 'Click Export' },
];

beforeEach(async () => {
  vi.clearAllMocks();
  harness.navigations.length = 0;
  harness.starts.length = 0;
  harness.frames.length = 0;
  harness.activeTab = { id: 7, url: 'https://mail.test/inbox' };
  await fakeBrowser.storage.local.clear();
});

describe('starting Guide Me past a sign-in segment', () => {
  it('never opens the marked sign-in pages and lands on the first business step', async () => {
    const guideId = await recordGuide([...signIn.slice(0, 2), ...business]);

    expect(await startGuideMe({ guideId })).toEqual({ started: true });

    expect(harness.navigations).toEqual([site('/dashboard')]);
    expect(await session()).toMatchObject({ active: true, activeStepIndex: 2, totalSteps: 4, tabId: 7 });
    expect((await stepInPlay())?.url).toBe(site('/dashboard'));
  });

  it('stays on the page and highlights at once when the tab already shows that step', async () => {
    harness.activeTab = { id: 7, url: site('/dashboard') };
    const guideId = await recordGuide([...signIn.slice(0, 2), ...business]);

    await startGuideMe({ guideId });

    expect(harness.navigations).toEqual([]);
    expect(await session()).toMatchObject({ activeStepIndex: 2 });
  });

  it('replays straight through when nothing is marked, opening each page in order', async () => {
    const unmarked = signIn.map((entry) => ({ ...entry, skipRule: undefined }));
    const guideId = await recordGuide([...unmarked, ...business]);

    await startGuideMe({ guideId });
    await advanceGuideMe(0);
    await advanceGuideMe(1);
    await advanceGuideMe(2);

    expect(harness.navigations).toEqual([site('/login'), site('/login/verify'), site('/auth/otp'), site('/dashboard')]);
    expect(await session()).toMatchObject({ activeStepIndex: 3 });
  });

  it('navigates once for a marked sign-in segment that spans three pages', async () => {
    const guideId = await recordGuide([...signIn, ...business]);

    await startGuideMe({ guideId });
    await advanceGuideMe(3);

    expect(harness.navigations).toEqual([site('/dashboard'), site('/reports')]);
    expect(await session()).toMatchObject({ activeStepIndex: 4 });
  });

  it('honours a manual skip rule on a step that has nothing to do with signing in', async () => {
    const guideId = await recordGuide([
      { url: site('/intro') },
      { url: site('/optional-tour'), skipRule: { mode: 'manual' } },
      { url: site('/dashboard') },
    ]);

    await startGuideMe({ guideId });
    await advanceGuideMe(0);

    expect(harness.navigations).toEqual([site('/intro'), site('/dashboard')]);
    expect(await session()).toMatchObject({ activeStepIndex: 2 });
  });

  it('replays a step the user chose to keep, opening its page', async () => {
    const guideId = await recordGuide([
      { url: site('/login'), description: 'Type your password', skipRule: { mode: 'manual', skip: false } },
      ...business,
    ]);

    expect(await startGuideMe({ guideId })).toEqual({ started: true });

    expect(harness.navigations).toEqual([site('/login')]);
    expect(await session()).toMatchObject({ activeStepIndex: 0 });
  });

  it('starts and replays when nothing is marked', async () => {
    const guideId = await recordGuide(business);

    expect(await startGuideMe({ guideId })).toEqual({ started: true });

    expect(harness.navigations).toEqual([site('/dashboard')]);
  });

  it('refuses to start when every step is skipped', async () => {
    const guideId = await recordGuide([
      { url: site('/login'), skipRule: { mode: 'manual' } },
      { url: site('/sso'), skipRule: { mode: 'manual' } },
    ]);

    expect(await startGuideMe({ guideId })).toEqual({
      started: false,
      error: 'Every step is skipped',
    });

    expect(harness.navigations).toEqual([]);
    expect(await session()).toBeUndefined();
  });
});

describe('moving through a guide that skips steps', () => {
  it('lands on the next step that is in play, and only navigates when the page differs', async () => {
    const guideId = await recordGuide([
      { url: site('/dashboard') },
      { url: site('/reports'), skipRule: { mode: 'manual' } },
      { url: site('/dashboard') },
      { url: site('/export') },
    ]);
    await startGuideMe({ guideId });
    harness.navigations.length = 0;
    harness.activeTab = { id: 7, url: site('/dashboard') };

    expect(await advanceGuideMe(0)).toEqual({ advanced: true });

    expect(harness.navigations).toEqual([]);
    expect(await session()).toMatchObject({ activeStepIndex: 2 });
  });

  it('navigates to the page of the next step in play', async () => {
    const guideId = await recordGuide([
      { url: site('/dashboard') },
      { url: site('/reports'), skipRule: { mode: 'manual' } },
      { url: site('/export') },
    ]);
    await startGuideMe({ guideId });
    harness.navigations.length = 0;

    await advanceGuideMe(0);

    expect(harness.navigations).toEqual([site('/export')]);
  });

  it('finishes once the last step in play is done, even when steps follow it', async () => {
    const guideId = await recordGuide([
      { url: site('/dashboard') },
      { url: site('/reports'), skipRule: { mode: 'manual' } },
    ]);
    await startGuideMe({ guideId });

    expect(await advanceGuideMe(0)).toEqual({ advanced: true, completed: true });

    expect(await session()).toMatchObject({ active: false });
  });

  it('keeps the step the session was left on when it is no longer in play', async () => {
    const guideId = await recordGuide([
      { url: site('/dashboard') },
      { url: site('/reports'), skipRule: { mode: 'manual' } },
      { url: site('/export') },
    ]);
    await startGuideMe({ guideId });
    harness.navigations.length = 0;

    await advanceGuideMe(1);

    expect(harness.navigations).toEqual([site('/export')]);
    expect(await session()).toMatchObject({ activeStepIndex: 2 });
  });

  it('refuses to jump to a skipped step', async () => {
    const guideId = await recordGuide([
      { url: site('/dashboard') },
      { url: site('/reports'), skipRule: { mode: 'manual' } },
    ]);
    await startGuideMe({ guideId });
    harness.navigations.length = 0;

    expect(await goToGuideMeStep(1)).toEqual({ moved: false });

    expect(harness.navigations).toEqual([]);
    expect(await session()).toMatchObject({ activeStepIndex: 0 });
  });
});

describe('starting Auto Replay', () => {
  it('kicks the first business step in the top frame and never a sign-in page', async () => {
    const guideId = await recordGuide([...signIn, ...business]);

    await startGuideMe({ guideId, mode: 'auto' });

    expect(harness.navigations).toEqual([site('/dashboard')]);
    expect(harness.starts).toEqual([{ frameId: 0, type: 'START_REPLAY' }]);
    expect(await session()).toMatchObject({ activeStepIndex: 3, replay: { status: 'running' } });
  });

  it('targets the frame a step was recorded in', async () => {
    harness.frames = [
      { frameId: 0, url: site('/dashboard') },
      { frameId: 5, url: 'https://embed.test/picker?x=1' },
    ];
    const guideId = await recordGuide([
      { url: site('/dashboard'), frame: { id: 9, url: 'https://embed.test/picker' } },
    ]);

    await startGuideMe({ guideId, mode: 'auto' });

    expect(harness.starts).toEqual([{ frameId: 5, type: 'START_REPLAY' }]);
  });

  it('hands over instead of pretending to run in the page when the frame is gone', async () => {
    harness.activeTab = { id: 7, url: site('/dashboard') };
    const guideId = await recordGuide([
      { url: site('/dashboard'), frame: { id: 9, url: 'https://embed.test/picker' } },
    ]);

    await startGuideMe({ guideId, mode: 'auto' });

    expect(harness.starts).toEqual([]);
    expect(await session()).toMatchObject({
      replay: { status: 'manual', failures: [{ stepIndex: 0, reason: 'frame-not-found' }] },
    });
  });
});
