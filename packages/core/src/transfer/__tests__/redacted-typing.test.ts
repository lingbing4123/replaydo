import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import type { Guide, Screenshot, Step } from '@/core/guides/types';

vi.mock('@/core/screenshot/render', () => ({
  renderScreenshot: async () => new Blob(['pixels'], { type: 'image/webp' }),
}));
vi.mock('@/core/export/markdown-export', () => ({
  exportGuideAsMarkdown: async () => '# guide',
}));

import { type BundleOptions, exportGuideAsBundle } from '../bundle';
import { summarizeBundleReplay } from '../bundle-replay-summary';
import { inputWasRedacted } from '../redacted-input';
import { type BundleManifest, MANIFEST_PATH, parseManifest } from '../schema';

const element = (tag: string, selector: string) => ({
  tag,
  cssSelector: selector,
  textContent: null,
  ariaLabel: null,
  placeholder: null,
  altText: null,
  name: null,
  role: tag,
  inputType: tag === 'input' ? 'text' : null,
  rect: { x: 0, y: 0, width: 120, height: 30 },
  devicePixelRatio: 1,
});

const base = { guideId: 'guide-1', url: 'https://app.test/account', timestamp: 0 };

const typed: Step = {
  ...base,
  id: 'typed',
  index: 0,
  description: 'Type "hunter2" in Notes',
  action: 'input',
  inputValue: 'hunter2',
  elementMeta: element('input', '#notes'),
};
const cleared: Step = {
  ...base,
  id: 'cleared',
  index: 1,
  description: 'Clear Email',
  action: 'input',
  elementMeta: element('input', '#email'),
};
const saved: Step = {
  ...base,
  id: 'saved',
  index: 2,
  description: 'Click Save',
  action: 'click',
  elementMeta: element('button', '#save'),
};
const elsewhere: Step = { ...base, id: 'elsewhere', index: 3, description: 'Open the menu', action: 'click' };
const heading: Step = {
  ...base,
  id: 'heading',
  index: 4,
  description: 'Account',
  action: 'heading',
  blockType: 'heading',
};

const guide: Guide = {
  id: 'guide-1',
  title: 'Clean up an account',
  createdAt: 1,
  updatedAt: 1,
  stepIds: ['typed', 'cleared', 'saved', 'elsewhere', 'heading'],
  starred: false,
  deletedAt: null,
};

async function manifestOf(steps: Step[], options: BundleOptions): Promise<BundleManifest> {
  const blob = await exportGuideAsBundle(guide, steps, new Map<string, Screenshot>(), options);
  const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return parseManifest(JSON.parse(strFromU8(entries[MANIFEST_PATH]!)));
}

describe('typed text in a shared guide', () => {
  it('marks the typing steps whose text the export removes', async () => {
    const manifest = await manifestOf([typed, cleared, saved], { stripInputValues: true, urls: 'full' });
    const [first, second, third] = manifest.steps;

    expect(first).toMatchObject({ action: 'input', inputRedacted: true });
    expect(first).not.toHaveProperty('inputValue');
    expect(second).toMatchObject({ action: 'input' });
    expect(second).not.toHaveProperty('inputValue');
    expect(second).not.toHaveProperty('inputRedacted');
    expect(third).not.toHaveProperty('inputRedacted');
  });

  it('keeps the text and adds no marker when the author shares it', async () => {
    const manifest = await manifestOf([typed, cleared], { stripInputValues: false, urls: 'full' });

    expect(manifest.steps[0]).toMatchObject({ action: 'input', inputValue: 'hunter2' });
    expect(manifest.steps[0]).not.toHaveProperty('inputRedacted');
    expect(manifest.steps[1]).not.toHaveProperty('inputValue');
  });

  it('reads the marker back out of the file', async () => {
    const manifest = await manifestOf([typed, saved], { stripInputValues: true, urls: 'full' });
    const [first, second] = manifest.steps;

    expect(inputWasRedacted(first!, manifest.redacted.inputValues)).toBe(true);
    expect(inputWasRedacted(second!, manifest.redacted.inputValues)).toBe(false);
  });

  it('treats every typing step without text as typed by hand in files written before the marker', () => {
    const old = { action: 'input', index: 0, description: 'Type "…" in Notes', url: '', timestamp: 0 };

    expect(inputWasRedacted(old, true)).toBe(true);
    expect(inputWasRedacted(old, false)).toBe(false);
  });

  it('never forgets that a step came without its text, even when it is shared again with typed text kept', async () => {
    const imported: Step = { ...typed, inputRedacted: true, inputValue: undefined, description: 'Type "…" in Notes' };
    const manifest = await manifestOf([imported], { stripInputValues: false, urls: 'full' });

    expect(manifest.steps[0]).toMatchObject({ inputRedacted: true });
    expect(manifest.steps[0]).not.toHaveProperty('inputValue');
  });

  it('ignores a marker on a step that does carry its text', () => {
    const odd = { action: 'input', inputValue: 'kept', inputRedacted: true };

    expect(inputWasRedacted(odd, true)).toBe(false);
  });
});

describe('summarizeBundleReplay', () => {
  const steps = [typed, cleared, saved, elsewhere, heading];

  it('counts the operations, leaves headings and callouts out, and says what can be replayed', async () => {
    const manifest = await manifestOf(steps, { stripInputValues: false, urls: 'full' });

    expect(summarizeBundleReplay(manifest)).toEqual({ steps: 4, replayable: 3, typingByHand: 0 });
  });

  it('counts the typing steps Auto Replay has to leave to the user', async () => {
    const manifest = await manifestOf(steps, { stripInputValues: true, urls: 'full' });

    expect(summarizeBundleReplay(manifest)).toEqual({ steps: 4, replayable: 3, typingByHand: 2 });
  });
});
