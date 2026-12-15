import { i18n } from '#imports';
import { type Annotation, FONT_FAMILIES } from '@/core/screenshot/types';

export interface DialogMock {
  rect: { x: number; y: number; width: number; height: number };
  annotations: Annotation[];
}

const CARD_WIDTH_CAP = 560;
const CARD_WIDTH_MIN = 280;
const LINE_HEIGHT = 22;
const CARD_PADDING = 18;
const CARD_TITLE_SPACE = 26;
const OK_WIDTH = 72;
const OK_HEIGHT = 28;
const OK_MARGIN = 14;

function wrapMessage(message: string, cardWidth: number): string[] {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return message ? [message] : [''];
  ctx.font = `500 14px ${FONT_FAMILIES['sans-serif']}`;
  const maxWidth = cardWidth - CARD_PADDING * 2;
  const lines: string[] = [];
  for (const paragraph of message.split('\n')) {
    let line = '';
    for (const char of paragraph) {
      if (ctx.measureText(line + char).width > maxWidth && line) {
        lines.push(line);
        line = char;
      } else {
        line += char;
      }
    }
    lines.push(line);
  }
  return lines.length > 0 ? lines : [''];
}

export function dialogMock(message: string): DialogMock {
  const dpr = window.devicePixelRatio || 1;
  const cardWidth = Math.min(CARD_WIDTH_CAP, Math.max(CARD_WIDTH_MIN, window.innerWidth * 0.4));
  const lines = wrapMessage(message, cardWidth);
  const bodyHeight = Math.max(lines.length * LINE_HEIGHT, LINE_HEIGHT);
  const cardHeight = CARD_PADDING + CARD_TITLE_SPACE + bodyHeight + OK_MARGIN * 2 + OK_HEIGHT;
  const x = Math.round((window.innerWidth - cardWidth) / 2);
  const y = Math.round((window.innerHeight - cardHeight) / 2);

  const px = (v: number) => Math.round(v * dpr);
  const card: Annotation = {
    id: crypto.randomUUID(),
    type: 'box',
    x: px(x),
    y: px(y),
    w: px(cardWidth),
    h: px(cardHeight),
    color: '#D0D5DD',
    fill: '#FFFFFF',
    lineWidth: 'xs',
    radius: 8,
  };
  const messageText: Annotation = {
    id: crypto.randomUUID(),
    type: 'text',
    x: px(x + CARD_PADDING),
    y: px(y + CARD_PADDING + CARD_TITLE_SPACE + 14),
    text: lines.join('\n'),
    color: '#202124',
    size: px(14),
    fontFamily: 'sans-serif',
  };
  const okBox: Annotation = {
    id: crypto.randomUUID(),
    type: 'box',
    x: px(x + cardWidth - OK_MARGIN - OK_WIDTH),
    y: px(y + cardHeight - OK_MARGIN - OK_HEIGHT),
    w: px(OK_WIDTH),
    h: px(OK_HEIGHT),
    color: '#4F46E5',
    fill: '#4F46E5',
    lineWidth: 'none',
    radius: 6,
  };
  const okText: Annotation = {
    id: crypto.randomUUID(),
    type: 'text',
    x: px(x + cardWidth - OK_MARGIN - OK_WIDTH / 2 - 8),
    y: px(y + cardHeight - OK_MARGIN - OK_HEIGHT / 2 + 5),
    text: i18n.t('steps.dialogOk'),
    color: '#FFFFFF',
    size: px(12),
    fontFamily: 'sans-serif',
  };

  return {
    rect: { x, y, width: cardWidth, height: cardHeight },
    annotations: [card, messageText, okBox, okText],
  };
}
