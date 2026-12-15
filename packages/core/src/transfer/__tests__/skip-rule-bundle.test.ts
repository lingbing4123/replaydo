import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import type { Guide, Screenshot, Step } from '@/core/guides/types';

vi.mock('@/core/screenshot/render', () => ({
  renderScreenshot: async () => new Blob(['pixels'], { type: 'image/webp' }),
}));
vi.mock('@/core/export/markdown-export', () => ({
  exportGuideAsMarkdown: async () => '# guide',
}));

import { exportGuideAsBundle } from '../bundle';
import { MANIFEST_PATH, parseManifest } from '../schema';

const guide: Guide = {
  id: 'guide-1',
  title: 'Weekly report',
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  stepIds: ['step-1', 'step-2'],
  starred: false,
  deletedAt: null,
};

const meta: NonNullable<Step['elementMeta']> = {
  tag: 'input',
  cssSelector: '#email',
  textContent: null,
  ariaLabel: 'Email',
  placeholder: null,
  altText: null,
  name: 'email',
  role: 'input',
  inputType: 'text',
  rect: { x: 0, y: 0, width: 100, height: 20 },
  devicePixelRatio: 1,
  id: 'email',
  autocomplete: 'username',
  formAction: 'https://app.example.com/session?from=nav',
  nthChild: 'body > form:nth-child(1) > input:nth-child(1)',
};

const steps: Step[] = [
  {
    id: 'step-1',
    guideId: 'guide-1',
    index: 0,
    description: 'Type your email',
    action: 'input',
    url: 'https://app.example.com/login?next=/app',
    timestamp: 1,
    skipRule: { mode: 'manual' },
    elementMeta: meta,
  },
  {
    id: 'step-2',
    guideId: 'guide-1',
    index: 1,
    description: 'Pick a colour',
    action: 'click',
    url: 'https://app.example.com/app',
    timestamp: 2,
    skipRule: { mode: 'manual', skip: false },
    frame: { id: 4, url: 'https://embed.example.com/picker?token=secret' },
  },
];

const screenshots = new Map<string, Screenshot>();

async function roundTrip() {
  const blob = await exportGuideAsBundle(guide, steps, screenshots);
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return parseManifest(JSON.parse(strFromU8(entries[MANIFEST_PATH]!)));
}

describe('a skip rule in a bundle', () => {
  it('travels with its step, in both directions', async () => {
    const manifest = await roundTrip();

    expect(manifest.steps.map((step) => step.skipRule)).toEqual([{ mode: 'manual' }, { mode: 'manual', skip: false }]);
  });

  it('carries the replay hints of an element, with its addresses trimmed like every other url', async () => {
    const manifest = await roundTrip();
    const element = manifest.steps[0]?.elementMeta;

    expect(element).toMatchObject({
      id: 'email',
      autocomplete: 'username',
      formAction: 'https://app.example.com/session',
      nthChild: 'body > form:nth-child(1) > input:nth-child(1)',
    });
    expect(manifest.steps[1]?.frame).toEqual({ id: 4, url: 'https://embed.example.com/picker' });
  });

  it('drops a rule a hand-written manifest got wrong', () => {
    const manifest = parseManifest({
      version: 1,
      guide: { title: 'x' },
      steps: [
        { id: 'a', action: 'click', skipRule: { mode: 'sometimes' } },
        { id: 'b', action: 'click', skipRule: { mode: 'manual', reason: 'y'.repeat(200) } },
        { id: 'c', action: 'click', skipRule: 'manual' },
        { id: 'd', action: 'click', frame: { id: 0, url: 'https://app.example.com/' } },
        { id: 'e', action: 'click', frame: { id: -3, url: 'https://app.example.com/' } },
      ],
    });

    expect(manifest.steps.map((step) => [step.skipRule, step.frame])).toEqual([
      [undefined, undefined],
      [{ mode: 'manual' }, undefined],
      [undefined, undefined],
      [undefined, undefined],
      [undefined, undefined],
    ]);
  });

  it('leaves a bundle written before these fields existed untouched', () => {
    const manifest = parseManifest({
      version: 1,
      guide: { title: 'x' },
      steps: [
        { id: 'a', action: 'click', url: 'https://app.example.com/', elementMeta: { tag: 'b', cssSelector: 'b' } },
      ],
    });

    expect(manifest.steps[0]?.elementMeta).not.toHaveProperty('autocomplete');
    expect(manifest.steps[0]?.elementMeta).not.toHaveProperty('formAction');
    expect(manifest.steps[0]?.elementMeta).not.toHaveProperty('nthChild');
    expect(manifest.steps[0]).not.toHaveProperty('skipRule');
  });
});
