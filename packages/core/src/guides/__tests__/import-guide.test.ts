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

import { isReplayable } from '@/core/guideme/session';
import type { ParsedBundle } from '@/core/transfer/parse';
import { BUNDLE_VERSION } from '@/core/transfer/schema';
import { db } from '../db';
import { createGuide, getGuide, importGuide } from '../service';
import type { Step } from '../types';

function makeBundle(overrides: Partial<ParsedBundle['manifest']> = {}): ParsedBundle {
  return {
    manifest: {
      version: BUNDLE_VERSION,
      exportedAt: 1_700_000_000_000,
      guide: { title: 'Reset a password', description: 'How to do it', createdAt: 1_600_000_000_000 },
      sourceDomain: 'app.example.com',
      redacted: { screenshots: true, inputValues: true, urls: 'path' },
      steps: [
        { id: 'step-1', index: 0, description: 'Open settings', action: 'click', url: 'https://a.test', timestamp: 1 },
        { id: 'step-2', index: 1, description: 'Click save', action: 'click', url: 'https://a.test', timestamp: 2 },
      ],
      screenshots: [
        {
          id: 'ss-1',
          stepId: 'step-1',
          file: 'screenshots/ss-1.webp',
          mimeType: 'image/webp',
          width: 800,
          height: 600,
        },
      ],
      ...overrides,
    },
    images: new Map([['screenshots/ss-1.webp', new Blob(['pixels'], { type: 'image/webp' })]]),
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('importGuide', () => {
  it('adds the guide with its steps and screenshots', async () => {
    const guideId = await importGuide(makeBundle());
    const loaded = await getGuide(guideId);

    expect(loaded?.guide.title).toBe('Reset a password');
    expect(loaded?.guide.description).toBe('How to do it');
    expect(loaded?.steps.map((s) => s.description)).toEqual(['Open settings', 'Click save']);
    expect(loaded?.screenshots.size).toBe(1);
  });

  it('collapses a multi-line title arriving in a bundle', async () => {
    const id = await importGuide(makeBundle({ guide: { title: 'Set up\nyour profile', createdAt: 1 } }));
    expect((await getGuide(id))?.guide.title).toBe('Set up your profile');
  });

  it('mints new identifiers rather than reusing the ones in the file', async () => {
    const guideId = await importGuide(makeBundle());
    const loaded = await getGuide(guideId);

    expect(guideId).not.toBe('guide-1');
    expect(loaded?.steps.map((s) => s.id)).not.toContain('step-1');
    expect(loaded?.steps.every((s) => s.guideId === guideId)).toBe(true);
    expect(loaded?.guide.stepIds).toEqual(loaded?.steps.map((s) => s.id));
  });

  it('cannot overwrite a step the recipient already has', async () => {
    await createGuide('mine');
    const mine: Step = {
      id: 'step-1',
      guideId: 'mine',
      index: 0,
      description: 'My own step',
      action: 'click',
      url: 'https://mine.test',
      timestamp: 1,
    };
    await db.steps.add(mine);

    await importGuide(makeBundle());

    expect(await db.steps.get('step-1')).toEqual(mine);
    expect(await db.guides.count()).toBe(2);
    const imported = await getGuide((await db.guides.toArray()).find((g) => g.id !== 'mine')!.id);
    expect(imported?.steps.map((s) => s.id)).not.toContain('step-1');
  });

  it('importing the same file twice makes two independent guides', async () => {
    const first = await importGuide(makeBundle());
    const second = await importGuide(makeBundle());

    expect(first).not.toBe(second);
    const [a, b] = await Promise.all([getGuide(first), getGuide(second)]);
    expect(a!.steps[0]!.id).not.toBe(b!.steps[0]!.id);
    expect(await db.steps.count()).toBe(4);
  });

  it('points each step at its own newly minted screenshot', async () => {
    const guideId = await importGuide(makeBundle());
    const loaded = await getGuide(guideId);
    const [first, second] = loaded!.steps as Step[];
    const screenshot = loaded?.screenshots.get(first!.id);

    expect(screenshot?.id).toBe(first!.screenshotId);
    expect(screenshot?.id).not.toBe('ss-1');
    expect(screenshot?.stepId).toBe(first!.id);
    expect(second!.screenshotId).toBeUndefined();
  });

  it('clears aiPending so the editor does not wait on a job that will never run', async () => {
    const bundle = makeBundle();
    (bundle.manifest.steps[0] as Record<string, unknown>).aiPending = true;

    const loaded = await getGuide(await importGuide(bundle));
    expect(loaded?.steps.every((s) => !s.aiPending)).toBe(true);
  });

  it('resets ownership: the imported guide is new here, not starred or trashed', async () => {
    const loaded = await getGuide(await importGuide(makeBundle()));

    expect(loaded?.guide.starred).toBe(false);
    expect(loaded?.guide.deletedAt).toBeNull();
    expect(loaded?.guide.createdAt).toBeGreaterThan(1_600_000_000_000);
  });

  it('skips a screenshot whose image is missing from the archive', async () => {
    const bundle = makeBundle();
    bundle.images.clear();

    const loaded = await getGuide(await importGuide(bundle));
    expect(loaded?.screenshots.size).toBe(0);
    expect(loaded!.steps[0]!.screenshotId).toBeUndefined();
    expect(await db.screenshots.count()).toBe(0);
  });

  it('does not leave the zip entry path on the stored screenshot', async () => {
    const loaded = await getGuide(await importGuide(makeBundle()));
    const screenshot = loaded?.screenshots.get(loaded.steps[0]!.id) as unknown as Record<string, unknown>;
    expect(screenshot.file).toBeUndefined();
  });
});

describe('what an imported guide keeps for a replay', () => {
  const element = (tag: string, selector: string, inputType: string | null = null) => ({
    tag,
    cssSelector: selector,
    textContent: null,
    ariaLabel: null,
    placeholder: null,
    altText: null,
    name: null,
    role: tag,
    inputType,
    rect: { x: 0, y: 0, width: 120, height: 30 },
    devicePixelRatio: 1,
  });
  const password = {
    id: 'password',
    index: 0,
    description: 'Type your password',
    action: 'input',
    url: 'https://app.test/login',
    timestamp: 0,
  };
  const continueButton = {
    id: 'continue',
    index: 1,
    description: 'Click Continue',
    action: 'click',
    url: 'https://app.test/login/verify',
    timestamp: 1,
    elementMeta: element('button', '#continue'),
  };
  const reports = {
    id: 'reports',
    index: 2,
    description: 'Open reports',
    action: 'navigate',
    url: 'https://app.test/reports',
    timestamp: 2,
    elementMeta: element('a', '#reports'),
    skipRule: { mode: 'manual' as const },
  };
  const title = {
    id: 'title',
    index: 3,
    description: 'Quarterly',
    action: 'heading',
    url: '',
    timestamp: 3,
    blockType: 'heading' as const,
  };
  const caution = {
    id: 'caution',
    index: 4,
    description: 'Check the totals',
    action: 'callout',
    url: '',
    timestamp: 4,
    blockType: 'callout' as const,
    calloutVariant: 'warning' as const,
  };
  const email = {
    id: 'email',
    index: 5,
    description: 'Type "ada@example.com" in Email',
    action: 'input',
    url: 'https://app.test/reports',
    timestamp: 5,
    inputValue: 'ada@example.com',
    elementMeta: element('input', '#email', 'text'),
  };
  const enter = {
    id: 'enter',
    index: 6,
    description: 'Press Enter in Email',
    action: 'keydown:Enter',
    url: 'https://app.test/reports',
    timestamp: 6,
    elementMeta: element('input', '#email', 'text'),
  };
  const confirm = {
    id: 'confirm',
    index: 7,
    description: 'Click Confirm',
    action: 'click',
    url: 'https://app.test/export',
    timestamp: 7,
    elementMeta: element('button', '#confirm'),
    frame: { id: 7, url: 'https://embed.test/picker' },
  };
  const operations = () => [password, continueButton, reports, title, caution, email, enter, confirm];
  const nothingRemoved = { screenshots: false, inputValues: false, urls: 'full' as const };

  it('brings over every operation, in order, with what a replay needs', async () => {
    const loaded = await getGuide(await importGuide(makeBundle({ redacted: nothingRemoved, steps: operations() })));

    expect(loaded?.steps.map((step) => [step.action, step.description])).toEqual(
      operations().map((step) => [step.action, step.description]),
    );
    expect(loaded?.steps[1]?.elementMeta).toMatchObject({ tag: 'button', cssSelector: '#continue' });
    expect(loaded?.steps[2]).toMatchObject({ action: 'navigate', skipRule: { mode: 'manual' } });
    expect(loaded?.steps[3]).toMatchObject({ blockType: 'heading' });
    expect(loaded?.steps[4]).toMatchObject({ blockType: 'callout', calloutVariant: 'warning' });
    expect(loaded?.steps[5]).toMatchObject({ action: 'input', inputValue: 'ada@example.com' });
    expect(loaded?.steps[6]).toMatchObject({ action: 'keydown:Enter' });
    expect(loaded?.steps[7]).toMatchObject({ frame: { id: 7, url: 'https://embed.test/picker' } });
    expect(loaded?.steps.filter((step) => step.elementMeta).every(isReplayable)).toBe(true);
    expect(loaded?.steps.some((step) => step.inputRedacted)).toBe(false);
  });

  it('flags the typing steps whose text the sender left out, so a replay never clears the field', async () => {
    const { inputValue: _leftOut, ...withoutText } = email;
    const loaded = await getGuide(
      await importGuide(makeBundle({ steps: operations().map((step) => (step.id === email.id ? withoutText : step)) })),
    );

    expect(makeBundle().manifest.redacted.inputValues).toBe(true);
    for (const at of [0, 5]) {
      expect(loaded?.steps[at]).toMatchObject({ action: 'input', inputRedacted: true });
      expect(loaded?.steps[at]).not.toHaveProperty('inputValue');
    }
    expect(loaded?.steps[1]).not.toHaveProperty('inputRedacted');
  });

  it('trusts the text that is still in the file over what the file says was removed', async () => {
    const loaded = await getGuide(await importGuide(makeBundle({ steps: operations() })));

    expect(loaded?.steps[5]).toMatchObject({ action: 'input', inputValue: 'ada@example.com' });
    expect(loaded?.steps[5]).not.toHaveProperty('inputRedacted');
  });

  it('keeps a step flagged in the file even when the file says nothing was removed', async () => {
    const bundle = makeBundle({ redacted: nothingRemoved, steps: [{ ...password, inputRedacted: true }] });

    expect((await getGuide(await importGuide(bundle)))?.steps[0]).toMatchObject({ inputRedacted: true });
  });

  it('leaves a step that only cleared a field alone when nothing was removed', async () => {
    const cleared = { ...password, id: 'cleared', description: 'Clear Email' };

    const loaded = await getGuide(await importGuide(makeBundle({ redacted: nothingRemoved, steps: [cleared] })));

    expect(loaded?.steps[0]).toMatchObject({ action: 'input' });
    expect(loaded?.steps[0]).not.toHaveProperty('inputRedacted');
  });
});
