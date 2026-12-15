export function formatStepDelay(ms: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(ms / 1000);
}
