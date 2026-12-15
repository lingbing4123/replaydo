import { describe, expect, it } from 'vitest';
import { stepFrame } from '../step-frame';

describe('stepFrame', () => {
  it('records the address of the frame a step happened in, without its query', () => {
    expect(
      stepFrame({
        frameId: 4,
        url: 'https://embed.test/picker?token=secret#top',
        documentUrl: 'https://embed.test/picker',
      }),
    ).toEqual({ id: 4, url: 'https://embed.test/picker' });
    expect(stepFrame({ frameId: 4, url: 'https://embed.test/picker?token=secret' })).toEqual({
      id: 4,
      url: 'https://embed.test/picker',
    });
  });

  it('marks nothing for the top frame of a tab', () => {
    expect(stepFrame({ frameId: 0, url: 'https://app.test/reports' })).toBeUndefined();
    expect(stepFrame({ url: 'https://app.test/reports' })).toBeUndefined();
  });

  it('gives up on a frame that has no web address to match later', () => {
    expect(stepFrame({ frameId: 2, url: 'about:srcdoc' })).toBeUndefined();
    expect(stepFrame({ frameId: 2 })).toBeUndefined();
  });
});
