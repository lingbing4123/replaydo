// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImportGuideButton } from '../ImportGuideButton';

describe('the import button in the side panel', () => {
  it('asks for a .mimik file when pressed', () => {
    render(<ImportGuideButton onFile={vi.fn()} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const picker = vi.spyOn(input, 'click').mockImplementation(() => {});

    fireEvent.click(screen.getByRole('button', { name: 'import.button' }));

    expect(picker).toHaveBeenCalledTimes(1);
    expect(input.accept).toBe('.mimik');
  });

  it('hands over the file that was picked', () => {
    const onFile = vi.fn();
    render(<ImportGuideButton onFile={onFile} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['zip'], 'weekly report.mimik', { type: 'application/zip' });

    fireEvent.change(input, { target: { files: [file] } });

    expect(onFile).toHaveBeenCalledWith(file);
    expect(onFile).toHaveBeenCalledTimes(1);
  });

  it('says nothing when the picker is closed without a file', () => {
    const onFile = vi.fn();
    render(<ImportGuideButton onFile={onFile} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;

    fireEvent.change(input, { target: { files: [] } });

    expect(onFile).not.toHaveBeenCalled();
  });

  it('lets the same file be picked again after a failed import', () => {
    const onFile = vi.fn();
    render(<ImportGuideButton onFile={onFile} />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['zip'], 'guide.mimik');

    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.change(input, { target: { files: [file] } });

    expect(onFile).toHaveBeenCalledTimes(2);
    expect(input.value).toBe('');
  });
});
