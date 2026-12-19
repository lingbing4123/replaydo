import { describe, expect, it } from 'vitest';
import { exportGuideAsCSV } from '@/core/export/csv-export';
import type { Guide, Step } from '@/core/guides/types';

const guide: Guide = {
  id: 'guide-1',
  title: 'Reset password',
  caseMeta: {
    caseId: 'TC-001',
    precondition: 'User is signed out',
    expected: 'Password is reset',
  },
  createdAt: 1,
  updatedAt: 1,
  stepIds: [],
  starred: false,
  deletedAt: null,
};

function makeStep(overrides: Partial<Step> = {}): Step {
  return {
    id: 'step-1',
    guideId: 'guide-1',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test/settings',
    timestamp: 1,
    ...overrides,
  };
}

describe('exportGuideAsCSV', () => {
  it('writes a BOM, a header row and one case row with numbered steps', () => {
    const csv = exportGuideAsCSV(guide, [
      makeStep(),
      makeStep({ id: 'step-2', index: 1, description: 'Type the new password', action: 'input' }),
    ]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('export.csvCaseId,export.csvTitle,export.csvPrecondition,export.csvSteps,export.csvExpected');
    expect(lines[1]).toBe(
      'TC-001,Reset password,User is signed out,"1. Click Save\n2. Type the new password",Password is reset',
    );
  });

  it('escapes quotes and commas and leaves out blocks', () => {
    const csv = exportGuideAsCSV({ ...guide, title: 'Say "hi", now', caseMeta: undefined }, [
      makeStep({ description: 'Click "Save", then wait' }),
      makeStep({ id: 'block', index: 1, description: 'Heading', action: 'click', blockType: 'heading' }),
    ]);

    const row = csv.slice(1).split('\r\n')[1];
    expect(row).toBe(',"Say ""hi"", now",,"1. Click ""Save"", then wait",');
  });
});
