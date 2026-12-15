// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { findElement } from '@/core/guideme/finder';
import { initialReplay } from '@/core/guideme/initial-replay';
import { MANUAL_KEY, type ReplayState, SESSION_KEY, STEP_KEY } from '@/core/guideme/session';
import type { ElementMeta, Step } from '@/core/guides/types';
import { sendMessage } from '@/lib/messaging';
import { GuideMeController } from '../content';

const { showSpy, destroySpy } = vi.hoisted(() => ({ showSpy: vi.fn(), destroySpy: vi.fn() }));

vi.mock('@/lib/messaging', () => ({ sendMessage: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/core/guideme/finder', () => ({ findElement: vi.fn() }));
vi.mock('../guide-me-overlay', () => ({
  GuideMeOverlay: class {
    show = showSpy;
    destroy = destroySpy;
  },
}));

const step: Step = {
  id: 'step-1',
  guideId: 'guide-1',
  index: 0,
  description: 'Click Save',
  action: 'click',
  url: 'https://app.test/reports',
  timestamp: 0,
  elementMeta: {
    textContent: 'Save',
    ariaLabel: null,
    placeholder: null,
    altText: null,
    name: null,
    role: null,
    rect: { x: 0, y: 0, width: 100, height: 20 },
    devicePixelRatio: 1,
  } as ElementMeta,
};

async function show(replay: ReplayState | null, activeStepIndex = 0) {
  await fakeBrowser.storage.local.set({
    [SESSION_KEY]: { guideId: 'guide-1', activeStepIndex, totalSteps: 2, active: true, ...(replay ? { replay } : {}) },
    [STEP_KEY]: step,
    [MANUAL_KEY]: false,
  });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

const controllers: GuideMeController[] = [];

function start() {
  const controller = new GuideMeController();
  controllers.push(controller);
  return controller;
}

beforeEach(async () => {
  for (const controller of controllers.splice(0)) controller.dispose();
  vi.clearAllMocks();
  await fakeBrowser.storage.local.clear();
  document.body.innerHTML = '';
  const button = document.createElement('button');
  document.body.append(button);
  vi.mocked(findElement).mockReturnValue({ element: button } as unknown as ReturnType<typeof findElement>);
});

describe('GuideMeController while a step is replayed automatically', () => {
  it('draws nothing and listens for nothing while the step is being replayed', async () => {
    await show(initialReplay());
    start();
    await settle();
    document.querySelector('button')?.click();

    expect(showSpy).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalledWith('guideMeStepCompleted', expect.anything());
  });

  it('takes the step over as soon as the replay lets go of it', async () => {
    await show(initialReplay());
    start();
    await settle();

    await show({ ...initialReplay(), status: 'manual', failures: [{ stepIndex: 0, reason: 'locator-miss' }] });
    await settle();

    expect(showSpy).toHaveBeenCalledTimes(1);
    expect(showSpy).toHaveBeenCalledWith('Click Save', 1, document.querySelector('button'));
  });

  it('does not redraw when only the replay settings change', async () => {
    await show({ ...initialReplay(), status: 'paused' });
    start();
    await settle();

    await show({ ...initialReplay(), status: 'paused', breakpoints: [1] });
    await show({ ...initialReplay(), status: 'paused', breakpoints: [1, 2] });
    await settle();

    expect(showSpy).toHaveBeenCalledTimes(1);
  });

  it('takes the marker off the page when the automation picks the step back up', async () => {
    await show({ ...initialReplay(), status: 'paused' });
    start();
    await settle();
    expect(showSpy).toHaveBeenCalledTimes(1);
    vi.mocked(destroySpy).mockClear();

    await show(initialReplay());
    await settle();

    expect(destroySpy).toHaveBeenCalledTimes(1);
    expect(showSpy).toHaveBeenCalledTimes(1);
  });
});

describe('GuideMeController for an ordinary walkthrough', () => {
  it('highlights the step and advances when the user clicks', async () => {
    await show(null);
    start();
    await settle();

    document.querySelector('button')?.click();

    expect(showSpy).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith('guideMeStepCompleted', { stepIndex: 0 });
  });

  it('redraws when the walkthrough moves to another step', async () => {
    await show(null);
    start();
    await settle();
    await fakeBrowser.storage.local.set({
      [SESSION_KEY]: { guideId: 'guide-1', activeStepIndex: 1, totalSteps: 2, active: true },
      [STEP_KEY]: { ...step, id: 'step-2' },
    });
    await settle();

    expect(showSpy).toHaveBeenCalledTimes(2);
  });
});
