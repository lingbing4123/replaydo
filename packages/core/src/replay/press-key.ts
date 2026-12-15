import { ActionFailed } from './action-failed';

interface HeldKeys {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
}

const MODIFIERS: Record<string, keyof HeldKeys> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  '⌃': 'ctrl',
  alt: 'alt',
  option: 'alt',
  altgr: 'alt',
  '⌥': 'alt',
  shift: 'shift',
  '⇧': 'shift',
  meta: 'meta',
  cmd: 'meta',
  command: 'meta',
  commandorcontrol: 'meta',
  cmdorctrl: 'meta',
  super: 'meta',
  '⌘': 'meta',
};

const CODES: Record<string, string> = {
  Spacebar: 'Space',
  Esc: 'Escape',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Del: 'Delete',
};

function parse(combo: string): { held: HeldKeys; key: string } | null {
  const plus = combo.endsWith('++') ? '+' : null;
  const source = plus ? combo.slice(0, -2) : combo;
  const tokens = source.match(/[⌃⌥⇧⌘]|[^+⌃⌥⇧⌘]+/g) ?? [];
  const held = { ctrl: false, alt: false, shift: false, meta: false };
  let key = plus;
  for (const token of tokens) {
    const modifier = MODIFIERS[token.toLowerCase()];
    if (modifier) held[modifier] = true;
    else key = token;
  }
  if (!key) return null;
  if (key.length === 1 && !held.shift) key = key.toLowerCase();
  return { held, key };
}

export function pressKey(target: HTMLElement, combo: string): void {
  const parsed = parse(combo.trim());
  if (!parsed) throw new ActionFailed('unsupported-key', combo);
  const { held, key } = parsed;
  const code = /^[a-z]$/i.test(key)
    ? `Key${key.toUpperCase()}`
    : /^\d$/.test(key)
      ? `Digit${key}`
      : key === 'Enter'
        ? 'Enter'
        : key === ' '
          ? 'Space'
          : (CODES[key] ?? key);
  const init: KeyboardEventInit = {
    key,
    code,
    ctrlKey: held.ctrl,
    altKey: held.alt,
    shiftKey: held.shift,
    metaKey: held.meta,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  target.dispatchEvent(new KeyboardEvent('keydown', init));
  if (key.length === 1) target.dispatchEvent(new KeyboardEvent('keypress', init));
  target.dispatchEvent(new KeyboardEvent('keyup', init));
}
