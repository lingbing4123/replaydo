import { ActionFailed } from './action-failed';

const INPUT_EVENT = { bubbles: true } as const;

function nativeSetter(el: HTMLElement): ((value: string) => void) | null {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLInputElement
        ? HTMLInputElement.prototype
        : null;
  const set = proto ? Object.getOwnPropertyDescriptor(proto, 'value')?.set : undefined;
  return set ? (value) => set.call(el, value) : null;
}

export function fillField(el: HTMLElement, value: string): void {
  const host = el.isContentEditable ? (el.closest<HTMLElement>('[contenteditable]') ?? el) : el;
  host.focus();

  if (host instanceof HTMLSelectElement) {
    host.value = value;
    if (host.value !== value) throw new ActionFailed('not-a-field', `no option "${value}"`);
    host.dispatchEvent(new Event('input', INPUT_EVENT));
    host.dispatchEvent(new Event('change', INPUT_EVENT));
    return;
  }

  if (host.isContentEditable) {
    host.textContent = value;
    host.dispatchEvent(new Event('input', INPUT_EVENT));
    return;
  }

  const set = nativeSetter(host);
  if (!set) throw new ActionFailed('not-a-field', host.tagName.toLowerCase());
  set(value);
  host.dispatchEvent(new Event('input', INPUT_EVENT));
}
