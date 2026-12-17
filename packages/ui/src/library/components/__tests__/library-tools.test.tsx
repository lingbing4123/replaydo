// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TooltipProvider } from '../../../components/ui/tooltip';
import { useFullviewStore } from '../../../stores/fullview';
import { LibraryTools } from '../LibraryTools';

afterEach(() => {
  useFullviewStore.getState().setPageSize(20);
});

describe('the page size picker', () => {
  it('offers ten, twenty, a hundred and a thousand guides per page', () => {
    render(
      <TooltipProvider>
        <LibraryTools />
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByText('library.perPage[20]'));

    for (const size of ['10', '20', '100', '1000']) {
      expect(screen.getByText(size)).toBeTruthy();
    }
  });

  it('keeps the chosen page size in the store', () => {
    render(
      <TooltipProvider>
        <LibraryTools />
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByText('library.perPage[20]'));
    fireEvent.click(screen.getByText('100'));

    expect(useFullviewStore.getState().pageSize).toBe(100);
  });
});
