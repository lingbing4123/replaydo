import { hasSecretAutocomplete } from './has-secret-autocomplete';

export function isSecretInput(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement && el.type === 'password') return true;
  return hasSecretAutocomplete(el.getAttribute('autocomplete'));
}
