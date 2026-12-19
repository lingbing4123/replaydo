import { i18n } from '@/core/env';
import { actionSteps } from '@/core/guides/blocks';
import type { Guide, Step } from '@/core/guides/types';

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function exportGuideAsCSV(guide: Guide, steps: Step[]): string {
  const actions = actionSteps(steps);
  const stepLines = actions.map((step, index) => `${index + 1}. ${step.description}`).join('\n');
  const header = [
    i18n.t('export.csvCaseId'),
    i18n.t('export.csvTitle'),
    i18n.t('export.csvPrecondition'),
    i18n.t('export.csvSteps'),
    i18n.t('export.csvExpected'),
  ];
  const row = [
    guide.caseMeta?.caseId ?? '',
    guide.title,
    guide.caseMeta?.precondition ?? '',
    stepLines,
    guide.caseMeta?.expected ?? '',
  ];
  const lines = [header, row].map((cells) => cells.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
