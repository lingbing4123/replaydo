export const TARGET_STROKE = 3.5;
export const TARGET_RADIUS = 12;
export const MIN_TARGET_RING_PX = 16;

export interface TargetRing {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export function targetRing(rect: { x: number; y: number; width: number; height: number }): TargetRing {
  const width = Math.max(rect.width, MIN_TARGET_RING_PX);
  const height = Math.max(rect.height, MIN_TARGET_RING_PX);
  return {
    x: rect.x - (width - rect.width) / 2,
    y: rect.y - (height - rect.height) / 2,
    width,
    height,
    radius: Math.min(TARGET_RADIUS, Math.min(width, height) / 2),
  };
}
