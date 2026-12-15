import type { ElementMeta } from '@/core/guides/types';
import { hasSecretAutocomplete } from './has-secret-autocomplete';

const LEGACY_SECRET_FIELD = /(?:^|[^a-z])(?:password|passwd|pwd|otp|passcode)(?![a-z])|密码|验证码/i;

const LEGACY_NAME_ATTRIBUTES: (keyof ElementMeta)[] = ['id', 'name', 'ariaLabel', 'label', 'placeholder'];

function legacySecretField(meta: ElementMeta): string | null {
  if (!['input', 'textarea', 'select'].includes(meta.tag ?? '')) return null;
  const id = meta.id ?? /^#([\w-]+)$/.exec(meta.cssSelector ?? '')?.[1];
  const named = LEGACY_NAME_ATTRIBUTES.some((key) => {
    const value = key === 'id' ? id : meta[key];
    return typeof value === 'string' && LEGACY_SECRET_FIELD.test(value);
  });
  return named ? 'password' : null;
}

export function secretFieldReason(meta: ElementMeta): string | null {
  if (meta.inputType === 'password') return 'password';
  if (meta.autocomplete !== undefined) return hasSecretAutocomplete(meta.autocomplete) ? 'autocomplete' : null;
  return legacySecretField(meta);
}
