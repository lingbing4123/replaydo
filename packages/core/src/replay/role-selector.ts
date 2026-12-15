const NATIVE: Record<string, string> = {
  button: 'button, summary, input[type="button"], input[type="submit"], input[type="reset"]',
  checkbox: 'input[type="checkbox"]',
  combobox: 'select:not([multiple])',
  img: 'img',
  link: 'a[href]',
  radio: 'input[type="radio"]',
  searchbox: 'input[type="search"]',
  slider: 'input[type="range"]',
  spinbutton: 'input[type="number"]',
  textbox: 'input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="url"], textarea',
};

export function roleSelector(role: string): string {
  const explicit = `[role="${CSS.escape(role)}"]`;
  const native = NATIVE[role];
  if (!native) return explicit;
  const pieces = native.split(', ').map((piece) => `${piece}:not([role])`);
  return [explicit, ...pieces].join(', ');
}
