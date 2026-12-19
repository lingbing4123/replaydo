import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  globalThis.BroadcastChannel = class {
    postMessage() {}
    addEventListener() {}
    removeEventListener() {}
    close() {}
  } as unknown as typeof BroadcastChannel;
});

import type { ParsedBundle } from '@/core/transfer/parse';
import { BUNDLE_VERSION } from '@/core/transfer/schema';
import { db } from '../db';
import { getGuide, getGuideTagOptions, importGuide, updateGuideCaseMeta, updateGuideTitle } from '../service';
import { deriveGuideTags } from '../tag';
import type { Guide } from '../types';

function makeBundle(title: string, caseMeta?: ParsedBundle['manifest']['guide']['caseMeta']): ParsedBundle {
  return {
    manifest: {
      version: BUNDLE_VERSION,
      exportedAt: 1_700_000_000_000,
      guide: { title, createdAt: 1_600_000_000_000, ...(caseMeta ? { caseMeta } : {}) },
      sourceDomain: 'app.example.com',
      redacted: { screenshots: true, inputValues: true, urls: 'path' },
      steps: [],
      screenshots: [],
    },
    images: new Map(),
  };
}

async function seedGuide(id: string, title: string): Promise<Guide> {
  const guide: Guide = {
    id,
    title,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    stepIds: [],
    starred: false,
    deletedAt: null,
  };
  await db.guides.add(guide);
  return guide;
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('deriveGuideTags', () => {
  it('takes the first two segments split on a hyphen', () => {
    expect(deriveGuideTags('CRM-Customer-List')).toEqual(['CRM', 'Customer']);
  });

  it('treats the full-width hyphen the same as the ASCII one', () => {
    expect(deriveGuideTags('CRM－Customer－List')).toEqual(['CRM', 'Customer']);
  });

  it('returns both segments when there is one hyphen', () => {
    expect(deriveGuideTags('CRM-Customer')).toEqual(['CRM', 'Customer']);
  });

  it('returns the whole title when there is no hyphen', () => {
    expect(deriveGuideTags('Reset a password')).toEqual(['Reset a password']);
  });

  it('trims segments and skips empty ones', () => {
    expect(deriveGuideTags('  CRM -  - Customer  ')).toEqual(['CRM', 'Customer']);
  });

  it('falls back to the untagged label for an empty title', () => {
    expect(deriveGuideTags('   ')).toEqual(['library.untagged']);
    expect(deriveGuideTags('---')).toEqual(['library.untagged']);
  });
});

describe('guide tags in the store', () => {
  it('re-derives tags when the title changes', async () => {
    await seedGuide('g1', 'Old title');

    await updateGuideTitle('g1', 'ERP-Orders-Export');

    expect((await getGuide('g1'))?.guide.tags).toEqual(['ERP', 'Orders']);
  });

  it('lists the unique primary and secondary tag pairs of every live guide', async () => {
    await seedGuide('g1', 'ERP-Orders');
    await seedGuide('g2', 'ERP-Customers');
    await seedGuide('g3', 'CRM-Leads');
    await seedGuide('g4', 'Standalone');

    expect(await getGuideTagOptions()).toEqual([
      { primary: 'CRM', secondary: 'Leads' },
      { primary: 'ERP', secondary: 'Customers' },
      { primary: 'ERP', secondary: 'Orders' },
      { primary: 'Standalone' },
    ]);
  });

  it('derives tags from the title when importing a bundle', async () => {
    const guideId = await importGuide(makeBundle('ERP-Orders-Export'));

    expect((await getGuide(guideId))?.guide.tags).toEqual(['ERP', 'Orders']);
  });

  it('keeps the case fields from an imported bundle', async () => {
    const guideId = await importGuide(
      makeBundle('ERP-Orders', { caseId: 'TC-001', precondition: 'Signed in', expected: 'Order saved' }),
    );

    expect((await getGuide(guideId))?.guide.caseMeta).toEqual({
      caseId: 'TC-001',
      precondition: 'Signed in',
      expected: 'Order saved',
    });
  });

  it('saves and clears the case fields', async () => {
    await seedGuide('g1', 'ERP-Orders');

    await updateGuideCaseMeta('g1', { caseId: 'TC-001', expected: 'Order saved' });
    expect((await getGuide('g1'))?.guide.caseMeta).toEqual({ caseId: 'TC-001', expected: 'Order saved' });

    await updateGuideCaseMeta('g1', undefined);
    expect((await getGuide('g1'))?.guide.caseMeta).toBeUndefined();
  });
});
