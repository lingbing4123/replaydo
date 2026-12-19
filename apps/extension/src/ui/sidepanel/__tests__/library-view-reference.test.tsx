// @vitest-environment jsdom

import { TooltipProvider } from '@mimik/ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Guide } from '@/core/guides/types';

const { getGuides, getGuideDomain, onGuidesChanged } = vi.hoisted(() => ({
  getGuides: vi.fn(),
  getGuideDomain: vi.fn(),
  onGuidesChanged: vi.fn(),
}));

vi.mock('@/core/guides/service', () => ({
  getGuides: (...args: unknown[]) => getGuides(...args),
  getGuideDomain: (...args: unknown[]) => getGuideDomain(...args),
  onGuidesChanged: (...args: unknown[]) => onGuidesChanged(...args),
  softDeleteGuide: vi.fn(),
  toggleStar: vi.fn(),
}));
vi.mock('@/core/logger', () => ({ logger: { error: vi.fn() } }));
vi.mock('../lib/open-dashboard', () => ({ openDashboard: vi.fn() }));
vi.mock('@mimik/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mimik/ui')>()),
  FaviconImg: () => null,
  exportSelectedGuides: vi.fn(),
}));

import { LibraryView } from '../LibraryView';

const guide: Guide = {
  id: 'g1',
  title: 'Weekly report',
  createdAt: 1,
  updatedAt: 1,
  stepIds: ['s1'],
  starred: false,
  deletedAt: null,
};

function show(onReferenceRecord = vi.fn().mockResolvedValue(true)) {
  render(
    <TooltipProvider>
      <LibraryView onOpen={vi.fn()} onAutoReplay={vi.fn()} onReferenceRecord={onReferenceRecord} />
    </TooltipProvider>,
  );
  return onReferenceRecord;
}

beforeEach(() => {
  vi.clearAllMocks();
  onGuidesChanged.mockReturnValue(() => undefined);
  getGuides.mockResolvedValue([guide]);
  getGuideDomain.mockResolvedValue('app.test');
});

describe('the reference recording button in the library list', () => {
  it('sits between auto replay and star', async () => {
    show();

    const reference = await screen.findByRole('button', { name: 'editor.referenceRecord' });

    expect(reference.previousElementSibling?.getAttribute('aria-label')).toBe('replay.auto');
  });

  it('starts a reference recording for that guide', async () => {
    const onReferenceRecord = show();

    fireEvent.click(await screen.findByRole('button', { name: 'editor.referenceRecord' }));

    await waitFor(() => expect(onReferenceRecord).toHaveBeenCalledWith('g1'));
  });

  it('says so when the recording cannot start', async () => {
    show(vi.fn().mockResolvedValue(false));

    fireEvent.click(await screen.findByRole('button', { name: 'editor.referenceRecord' }));

    expect(await screen.findByText('recording.cannotStart')).toBeTruthy();
  });

  it('is left out when no handler is given', async () => {
    render(
      <TooltipProvider>
        <LibraryView onOpen={vi.fn()} />
      </TooltipProvider>,
    );

    await screen.findByText('Weekly report');
    expect(screen.queryByRole('button', { name: 'editor.referenceRecord' })).toBeNull();
  });
});
