// @vitest-environment jsdom

import { TooltipProvider } from '@mimik/ui';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Guide, Screenshot, Step } from '@/core/guides/types';

vi.mock('@/lib/messaging', () => ({ sendMessage: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/browser-api/get-active-tab', () => ({ getActiveTab: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/browser-api/local-storage', () => ({
  localStorage: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('@/core/guides/service', () => ({
  getGuide: vi.fn(),
  getStepsForGuide: vi.fn().mockResolvedValue([]),
  getScreenshotsForSteps: vi.fn().mockResolvedValue(new Map()),
  deleteStep: vi.fn(),
  updateStepDescription: vi.fn(),
  updateStepInputValue: vi.fn(),
  reorderSteps: vi.fn(),
  mergeSteps: vi.fn(),
  splitStep: vi.fn(),
}));
vi.mock('@mimik/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mimik/ui')>()),
  ScreenshotView: () => null,
}));

import {
  deleteStep,
  getGuide,
  getStepsForGuide,
  mergeSteps,
  reorderSteps,
  splitStep,
  updateStepDescription,
  updateStepInputValue,
} from '@/core/guides/service';
import { sendMessage } from '@/lib/messaging';
import { RecordingView } from '../RecordingView';

const guide: Guide = {
  id: 'ref',
  title: 'Reference guide',
  createdAt: 1,
  updatedAt: 1,
  stepIds: ['s1', 's2'],
  starred: false,
  deletedAt: null,
};

const steps: Step[] = [
  {
    id: 's1',
    guideId: 'ref',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test',
    timestamp: 0,
  },
  {
    id: 's2',
    guideId: 'ref',
    index: 1,
    description: 'Type the name',
    action: 'input',
    url: 'https://app.test',
    timestamp: 1,
  },
];

const recorded: Step[] = [
  {
    id: 'r1',
    guideId: 'new',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test',
    timestamp: 0,
  },
];

const shot: Screenshot = {
  id: 'shot1',
  stepId: 's1',
  blob: new Blob(['x'], { type: 'image/png' }),
  mimeType: 'image/png',
  width: 10,
  height: 10,
};

function show(referenceGuideId?: string) {
  render(
    <TooltipProvider>
      <RecordingView
        guideId="new"
        referenceGuideId={referenceGuideId}
        onStop={vi.fn()}
        onDiscard={vi.fn()}
        voice={{ type: 'VOICE_UPDATE', phase: 'idle' }}
        aiFailure={null}
        paused={false}
        pauseReason={null}
      />
    </TooltipProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(sendMessage).mockResolvedValue(undefined as never);
  Element.prototype.scrollIntoView = vi.fn();
  vi.mocked(getStepsForGuide).mockResolvedValue([]);
});

describe('RecordingView reference steps', () => {
  it('shows the reference guide step names while recording', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps, screenshots: new Map() });

    show('ref');

    expect(await screen.findByText('recording.referenceTitle')).toBeTruthy();
    expect(screen.getByText('Reference guide')).toBeTruthy();
    expect(screen.getByText('Click Save')).toBeTruthy();
    expect(screen.getByText('Type the name')).toBeTruthy();
    expect(screen.getByText('recording.referenceProgress[0,2]')).toBeTruthy();
  });

  it('highlights the next reference step as recording progresses', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps, screenshots: new Map() });
    vi.mocked(getStepsForGuide).mockResolvedValue(recorded);

    show('ref');

    await screen.findByText('recording.referenceTitle');
    await waitFor(() => expect(document.querySelector('[data-current]')?.textContent).toContain('Type the name'));
  });

  it('does not show a reference panel without a reference guide', () => {
    show();

    expect(screen.queryByText('recording.referenceTitle')).toBeNull();
    expect(getGuide).not.toHaveBeenCalled();
  });

  it('recovers the reference guide from the capture state when the id is missing', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps, screenshots: new Map() });
    vi.mocked(sendMessage).mockResolvedValue({
      state: 'RECORDING',
      stepCount: 0,
      currentGuideId: 'new',
      referenceGuideId: 'ref',
      pauseReason: null,
    } as never);

    show();

    expect(await screen.findByText('recording.referenceTitle')).toBeTruthy();
    expect(getGuide).toHaveBeenCalledWith('ref');
  });
});

describe('RecordingView reference images', () => {
  it('keeps images hidden by default and auto-opens the current step image', async () => {
    vi.mocked(getGuide).mockResolvedValue({
      guide,
      steps,
      screenshots: new Map([['s1', shot]]),
    });

    show('ref');
    await screen.findByText('recording.referenceTitle');

    expect(screen.queryByRole('button', { name: 'recording.showImage' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'recording.referenceWithImages' }));

    fireEvent.click(await screen.findByRole('button', { name: 'recording.hideImage' }));

    expect(await screen.findByRole('button', { name: 'recording.showImage' })).toBeTruthy();
  });

  it('previews the image while the pointer is on the button and hides it on leave', async () => {
    vi.mocked(getGuide).mockResolvedValue({
      guide,
      steps,
      screenshots: new Map([['s1', shot]]),
    });

    show('ref');
    await screen.findByText('recording.referenceTitle');
    fireEvent.click(screen.getByRole('button', { name: 'recording.referenceWithImages' }));
    const button = await screen.findByRole('button', { name: 'recording.hideImage' });

    fireEvent.mouseEnter(button);
    expect(document.querySelector('[data-preview="s1"]')).toBeTruthy();

    fireEvent.mouseLeave(button);
    await waitFor(() => expect(document.querySelector('[data-preview="s1"]')).toBeNull());
  });

  it('caps the list at five visible steps and scrolls the rest', async () => {
    const many = Array.from({ length: 7 }, (_, index) => ({
      ...steps[0]!,
      id: `s${index + 1}`,
      index,
      description: `Step ${index + 1}`,
    }));
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: many, screenshots: new Map() });

    show('ref');
    await screen.findByText('recording.referenceTitle');

    const list = document.querySelector('ol');
    expect(list?.className).toContain('max-h-[140px]');
    expect(list?.className).toContain('overflow-y-auto');
  });

  it('grows the list to fit a step and its image', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps, screenshots: new Map([['s1', shot]]) });

    show('ref');
    await screen.findByText('recording.referenceTitle');
    fireEvent.click(screen.getByRole('button', { name: 'recording.referenceWithImages' }));

    await waitFor(() => expect(document.querySelector('ol')?.className).toContain('max-h-[240px]'));
  });

  it('opens the image of the step being executed as recording progresses', async () => {
    vi.mocked(getGuide).mockResolvedValue({
      guide,
      steps,
      screenshots: new Map([
        ['s1', shot],
        ['s2', { ...shot, id: 'shot2', stepId: 's2' }],
      ]),
    });
    vi.mocked(getStepsForGuide).mockResolvedValue(recorded);

    show('ref');
    await screen.findByText('recording.referenceTitle');
    fireEvent.click(screen.getByRole('button', { name: 'recording.referenceWithImages' }));

    const current = await waitFor(() => {
      const element = document.querySelector('[data-current]');
      expect(element?.textContent).toContain('Type the name');
      return element as HTMLElement;
    });
    expect(within(current).getByRole('button', { name: 'recording.hideImage' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'recording.showImage' })).toBeTruthy();
  });

  it('scrolls the current reference step into view', async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      scrolled.push(this);
    });
    const many = Array.from({ length: 7 }, (_, index) => ({
      ...steps[0]!,
      id: `s${index + 1}`,
      index,
      description: `Step ${index + 1}`,
    }));
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: many, screenshots: new Map() });
    vi.mocked(getStepsForGuide).mockResolvedValue(recorded);

    show('ref');

    await waitFor(() =>
      expect(
        scrolled.some((element) => element.hasAttribute('data-current') && element.textContent?.includes('Step 2')),
      ).toBe(true),
    );
  });
});

describe('RecordingView editing steps', () => {
  it('edits a recorded step description inline', async () => {
    vi.mocked(getStepsForGuide).mockResolvedValue(recorded);

    show();

    const edit = await screen.findByRole('button', { name: 'recording.editStep' });
    fireEvent.click(edit);
    const input = screen.getByDisplayValue('Click Save');
    fireEvent.change(input, { target: { value: 'Click Save button' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(updateStepDescription).toHaveBeenCalledWith('r1', 'Click Save button', 'manual'));
  });

  it('undoes the last recorded step', async () => {
    vi.mocked(getStepsForGuide).mockResolvedValue(recorded);

    show();

    const undo = await screen.findByRole('button', { name: 'recording.undoLastStep' });
    fireEvent.click(undo);

    await waitFor(() => expect(deleteStep).toHaveBeenCalledWith('new', 'r1'));
  });

  it('edits the value typed in an input step', async () => {
    const inputStep: Step = {
      ...recorded[0]!,
      id: 'r2',
      action: 'input',
      description: 'Type the name',
      inputValue: 'old',
    };
    vi.mocked(getStepsForGuide).mockResolvedValue([inputStep]);

    show();

    fireEvent.click(await screen.findByRole('button', { name: 'recording.editStep' }));
    const value = screen.getByRole('textbox', { name: 'recording.inputValue' });
    fireEvent.change(value, { target: { value: 'new' } });
    fireEvent.keyDown(value, { key: 'Enter' });

    await waitFor(() => expect(updateStepInputValue).toHaveBeenCalledWith('r2', 'new'));
  });

  it('moves a step down and merges or splits steps', async () => {
    const twoSteps: Step[] = [recorded[0]!, { ...recorded[0]!, id: 'r2', index: 1, description: 'Click Next' }];
    vi.mocked(getStepsForGuide).mockResolvedValue(twoSteps);
    vi.mocked(splitStep).mockResolvedValue({ ...twoSteps[0]!, id: 'r3', description: 'Click Next' });

    show();

    fireEvent.click((await screen.findAllByRole('button', { name: 'recording.moveDown' }))[0]!);
    await waitFor(() => expect(reorderSteps).toHaveBeenCalledWith('new', ['r2', 'r1']));

    fireEvent.click(screen.getAllByRole('button', { name: 'recording.mergeWithNext' })[0]!);
    await waitFor(() => expect(mergeSteps).toHaveBeenCalledWith('new', 'r1'));

    fireEvent.click(screen.getAllByRole('button', { name: 'recording.splitStep' })[0]!);
    await waitFor(() => expect(splitStep).toHaveBeenCalledWith('new', 'r1'));
  });
});
