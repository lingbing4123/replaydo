import type { PAGE_SIZES } from './pages';

export type PageSize = (typeof PAGE_SIZES)[number];

export type SortKey = 'recent' | 'oldest' | 'alpha' | 'steps';

export type LibraryCategory = 'all' | 'recent' | 'starred' | 'trash';

export type LibraryDisplay = 'list' | 'grid';

export interface GuidePlace {
  kind: 'site' | 'app';
  name: string;
  id?: string;
}
