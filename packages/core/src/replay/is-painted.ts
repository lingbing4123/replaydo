export function isPainted(el: HTMLElement): boolean {
  if (el.hidden || el.closest('[hidden]')) return false;
  const { width, height } = el.getBoundingClientRect();
  if (width === 0 || height === 0) return false;
  return el.ownerDocument.defaultView?.getComputedStyle(el).visibility !== 'hidden';
}
