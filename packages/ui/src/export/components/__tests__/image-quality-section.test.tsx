// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImageQualitySection } from '../ImageQualitySection';

describe('the picture quality choice in the export panel', () => {
  it('offers three levels and marks the current one', () => {
    render(<ImageQualitySection value="medium" onChange={vi.fn()} />);

    expect(screen.getByText('exportPreview.quality_high').closest('button')?.getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(screen.getByText('exportPreview.quality_medium').closest('button')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByText('exportPreview.quality_low').closest('button')?.getAttribute('aria-pressed')).toBe('false');
  });

  it('reports the level the user picks', () => {
    const onChange = vi.fn();
    render(<ImageQualitySection value="medium" onChange={onChange} />);

    fireEvent.click(screen.getByText('exportPreview.quality_low'));

    expect(onChange).toHaveBeenCalledWith('low');
  });
});
