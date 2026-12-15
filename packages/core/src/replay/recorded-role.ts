import type { ElementMeta } from '@/core/guides/types';

const INPUT_ROLES: Record<string, string> = {
  button: 'button',
  checkbox: 'checkbox',
  email: 'textbox',
  number: 'spinbutton',
  radio: 'radio',
  range: 'slider',
  search: 'searchbox',
  submit: 'button',
  tel: 'textbox',
  text: 'textbox',
  url: 'textbox',
};

const TAG_ROLES: Record<string, string> = { a: 'link', button: 'button', img: 'img', select: 'combobox' };

export function recordedRole(meta: ElementMeta): string | null {
  const tag = meta.tag ?? '';
  if (meta.role && meta.role !== tag) return meta.role;
  if (tag === 'a' && !meta.href) return null;
  if (tag === 'input') return INPUT_ROLES[(meta.inputType ?? 'text').toLowerCase()] ?? null;
  if (tag === 'textarea') return 'textbox';
  return TAG_ROLES[tag] ?? null;
}
