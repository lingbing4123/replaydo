import type { Screenshot, ScreenshotBounds } from '@/core/guides/types';
import { drawAnnotation } from './draw';
import { resolveTarget, resolveViewport } from './geometry';
import type { Annotation } from './types';

interface RenderOptions {
  format?: 'image/webp' | 'image/jpeg' | 'image/png';
  quality?: number;
  viewport?: ScreenshotBounds;
  target?: boolean;
  annotations?: 'all' | 'redactions';
  maxWidth?: number;
}

function scaled(annotation: Annotation, scale: number): Annotation {
  if (scale === 1) return annotation;
  switch (annotation.type) {
    case 'box':
    case 'ellipse':
    case 'target':
      return {
        ...annotation,
        x: annotation.x * scale,
        y: annotation.y * scale,
        w: annotation.w * scale,
        h: annotation.h * scale,
        ...(annotation.type === 'box' ? { radius: (annotation.radius ?? 0) * scale } : {}),
      };
    case 'arrow':
      return {
        ...annotation,
        x1: annotation.x1 * scale,
        y1: annotation.y1 * scale,
        x2: annotation.x2 * scale,
        y2: annotation.y2 * scale,
      };
    case 'text':
      return { ...annotation, x: annotation.x * scale, y: annotation.y * scale, size: annotation.size * scale };
    case 'freehand':
      return { ...annotation, points: annotation.points.map((value) => value * scale) };
    case 'redact':
      return {
        ...annotation,
        x: annotation.x * scale,
        y: annotation.y * scale,
        w: annotation.w * scale,
        h: annotation.h * scale,
      };
    default:
      return annotation;
  }
}

export async function imageDimensions(file: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  bitmap.close();
  return { width, height };
}

export async function renderScreenshot(screenshot: Screenshot, opts: RenderOptions = {}): Promise<Blob> {
  const { format = 'image/webp', quality = 0.85 } = opts;
  const viewport = opts.viewport ?? resolveViewport(screenshot);
  const bitmap = await createImageBitmap(screenshot.blob);

  const scale = opts.maxWidth && viewport.width > opts.maxWidth ? opts.maxWidth / viewport.width : 1;
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(viewport.width * scale)),
    Math.max(1, Math.round(viewport.height * scale)),
  );
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, viewport.x, viewport.y, viewport.width, viewport.height, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const originX = scale === 1 ? viewport.x : viewport.x * scale;
  const originY = scale === 1 ? viewport.y : viewport.y * scale;
  ctx.translate(-originX, -originY);

  const target = opts.target === false ? null : resolveTarget(screenshot);
  if (target) {
    drawAnnotation(
      ctx,
      scaled(
        {
          id: 'target',
          type: 'target',
          x: target.x,
          y: target.y,
          w: target.width,
          h: target.height,
          color: target.color,
          border: target.border,
        },
        scale,
      ),
      originX,
      originY,
    );
  }

  const only = opts.annotations ?? 'all';
  for (const a of screenshot.edits?.annotations ?? []) {
    if (only === 'redactions' && a.type !== 'redact') continue;
    drawAnnotation(ctx, scaled(a, scale), originX, originY);
  }

  return canvas.convertToBlob({ type: format, quality });
}
