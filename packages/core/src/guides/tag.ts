import { i18n } from '@/core/env';

export function deriveGuideTags(title: string): string[] {
  const normalized = title.replace(/－/g, '-').trim();
  const parts = normalized
    .split('-')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return [i18n.t('library.untagged')];
  return parts.length > 1 ? [parts[0]!, parts[1]!] : [parts[0]!];
}
