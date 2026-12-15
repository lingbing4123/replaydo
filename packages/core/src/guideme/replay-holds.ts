import type { ReplayState } from './session';

export function replayHolds(replay: ReplayState | undefined, stepIndex: number): boolean {
  if (replay?.status !== 'running') return true;
  return replay.breakpoints.includes(stepIndex) && replay.released !== stepIndex;
}
