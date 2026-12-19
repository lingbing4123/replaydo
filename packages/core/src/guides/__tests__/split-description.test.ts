import { describe, expect, it } from 'vitest';
import { splitDescription } from '../split-description';

describe('splitDescription', () => {
  it('splits on a newline', () => {
    expect(splitDescription('Click Save\nType the name')).toEqual(['Click Save', 'Type the name']);
  });

  it('keeps the sentence punctuation on the first part', () => {
    expect(splitDescription('Click Save. Type the name')).toEqual(['Click Save.', 'Type the name']);
    expect(splitDescription('点击保存。输入名称')).toEqual(['点击保存。', '输入名称']);
  });

  it('returns null when there is nothing to split', () => {
    expect(splitDescription('Click Save')).toBeNull();
    expect(splitDescription('')).toBeNull();
    expect(splitDescription('。only punctuation')).toBeNull();
  });
});
