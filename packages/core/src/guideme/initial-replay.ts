import type { ReplayState } from './session';

export function initialReplay(): ReplayState {
  return { status: 'running', singleStep: false, breakpoints: [], released: null, failures: [] };
}
