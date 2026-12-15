import type { LibraryCategory } from '../library/types';

export type Route =
  | { page: 'library'; category: LibraryCategory }
  | {
      page: 'guide';
      guideId: string;
      stepId?: string;
      tool?: 'annotate' | 'redact' | 'crop' | 'target';
      copied?: { stepIds: string[]; from: string };
    };
