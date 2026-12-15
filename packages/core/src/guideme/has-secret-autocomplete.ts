const SECRET_AUTOCOMPLETE = ['current-password', 'new-password', 'one-time-code'];

export function hasSecretAutocomplete(autocomplete: string | null | undefined): boolean {
  if (!autocomplete) return false;
  const tokens = autocomplete.split(/\s+/);
  return SECRET_AUTOCOMPLETE.some((token) => tokens.includes(token));
}
