import type { Guide, Screenshot } from '@mimik/core/guides/types';
import type { StateCreator } from 'zustand';
import { PAGE_SIZES } from '../pages';
import type { GuidePlace, LibraryDisplay, PageSize, SortKey } from '../types';

const DISPLAY_KEY = 'mimik-display';
const SORT_KEY = 'mimik-library-sort';
const PAGE_SIZE_KEY = 'mimik-page-size';
const DEFAULT_PAGE_SIZE: PageSize = 20;
const SORTS: SortKey[] = ['recent', 'oldest', 'alpha', 'steps'];

function storedPageSize(): PageSize {
  const stored = Number(localStorage.getItem(PAGE_SIZE_KEY));
  return PAGE_SIZES.includes(stored as PageSize) ? (stored as PageSize) : DEFAULT_PAGE_SIZE;
}

export interface LibrarySlice {
  guides: Guide[];
  setGuides: (guides: Guide[]) => void;
  updateGuide: (id: string, patch: Partial<Guide>) => void;
  thumbnails: Map<string, Screenshot>;
  setThumbnails: (thumbnails: Map<string, Screenshot>) => void;
  places: Map<string, GuidePlace>;
  setPlaces: (places: Map<string, GuidePlace>) => void;
  sort: SortKey;
  setSort: (sort: SortKey) => void;
  display: LibraryDisplay;
  setDisplay: (display: LibraryDisplay) => void;
  total: number | null;
  setTotal: (total: number) => void;
  page: number;
  pageKey: string;
  setPage: (page: number, pageKey: string) => void;
  pageSize: PageSize;
  setPageSize: (pageSize: PageSize) => void;
  query: string;
  setQuery: (query: string) => void;
  primaryTagFilter: string | null;
  setPrimaryTagFilter: (tag: string | null) => void;
  secondaryTagFilter: string | null;
  setSecondaryTagFilter: (tag: string | null) => void;
  importFiles: File[];
  setImportFiles: (files: File[]) => void;
  selecting: boolean;
  setSelecting: (selecting: boolean) => void;
  selectedIds: Set<string>;
  setSelectedIds: (ids: Set<string>) => void;
  toggleSelected: (id: string) => void;
  clearSelected: () => void;
  counts: { all: number; starred: number; trash: number };
  setCounts: (counts: { all: number; starred: number; trash: number }) => void;
}

export const createLibrarySlice: StateCreator<LibrarySlice, [], [], LibrarySlice> = (set) => ({
  guides: [],
  setGuides: (guides) => set({ guides }),
  updateGuide: (id, patch) => set((s) => ({ guides: s.guides.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
  thumbnails: new Map(),
  setThumbnails: (thumbnails) => set({ thumbnails }),
  places: new Map(),
  setPlaces: (places) => set({ places }),
  sort: SORTS.includes(localStorage.getItem(SORT_KEY) as SortKey)
    ? (localStorage.getItem(SORT_KEY) as SortKey)
    : 'recent',
  setSort: (sort) => {
    localStorage.setItem(SORT_KEY, sort);
    set({ sort });
  },
  display: localStorage.getItem(DISPLAY_KEY) === 'list' ? 'list' : 'grid',
  setDisplay: (display) => {
    localStorage.setItem(DISPLAY_KEY, display);
    set({ display });
  },
  total: null,
  setTotal: (total) => set({ total }),
  page: 0,
  pageKey: '',
  setPage: (page, pageKey) => set({ page, pageKey }),
  pageSize: storedPageSize(),
  setPageSize: (pageSize) => {
    localStorage.setItem(PAGE_SIZE_KEY, String(pageSize));
    set({ pageSize });
  },
  query: '',
  setQuery: (query) => set({ query }),
  primaryTagFilter: null,
  setPrimaryTagFilter: (primaryTagFilter) => set({ primaryTagFilter }),
  secondaryTagFilter: null,
  setSecondaryTagFilter: (secondaryTagFilter) => set({ secondaryTagFilter }),
  importFiles: [],
  setImportFiles: (importFiles) => set({ importFiles }),
  selecting: false,
  setSelecting: (selecting) => set({ selecting, selectedIds: new Set() }),
  selectedIds: new Set(),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  toggleSelected: (id) =>
    set((s) => {
      const next = new Set(s.selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedIds: next };
    }),
  clearSelected: () => set({ selectedIds: new Set() }),
  counts: { all: 0, starred: 0, trash: 0 },
  setCounts: (counts) => set({ counts }),
});
