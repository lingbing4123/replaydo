// @vitest-environment jsdom

import type { ParsedBundle } from '@mimik/core/transfer/parse';
import { BUNDLE_VERSION, BundleError } from '@mimik/core/transfer/schema';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { readBundle, importGuide } = vi.hoisted(() => ({ readBundle: vi.fn(), importGuide: vi.fn() }));

vi.mock('@mimik/core/transfer/parse', () => ({
  readBundle: (...args: unknown[]) => readBundle(...args),
}));
vi.mock('@mimik/core/guides/service', () => ({
  importGuide: (...args: unknown[]) => importGuide(...args),
}));

import { ImportGuideModal } from '../ImportGuideModal';

const element = (tag: string, selector: string) => ({
  tag,
  cssSelector: selector,
  textContent: null,
  ariaLabel: null,
  placeholder: null,
  altText: null,
  name: null,
  role: tag,
  inputType: tag === 'input' ? 'text' : null,
  rect: { x: 0, y: 0, width: 120, height: 30 },
  devicePixelRatio: 1,
});

function bundle(
  steps: ParsedBundle['manifest']['steps'],
  redacted: ParsedBundle['manifest']['redacted'] = { screenshots: false, inputValues: false, urls: 'full' },
): ParsedBundle {
  return {
    manifest: {
      version: BUNDLE_VERSION,
      exportedAt: 1,
      guide: { title: 'Weekly report', createdAt: 1 },
      sourceDomain: 'app.test',
      redacted,
      steps,
      screenshots: [],
    },
    images: new Map(),
  };
}

const click = (id: string, index: number, withElement = true) => ({
  id,
  index,
  description: `Step ${index + 1}`,
  action: 'click',
  url: 'https://app.test/reports',
  timestamp: index,
  ...(withElement ? { elementMeta: element('button', `#${id}`) } : {}),
});
const typing = (id: string, index: number, value?: string) => ({
  id,
  index,
  description: 'Type your email',
  action: 'input',
  url: 'https://app.test/reports',
  timestamp: index,
  elementMeta: element('input', `#${id}`),
  ...(value === undefined ? {} : { inputValue: value }),
});

beforeEach(() => {
  vi.clearAllMocks();
  importGuide.mockResolvedValue('guide-imported');
});

describe('what the import dialog says about replaying', () => {
  it('says every step can be replayed when the file is complete', async () => {
    readBundle.mockResolvedValue(bundle([click('open', 0), typing('email', 1, 'ada@example.com')]));
    render(<ImportGuideModal file={new File(['x'], 'a.mimik')} onClose={vi.fn()} onImported={vi.fn()} />);

    await screen.findByText('· import.noteAllReplayable[2]');
    expect(screen.queryByText(/import\.noteSomeReplayable/)).toBeNull();
    expect(screen.queryByText(/import\.noteInputsReplay/)).toBeNull();
  });

  it('counts the steps that carry no element information', async () => {
    readBundle.mockResolvedValue(bundle([click('open', 0), click('save', 1, false), click('close', 2)]));
    render(<ImportGuideModal file={new File(['x'], 'a.mimik')} onClose={vi.fn()} onImported={vi.fn()} />);

    await screen.findByText('· import.noteSomeReplayable[2,3]');
    expect(screen.queryByText(/import\.noteAllReplayable/)).toBeNull();
  });

  it('says how many typing steps Auto Replay will leave to the user', async () => {
    readBundle.mockResolvedValue(
      bundle([typing('email', 0), click('save', 1), typing('notes', 2)], {
        screenshots: false,
        inputValues: true,
        urls: 'full',
      }),
    );
    render(<ImportGuideModal file={new File(['x'], 'a.mimik')} onClose={vi.fn()} onImported={vi.fn()} />);

    await screen.findByText('· import.noteInputsReplay[2]');
    expect(screen.getByText('· import.noteInputs')).toBeTruthy();
    expect(screen.getByText('· import.noteAllReplayable[3]')).toBeTruthy();
  });

  it('leaves headings and callouts out of the count', async () => {
    readBundle.mockResolvedValue(
      bundle([
        {
          id: 'title',
          index: 0,
          description: 'Quarterly',
          action: 'heading',
          url: '',
          timestamp: 0,
          blockType: 'heading' as const,
        },
        click('open', 1),
      ]),
    );
    render(<ImportGuideModal file={new File(['x'], 'a.mimik')} onClose={vi.fn()} onImported={vi.fn()} />);

    expect(await screen.findByText('· import.noteAllReplayable[1]')).toBeTruthy();
    expect(screen.getByText(/guide\.stepCountPlural\[2]/)).toBeTruthy();
  });

  it('adds the guide and hands back where it landed', async () => {
    const parsed = bundle([click('open', 0)]);
    const onImported = vi.fn();
    readBundle.mockResolvedValue(parsed);
    render(<ImportGuideModal file={new File(['x'], 'a.mimik')} onClose={vi.fn()} onImported={onImported} />);

    fireEvent.click(await screen.findByText('import.confirm'));

    await waitFor(() => expect(onImported).toHaveBeenCalledWith('guide-imported'));
    expect(importGuide).toHaveBeenCalledWith(parsed);
  });

  it('says why a file could not be read', async () => {
    readBundle.mockRejectedValue(new BundleError('not-a-bundle', 'no manifest'));
    render(<ImportGuideModal file={new File(['x'], 'a.mimik')} onClose={vi.fn()} onImported={vi.fn()} />);

    expect(await screen.findByText('import.errorNotABundle')).toBeTruthy();
    expect((screen.getByText('import.confirm').closest('button') as HTMLButtonElement).disabled).toBe(true);
  });
});
