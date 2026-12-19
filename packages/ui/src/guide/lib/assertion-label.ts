import { i18n } from '@mimik/core/env';
import type { StepAssertion } from '@mimik/core/guides/types';

const KIND_KEYS: Record<StepAssertion['kind'], string> = {
  exists: 'editor.assertionExists',
  'text-equals': 'editor.assertionTextEquals',
  'text-contains': 'editor.assertionTextContains',
  'value-equals': 'editor.assertionValueEquals',
};

export function assertionLabel(assertion: StepAssertion): string {
  const kind = i18n.t(KIND_KEYS[assertion.kind]);
  return assertion.kind === 'exists' || !assertion.value ? kind : `${kind}: ${assertion.value}`;
}
