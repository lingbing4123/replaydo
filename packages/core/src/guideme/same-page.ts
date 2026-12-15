function pageUrl(raw: string | null | undefined): { origin: string; path: string; hash: string } | null {
  if (typeof raw !== 'string' || raw === '') return null;
  try {
    const url = new URL(raw);
    return { origin: url.origin, path: url.pathname.replace(/\/$/, ''), hash: url.hash };
  } catch {
    return null;
  }
}

export function isSamePage(a: string | null | undefined, b: string | null | undefined): boolean {
  if (a === b) return true;
  const left = pageUrl(a);
  const right = pageUrl(b);
  if (!left || !right) return false;
  if (left.origin !== right.origin || left.path !== right.path) return false;
  return left.hash === '' || left.hash === right.hash;
}
