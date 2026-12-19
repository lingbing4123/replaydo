// @vitest-environment jsdom

import type { Step } from '@mimik/core/guides/types';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setStepAssertion } = vi.hoisted(() => ({ setStepAssertion: vi.fn() }));

vi.mock('@mimik/core/guides/service', () => ({
  setStepAssertion: (...args: unknown[]) => setStepAssertion(...args),
}));

import { StepAssertionEditor } from '../StepAssertionEditor';

function step(overrides: Partial<Step> = {}): Step {
  return {
    id: 's1',
    guideId: 'g1',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test/',
    timestamp: 1,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('the step assertion editor', () => {
  it('starts with no assertion', () => {
    render(<StepAssertionEditor step={step()} />);

    expect((screen.getByRole('combobox', { name: 'editor.assertion' }) as HTMLSelectElement).value).toBe('');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('saves an exists assertion without a value', () => {
    render(<StepAssertionEditor step={step()} />);

    fireEvent.change(screen.getByRole('combobox', { name: 'editor.assertion' }), { target: { value: 'exists' } });

    expect(setStepAssertion).toHaveBeenCalledWith('s1', { kind: 'exists' });
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('saves the expected value when the field loses focus', () => {
    render(<StepAssertionEditor step={step({ assertion: { kind: 'text-contains', value: 'Saved' } })} />);
    const input = screen.getByRole('textbox', { name: 'editor.assertionValuePlaceholder' });

    fireEvent.change(input, { target: { value: 'Done' } });
    fireEvent.blur(input);

    expect(setStepAssertion).toHaveBeenCalledWith('s1', { kind: 'text-contains', value: 'Done' });
  });

  it('clears the assertion when none is chosen', () => {
    render(<StepAssertionEditor step={step({ assertion: { kind: 'exists' } })} />);

    fireEvent.change(screen.getByRole('combobox', { name: 'editor.assertion' }), { target: { value: '' } });

    expect(setStepAssertion).toHaveBeenCalledWith('s1', undefined);
  });
});
