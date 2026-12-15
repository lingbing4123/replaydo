import { describe, expect, it } from 'vitest';
import type { ElementMeta, Step } from '@/core/guides/types';
import { replayInputRows } from '../lib/replay-input-rows';
import { replayOverrides } from '../lib/replay-overrides';
import { replayRowState } from '../lib/replay-row-state';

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
    guideId: 'g',
    index,
    description: `Step ${id}`,
    action: 'input',
    url: 'https://app.test/',
    timestamp: index,
    inputValue: `old-${id}`,
    elementMeta: meta(),
    ...overrides,
  };
}

describe('replayInputRows', () => {
  it('lists the typing steps in play, with their step numbers and recorded values', () => {
    const rows = replayInputRows([step('a', 0), step('b', 1)]);

    expect(rows.map((row) => [row.step.id, row.number, row.recorded])).toEqual([
      ['a', 1, 'old-a'],
      ['b', 2, 'old-b'],
    ]);
  });

  it('leaves out clicks, headings, skipped steps and passwords', () => {
    const rows = replayInputRows([
      step('click', 0, { action: 'click', inputValue: undefined }),
      step('heading', 1, { blockType: 'heading' }),
      step('skipped', 2, { skipRule: { mode: 'manual' } }),
      step('secret', 3, { elementMeta: meta({ inputType: 'password' }) }),
      step('otp', 4, { elementMeta: meta({ autocomplete: 'one-time-code' }) }),
      step('ok', 5),
    ]);

    expect(rows.map((row) => row.step.id)).toEqual(['ok']);
  });
});

describe('replayOverrides', () => {
  const rows = replayInputRows([step('a', 0), step('b', 1, { inputValue: undefined })]);

  it('sends only the values the user changed', () => {
    expect(replayOverrides(rows, { a: 'old-a', b: '' })).toBeUndefined();
    expect(replayOverrides(rows, { a: 'new', b: '' })).toEqual({ a: 'new' });
  });

  it('counts a cleared field as a change', () => {
    expect(replayOverrides(rows, { a: '', b: '' })).toEqual({ a: '' });
  });

  it('lets a step that lost its text be filled in', () => {
    expect(replayOverrides(rows, { a: 'old-a', b: 'typed here' })).toEqual({ b: 'typed here' });
  });
});

describe('replayRowState', () => {
  const rows = replayInputRows([step('a', 0), step('b', 1, { inputValue: undefined })]);

  it('tells an untouched value from a changed or missing one', () => {
    expect(replayRowState(rows[0]!, 'old-a')).toBe('unchanged');
    expect(replayRowState(rows[0]!, 'new')).toBe('changed');
    expect(replayRowState(rows[0]!, '')).toBe('missing');
    expect(replayRowState(rows[1]!, '')).toBe('missing');
    expect(replayRowState(rows[1]!, 'filled')).toBe('changed');
  });
});
