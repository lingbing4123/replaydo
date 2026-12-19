// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { ElementMeta, Guide, Step } from '@/core/guides/types';

vi.mock('@/core/guides/service', () => ({ getGuide: vi.fn() }));

import { getGuide } from '@/core/guides/service';
import { ReplayParametersDialog } from '../ReplayParametersDialog';

function meta(overrides: Partial<ElementMeta> = {}): ElementMeta {
  return {
    tag: 'input',
    cssSelector: 'input',
    textContent: null,
    ariaLabel: null,
    placeholder: null,
    altText: null,
    name: null,
    role: 'input',
    inputType: 'text',
    rect: { x: 0, y: 0, width: 100, height: 20 },
    devicePixelRatio: 1,
    ...overrides,
  };
}

function step(id: string, index: number, overrides: Partial<Step> = {}): Step {
  return {
    id,
    guideId: 'g1',
    index,
    description: `Type ${id}`,
    action: 'input',
    url: 'https://app.test/',
    timestamp: index,
    elementMeta: meta(),
    inputValue: `old-${id}`,
    ...overrides,
  };
}

const guide: Guide = {
  id: 'g1',
  title: 'Weekly',
  createdAt: 1,
  updatedAt: 1,
  stepIds: ['a', 'b'],
  starred: false,
  deletedAt: null,
};

beforeEach(async () => {
  vi.clearAllMocks();
  await fakeBrowser.storage.local.clear();
});

describe('the replay values dialog', () => {
  it('starts collapsed with a marker on every row', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: [step('a', 0), step('b', 1)], screenshots: new Map() });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={vi.fn()} />);

    await screen.findByText('replay.paramsSummary[2]');
    expect(screen.getAllByText('replay.paramsUnchanged')).toHaveLength(2);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('sends only the edited values when the replay starts', async () => {
    const onStart = vi.fn();
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: [step('a', 0), step('b', 1)], screenshots: new Map() });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={onStart} />);
    await screen.findByText('replay.paramsSummary[2]');

    fireEvent.click(screen.getByText('replay.paramsExpandAll'));
    const [first, second] = screen.getAllByRole('textbox');
    fireEvent.change(first!, { target: { value: 'new-a' } });
    expect(screen.getByText('replay.paramsChanged')).toBeTruthy();
    expect(second).toBeTruthy();

    fireEvent.click(screen.getByText('replay.paramsStart'));

    await waitFor(() => expect(onStart).toHaveBeenCalledWith({ a: 'new-a' }));
  });

  it('marks a cleared value as needed and sends it as empty', async () => {
    const onStart = vi.fn();
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: [step('a', 0)], screenshots: new Map() });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={onStart} />);
    await screen.findByText('replay.paramsSummary[1]');

    fireEvent.click(screen.getByText('replay.paramsEdit'));
    fireEvent.click(screen.getByRole('button', { name: 'replay.paramsClear' }));
    expect(screen.getByText('replay.paramsMissing')).toBeTruthy();

    fireEvent.click(screen.getByText('replay.paramsStart'));

    await waitFor(() => expect(onStart).toHaveBeenCalledWith({ a: '' }));
  });

  it('starts right away when the guide has nothing to type', async () => {
    const onStart = vi.fn();
    vi.mocked(getGuide).mockResolvedValue({
      guide,
      steps: [step('a', 0, { action: 'click', inputValue: undefined })],
      screenshots: new Map(),
    });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={onStart} />);

    await waitFor(() => expect(onStart).toHaveBeenCalledWith(undefined));
  });

  it('saves the current values as a preset and applies it again', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: [step('a', 0), step('b', 1)], screenshots: new Map() });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={vi.fn()} />);
    await screen.findByText('replay.paramsSummary[2]');

    fireEvent.click(screen.getByText('replay.paramsExpandAll'));
    const [first] = screen.getAllByRole('textbox');
    fireEvent.change(first!, { target: { value: 'new-a' } });

    fireEvent.click(screen.getByRole('button', { name: 'replay.presetSave' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'replay.presetNamePlaceholder' }), {
      target: { value: 'Staging' },
    });
    fireEvent.click(screen.getByText('replay.presetSaveConfirm'));

    const option = await screen.findByRole('option', { name: 'Staging' });
    const presetId = option.getAttribute('value')!;
    const [firstAgain] = screen.getAllByRole('textbox');
    fireEvent.change(firstAgain!, { target: { value: 'other' } });

    fireEvent.change(screen.getByRole('combobox', { name: 'replay.presetSelect' }), { target: { value: presetId } });

    expect((screen.getAllByRole('textbox')[0] as HTMLInputElement).value).toBe('new-a');
  });

  it('shows the selected preset values below every step', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: [step('a', 0), step('b', 1)], screenshots: new Map() });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={vi.fn()} />);
    await screen.findByText('replay.paramsSummary[2]');

    fireEvent.click(screen.getByText('replay.paramsExpandAll'));
    const [first] = screen.getAllByRole('textbox');
    fireEvent.change(first!, { target: { value: 'new-a' } });

    fireEvent.click(screen.getByRole('button', { name: 'replay.presetSave' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'replay.presetNamePlaceholder' }), {
      target: { value: 'Staging' },
    });
    fireEvent.click(screen.getByText('replay.presetSaveConfirm'));

    const option = await screen.findByRole('option', { name: 'Staging' });
    const presetId = option.getAttribute('value')!;

    fireEvent.click(screen.getByText('replay.paramsCollapseAll'));
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);

    fireEvent.change(screen.getByRole('combobox', { name: 'replay.presetSelect' }), { target: { value: presetId } });

    const inputs = screen.getAllByRole('textbox');
    expect((inputs[0] as HTMLInputElement).value).toBe('new-a');
    expect((inputs[1] as HTMLInputElement).value).toBe('old-b');

    fireEvent.change(screen.getByRole('combobox', { name: 'replay.presetSelect' }), { target: { value: '' } });

    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getAllByText('replay.paramsUnchanged')).toHaveLength(2);
  });

  it('deletes the selected preset', async () => {
    vi.mocked(getGuide).mockResolvedValue({ guide, steps: [step('a', 0)], screenshots: new Map() });
    render(<ReplayParametersDialog guideId="g1" onCancel={vi.fn()} onStart={vi.fn()} />);
    await screen.findByText('replay.paramsSummary[1]');

    fireEvent.click(screen.getByRole('button', { name: 'replay.presetSave' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'replay.presetNamePlaceholder' }), {
      target: { value: 'Staging' },
    });
    fireEvent.click(screen.getByText('replay.presetSaveConfirm'));
    await screen.findByRole('option', { name: 'Staging' });

    fireEvent.click(screen.getByRole('button', { name: 'replay.presetDelete' }));

    await waitFor(() => expect(screen.queryByRole('option', { name: 'Staging' })).toBeNull());
  });
});
