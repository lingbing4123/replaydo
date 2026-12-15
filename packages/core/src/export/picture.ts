import type { ImageQuality } from './options';

export interface PictureLimit {
  maxWidth: number;
  quality: number;
}

export const EXPORT_PICTURES: Record<ImageQuality, Record<'docx' | 'pdf' | 'html' | 'markdown', PictureLimit>> = {
  high: {
    docx: { maxWidth: 1600, quality: 0.88 },
    pdf: { maxWidth: 2000, quality: 0.85 },
    html: { maxWidth: 2000, quality: 0.88 },
    markdown: { maxWidth: 2000, quality: 0.88 },
  },
  medium: {
    docx: { maxWidth: 1040, quality: 0.82 },
    pdf: { maxWidth: 1600, quality: 0.82 },
    html: { maxWidth: 1600, quality: 0.85 },
    markdown: { maxWidth: 1600, quality: 0.85 },
  },
  low: {
    docx: { maxWidth: 800, quality: 0.75 },
    pdf: { maxWidth: 1200, quality: 0.75 },
    html: { maxWidth: 1200, quality: 0.75 },
    markdown: { maxWidth: 1200, quality: 0.75 },
  },
};
