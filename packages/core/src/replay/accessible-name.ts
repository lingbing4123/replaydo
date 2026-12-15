const READABLE = /[\p{L}\p{N}]/u;

function tidy(text: string | null | undefined): string | null {
  const value = (text ?? '').replace(/\s+/g, ' ').trim();
  return value && READABLE.test(value) ? value : null;
}

export function accessibleName(el: HTMLElement): string | null {
  const attr = (name: string) => tidy(el.getAttribute(name));
  const references = el.getAttribute('aria-labelledby');
  if (references) {
    const parts = references.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '');
    const referenced = tidy(parts.join(' '));
    if (referenced) return referenced;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    const label = el.labels?.[0];
    const text = label ? tidy(label.textContent) : null;
    if (text) return text;
  }
  return attr('aria-label') ?? attr('title') ?? attr('placeholder') ?? attr('alt') ?? tidy(el.textContent);
}
