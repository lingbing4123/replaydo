import type { StepAssertion } from '@/core/guides/types';

export function verifyAssertion(el: HTMLElement, assertion: StepAssertion): boolean {
  if (assertion.kind === 'exists') return true;
  const expected = assertion.value ?? '';
  if (assertion.kind === 'value-equals') {
    const value = 'value' in el ? String((el as HTMLInputElement).value) : (el.textContent ?? '').trim();
    return value === expected;
  }
  const text = (el.textContent ?? '').trim();
  if (assertion.kind === 'text-equals') return text === expected.trim();
  return text.includes(expected);
}
