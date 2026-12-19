const SEPARATORS = ['\n', '。', '；', ';', '！', '？', '. ', '! ', '? '];

export function splitDescription(text: string): [string, string] | null {
  const trimmed = text.trim();
  for (const separator of SEPARATORS) {
    const index = trimmed.indexOf(separator);
    if (index <= 0) continue;
    const keep = separator === '\n' ? 0 : separator.trimEnd().length;
    const first = trimmed.slice(0, index + keep).trim();
    const second = trimmed.slice(index + separator.length).trim();
    if (first && second) return [first, second];
  }
  return null;
}
