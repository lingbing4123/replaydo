// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { GuideMeSession } from '@/core/guideme/session';
import type { Guide, Step } from '@/core/guides/types';

const { sendMessage } = vi.hoisted(() => ({ sendMessage: vi.fn() }));

vi.mock('@/lib/messaging', () => ({ sendMessage: (...args: unknown[]) => sendMessage(...args) }));
vi.mock('@/core/guides/service', () => ({ getGuide: vi.fn() }));
vi.mock('@mimik/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mimik/ui')>()),
  ScreenshotView: () => null,
  FaviconImg: () => null,
}));

import { initialReplay } from '@/core/guideme/initial-replay';
import { getGuide } from '@/core/guides/service';
import { GuideMeView } from '../GuideMeView';
import { formatStepDelay } from '../lib/format-step-delay';

function step(id: string, index: number, description: string, url: string): Step {
  return { id, guideId: 'g1', index, description, action: 'click', url, timestamp: index };
}

const signIn = (id: string, index: number, description: string, url: string): Step => ({
  ...step(id, index, description, url),
  skipRule: { mode: 'manual' },
});

const steps = [
  signIn('s1', 0, 'Type your password', 'https://app.test/login'),
  signIn('s2', 1, 'Click Continue', 'https://app.test/login/verify'),
  step('s3', 2, 'Click Reports', 'https://app.test/dashboard'),
];

const guide: Guide = {
  id: 'g1',
  title: 'Weekly report',
  createdAt: 1,
  updatedAt: 1,
  stepIds: ['s1', 's2', 's3'],
  starred: false,
  deletedAt: null,
};

async function show(session: Partial<GuideMeSession>, list: Step[] = steps) {
  vi.mocked(getGuide).mockResolvedValue({ guide, steps: list, screenshots: new Map() });
  await fakeBrowser.storage.local.set({
    guideMeSession: {
      guideId: 'g1',
      activeStepIndex: 2,
      totalSteps: list.length,
      active: true,
      ...session,
    },
    guideMeBlocked: null,
  } as never);
  render(<GuideMeView guideId="g1" onExit={vi.fn()} onComplete={vi.fn()} />);
  await screen.findByText(`guideme.stepOf[${(session.activeStepIndex ?? 2) + 1},${list.length}]`);
}

beforeEach(async () => {
  vi.clearAllMocks();
  sendMessage.mockResolvedValue({ ok: true });
  await fakeBrowser.storage.local.clear();
});

describe('Guide Me view with skipped steps', () => {
  it('counts the steps marked to skip and keeps them out of the list of steps', async () => {
    await show({});

    expect(screen.getByText('guideme.skipped[2]')).toBeTruthy();
    expect(screen.getAllByText('Click Reports').length).toBeGreaterThan(0);
    expect(screen.queryByText('Type your password')).toBeNull();
  });

  it('shows only their description when expanded, with no way to jump to them', async () => {
    await show({});

    fireEvent.click(screen.getByRole('button', { name: 'guideme.skipped[2]' }));

    const skipped = document.querySelectorAll('[data-skipped-step]');
    expect([...skipped].map((row) => row.textContent)).toEqual(['1Type your password', '2Click Continue']);
    expect(document.querySelectorAll('[data-skipped-step] button, [data-skipped-step] a')).toHaveLength(0);
  });

  it('jumps to a step that is in play and not to one that is skipped', async () => {
    await show({});

    fireEvent.click(screen.getByRole('button', { name: '3Click Reports' }));

    expect(sendMessage).toHaveBeenCalledWith('guideMeGoTo', { stepIndex: 2 });
  });

  it('steps back to the step in play before this one', async () => {
    const tour: Step = {
      ...step('c', 2, 'Take the tour', 'https://app.test/optional-tour'),
      skipRule: { mode: 'manual' },
    };
    await show({ activeStepIndex: 3 }, [
      step('a', 0, 'Open dashboard', 'https://app.test/dashboard'),
      step('b', 1, 'Click Reports', 'https://app.test/dashboard'),
      tour,
      step('d', 3, 'Click Export', 'https://app.test/export'),
    ]);

    fireEvent.click(screen.getByText('guideme.prev'));

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('guideMeGoTo', { stepIndex: 1 }));
    expect(sendMessage).not.toHaveBeenCalledWith('guideMeGoTo', { stepIndex: 2 });
  });

  it('has nowhere to go back to when every earlier step was skipped', async () => {
    await show({});

    expect(screen.getByText('guideme.prev').closest('button')?.hasAttribute('disabled')).toBe(true);
  });

  it('offers Finish on the last step in play even when switched-off steps follow it', async () => {
    const tour: Step = {
      ...step('c', 1, 'Take the tour', 'https://app.test/optional-tour'),
      skipRule: { mode: 'manual' },
    };
    await show({ activeStepIndex: 0 }, [step('a', 0, 'Click Reports', 'https://app.test/dashboard'), tour]);

    expect(screen.getByText('guideme.finish')).toBeTruthy();
    expect(screen.queryByText('guideme.next')).toBeNull();
  });
});

describe('Guide Me view in Auto Replay', () => {
  it('has no transport while Guide Me is in charge', async () => {
    await show({});

    expect(document.querySelector('[data-replay-state]')).toBeNull();
  });

  it('drives the replay from the transport', async () => {
    await show({ replay: { ...initialReplay(), status: 'paused' } });

    expect(document.querySelector('[data-replay-state="paused"]')).toBeTruthy();
    expect(screen.getByText('replay.paused')).toBeTruthy();

    fireEvent.click(screen.getByText('replay.play'));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('resumeReplay', undefined));

    fireEvent.click(screen.getByRole('button', { name: 'replay.step' }));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('stepReplay', undefined));

    fireEvent.click(screen.getByRole('button', { name: 'replay.stop' }));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('stopReplay', undefined));
  });

  it('shows the default delay of one second and saves a change for the next run', async () => {
    await show({ replay: initialReplay() });

    expect(document.querySelector('[data-step-delay="1000"]')).toBeTruthy();
    expect(screen.getByText(`replay.seconds[${formatStepDelay(1000)}]`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'replay.moreDelay' }));

    await waitFor(() => expect(document.querySelector('[data-step-delay="1500"]')).toBeTruthy());
    expect(screen.getByText(`replay.seconds[${formatStepDelay(1500)}]`)).toBeTruthy();
    expect((await fakeBrowser.storage.local.get('replayStepDelayMs')).replayStepDelayMs).toBe(1500);
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it('picks up a delay saved earlier and stops at zero', async () => {
    await fakeBrowser.storage.local.set({ replayStepDelayMs: 500 });
    await show({ replay: initialReplay() });

    await waitFor(() => expect(document.querySelector('[data-step-delay="500"]')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'replay.lessDelay' }));

    await waitFor(() => expect(document.querySelector('[data-step-delay="0"]')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'replay.lessDelay' }).hasAttribute('disabled')).toBe(true);
  });

  it('falls back to one second when an unusable delay was saved', async () => {
    await fakeBrowser.storage.local.set({ replayStepDelayMs: -4 });
    await show({ replay: initialReplay() });

    await waitFor(() => expect(document.querySelector('[data-step-delay="0"]')).toBeTruthy());
  });

  it('pauses instead of playing while a step is running and refuses a single step', async () => {
    await show({ replay: initialReplay() });

    expect(screen.getByText('replay.pause')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'replay.step' }).hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByText('replay.pause'));

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('pauseReplay', undefined));
  });

  it('switches between Guide Me and Auto Replay', async () => {
    await show({});
    fireEvent.click(screen.getByText('replay.auto'));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('startReplay', {}));

    sendMessage.mockClear();
    fireEvent.click(screen.getByText('guide.guideMe'));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('stopReplay', undefined));
  });

  it('asks which values to type before starting Auto Replay', async () => {
    await show({ activeStepIndex: 0 }, [
      { ...step('s1', 0, 'Type your name', 'https://app.test/'), action: 'input', inputValue: 'Ada' },
      step('s2', 1, 'Click Save', 'https://app.test/'),
    ]);

    fireEvent.click(screen.getByText('replay.auto'));
    fireEvent.click(await screen.findByText('replay.paramsEdit'));

    const field = await screen.findByLabelText('Type your name');
    fireEvent.change(field, { target: { value: 'Grace' } });
    fireEvent.click(screen.getByText('replay.paramsStart'));

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('startReplay', { overrides: { s1: 'Grace' } }));
  });

  it('starts Auto Replay with the recorded values when the form is left alone', async () => {
    await show({ activeStepIndex: 0 }, [
      { ...step('s1', 0, 'Type your name', 'https://app.test/'), action: 'input', inputValue: 'Ada' },
      step('s2', 1, 'Click Save', 'https://app.test/'),
    ]);

    fireEvent.click(screen.getByText('replay.auto'));
    fireEvent.click(await screen.findByText('replay.paramsStart'));

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('startReplay', {}));
  });

  it('lists the steps that need the user and why, down to the current one', async () => {
    await show({
      replay: {
        ...initialReplay(),
        status: 'manual',
        failures: [
          { stepIndex: 0, reason: 'wrong-page' },
          { stepIndex: 2, reason: 'locator-miss' },
        ],
      },
    });

    const listed = document.querySelector('[data-replay-failures]');
    expect(listed?.textContent).toContain('replay.failed');
    expect(listed?.textContent).toContain('Click Reports');
    expect(listed?.textContent).toContain('replay.reasonLocatorMiss');
    expect(listed?.textContent).not.toContain('Type your password');

    fireEvent.click(screen.getByText('replay.redo'));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('guideMeGoTo', { stepIndex: 2 }));
  });

  it('sets a breakpoint on a step', async () => {
    await show({ replay: initialReplay() });

    fireEvent.click(screen.getByRole('button', { name: 'replay.breakpoint' }));

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith('replayBreakpoint', { stepIndex: 2, on: true }));
  });
});
