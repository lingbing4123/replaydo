import { replayClick } from '@/core/capture/events/click-intercept';
import { ActionFailed } from './action-failed';

const CLICK_INIT: PointerEventInit = {
  bubbles: true,
  cancelable: true,
  composed: true,
  detail: 1,
  button: 0,
  buttons: 1,
  pointerId: 1,
  pointerType: 'mouse',
  isPrimary: true,
};

export function clickElement(el: HTMLElement): void {
  const control = el.closest<HTMLElement>('button, input, select, textarea, fieldset, option, optgroup');
  if (control?.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') {
    throw new ActionFailed('disabled', el.tagName.toLowerCase());
  }
  replayClick(el, CLICK_INIT);
}
