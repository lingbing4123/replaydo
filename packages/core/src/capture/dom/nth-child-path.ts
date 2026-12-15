const MAX_DEPTH = 16;

function part(el: Element): string {
  const tag = el.localName;
  const parent = el.parentElement;
  if (!parent || parent === el.ownerDocument.documentElement) return tag;
  return `${tag}:nth-child(${[...parent.children].indexOf(el) + 1})`;
}

export function nthChildPath(el: Element): string {
  const parts: string[] = [];
  for (let node: Element | null = el; node && parts.length < MAX_DEPTH; node = node.parentElement) {
    if (node === node.ownerDocument.documentElement) break;
    parts.unshift(part(node));
  }
  return parts.join(' > ');
}
