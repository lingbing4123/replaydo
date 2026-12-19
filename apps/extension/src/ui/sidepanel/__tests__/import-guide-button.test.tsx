// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImportGuideButton } from '../ImportGuideButton';

describe('the import button in the side panel', () => {
  it('asks for replaydo, mimik and zip files when pressed', () => {
    render(<ImportGuideButton onFiles={vi.fn()} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const picker = vi.spyOn(input, 'click').mockImplementation(() => {});

    fireEvent.click(screen.getByRole('button', { name: 'import.button' }));

    expect(picker).toHaveBeenCalledTimes(1);
    expect(input.accept).toBe('.replaydo,.mimik,.zip');
    expect(input.multiple).toBe(true);
  });

  it('hands over every bundle and archive that was picked', () => {
    const onFiles = vi.fn();
    render(<ImportGuideButton onFiles={onFiles} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const first = new File(['zip'], 'weekly report.replaydo', { type: 'application/zip' });
    const second = new File(['zip'], 'legacy.mimik', { type: 'application/zip' });
    const third = new File(['zip'], 'batch.zip', { type: 'application/zip' });

    fireEvent.change(input, { target: { files: [first, second, third] } });

    expect(onFiles).toHaveBeenCalledWith([first, second, third]);
    expect(onFiles).toHaveBeenCalledTimes(1);
  });

  it('ignores files that are neither bundles nor archives', () => {
    const onFiles = vi.fn();
    render(<ImportGuideButton onFiles={onFiles} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;

    fireEvent.change(input, { target: { files: [new File(['x'], 'notes.txt')] } });

    expect(onFiles).not.toHaveBeenCalled();
  });

  it('says nothing when the picker is closed without a file', () => {
    const onFiles = vi.fn();
    render(<ImportGuideButton onFiles={onFiles} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;

    fireEvent.change(input, { target: { files: [] } });

    expect(onFiles).not.toHaveBeenCalled();
  });

  it('lets the same file be picked again after a failed import', () => {
    const onFiles = vi.fn();
    render(<ImportGuideButton onFiles={onFiles} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['zip'], 'guide.mimik');

    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.change(input, { target: { files: [file] } });

    expect(onFiles).toHaveBeenCalledTimes(2);
    expect(input.value).toBe('');
  });
});
