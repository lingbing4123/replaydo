import { describe, expect, it } from 'vitest';
import { bundlesFrom } from '../bundles-from';

function files(...names: string[]): FileList {
  return names.map((name) => new File(['x'], name)) as unknown as FileList;
}

describe('bundlesFrom', () => {
  it('keeps replaydo, mimik and zip files', () => {
    const picked = bundlesFrom(files('a.replaydo', 'b.mimik', 'c.zip', 'd.REPLAYDO', 'notes.txt', 'image.png'));

    expect(picked.map((file) => file.name)).toEqual(['a.replaydo', 'b.mimik', 'c.zip', 'd.REPLAYDO']);
  });

  it('returns nothing for an empty picker', () => {
    expect(bundlesFrom(null)).toEqual([]);
  });
});
