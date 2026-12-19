// @vitest-environment jsdom

import type { Guide } from '@mimik/core/guides/types';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const guide = {
  id: 'g1',
  title: 'Export a budget to PDF',
  tags: ['Export', 'Budget'],
  stepIds: ['s1'],
  starred: false,
  updatedAt: 1,
} as Guide;
const other = {
  id: 'g2',
  title: 'Invite a teammate',
  tags: ['Invite', 'Team'],
  stepIds: ['s2'],
  starred: false,
  updatedAt: 2,
} as Guide;

vi.mock('@mimik/core/guides/service', () => ({
  getGuides: async () => [guide, other],
  getStarredGuides: async () => [],
  getTrashedGuides: async () => [],
  getFirstScreenshot: async () => null,
  getStepsForGuide: async () => [],
  onGuidesChanged: () => () => {},
  permanentlyDeleteGuide: vi.fn(),
  restoreGuide: vi.fn(),
  softDeleteGuide: vi.fn(),
  toggleStar: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

import { useFullviewStore } from '../../../stores/fullview';
import { LibraryContent } from '../LibraryContent';

afterEach(() => {
  useFullviewStore.getState().setSelecting(false);
  useFullviewStore.getState().setQuery('');
  useFullviewStore.getState().setPrimaryTagFilter(null);
  useFullviewStore.getState().setSecondaryTagFilter(null);
});

describe('LibraryContent', () => {
  it('shows the guides every time it mounts, not only the first', async () => {
    const first = render(<LibraryContent category="all" />);
    expect(await screen.findByText('Export a budget to PDF')).toBeTruthy();
    first.unmount();

    render(<LibraryContent category="all" />);
    expect(await screen.findByText('Export a budget to PDF')).toBeTruthy();
  });

  it('marks a guide instead of opening it while selecting', async () => {
    render(<LibraryContent category="all" />);
    await screen.findByText('Export a budget to PDF');
    act(() => useFullviewStore.getState().setSelecting(true));

    fireEvent.click(screen.getByText('Export a budget to PDF'));

    expect(useFullviewStore.getState().selectedIds.has('g1')).toBe(true);
    expect(useFullviewStore.getState().selectedIds.size).toBe(1);
  });

  it('filters the guides as the query is typed', async () => {
    render(<LibraryContent category="all" />);
    await screen.findByText('Export a budget to PDF');
    expect(screen.getByText('Invite a teammate')).toBeTruthy();

    act(() => useFullviewStore.getState().setQuery('budget'));

    await waitFor(() => expect(screen.queryByText('Invite a teammate')).toBeNull());
    expect(screen.getByText('Export a budget to PDF')).toBeTruthy();
  });

  it('filters the guides by the selected primary tag', async () => {
    render(<LibraryContent category="all" />);
    await screen.findByText('Export a budget to PDF');
    expect(screen.getByText('Invite a teammate')).toBeTruthy();

    act(() => useFullviewStore.getState().setPrimaryTagFilter('Export'));

    await waitFor(() => expect(screen.queryByText('Invite a teammate')).toBeNull());
    expect(screen.getByText('Export a budget to PDF')).toBeTruthy();
  });

  it('filters the guides by the selected secondary tag', async () => {
    render(<LibraryContent category="all" />);
    await screen.findByText('Export a budget to PDF');
    expect(screen.getByText('Invite a teammate')).toBeTruthy();

    act(() => useFullviewStore.getState().setSecondaryTagFilter('Team'));

    await waitFor(() => expect(screen.queryByText('Export a budget to PDF')).toBeNull());
    expect(screen.getByText('Invite a teammate')).toBeTruthy();
  });
});
