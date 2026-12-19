// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { verifyAssertion } from '../verify-assertion';

describe('verifyAssertion', () => {
  it('passes an exists assertion for any element', () => {
    const el = document.createElement('div');
    expect(verifyAssertion(el, { kind: 'exists' })).toBe(true);
  });

  it('compares trimmed text for text-equals and text-contains', () => {
    const el = document.createElement('p');
    el.textContent = '  Saved successfully  ';

    expect(verifyAssertion(el, { kind: 'text-equals', value: 'Saved successfully' })).toBe(true);
    expect(verifyAssertion(el, { kind: 'text-equals', value: 'Saved' })).toBe(false);
    expect(verifyAssertion(el, { kind: 'text-contains', value: 'success' })).toBe(true);
    expect(verifyAssertion(el, { kind: 'text-contains', value: 'failed' })).toBe(false);
  });

  it('compares the value of an input for value-equals', () => {
    const input = document.createElement('input');
    input.value = 'ada@example.com';

    expect(verifyAssertion(input, { kind: 'value-equals', value: 'ada@example.com' })).toBe(true);
    expect(verifyAssertion(input, { kind: 'value-equals', value: 'grace@example.com' })).toBe(false);
  });
});
