import { i18n } from '@mimik/core/env';
import {
  duplicateGuide,
  emptyTrash,
  type GuideChangeEvent,
  getGuides,
  getStarredGuides,
  getTrashedGuides,
  onGuidesChanged,
  permanentlyDeleteGuide,
  restoreGuide,
  softDeleteGuide,
  toggleStar,
} from '@mimik/core/guides/service';
import { deriveGuideTags } from '@mimik/core/guides/tag';
import type { Guide } from '@mimik/core/guides/types';
import { logger } from '@mimik/core/logger';
import { ChevronLeft, ChevronRight, Download, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../common/components/ConfirmDialog';
import { navigate } from '../../navigation/lib/navigate';
import { useFullview } from '../../stores/use-fullview';
import { usePageFit } from '../hooks/use-page-fit';
import { bundlesFrom } from '../lib/bundles-from';
import { exportSelectedGuides } from '../lib/export-selected-guides';
import { loadCardData } from '../lib/load-card-data';
import { sortGuides } from '../lib/sort-guides';
import type { LibraryCategory } from '../types';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { EmptyMascot } from './EmptyMascot';
import { GuideGridView } from './GuideGridView';
import { GuideListView } from './GuideListView';
import { ImportGuideModal } from './ImportGuideModal';

interface LibraryContentProps {
  category: LibraryCategory;
}

const RECENT_LIMIT = 20;

const emptyConfig: Record<LibraryCategory, { titleKey: string; subKey: string }> = {
  all: { titleKey: 'library.noGuidesTitle', subKey: 'library.noGuidesSub' },
  recent: { titleKey: 'library.noGuidesTitle', subKey: 'library.noGuidesSub' },
  starred: { titleKey: 'library.noStarredTitle', subKey: 'library.noStarredSub' },
  trash: { titleKey: 'library.trashEmptyTitle', subKey: 'library.trashEmptySub' },
};

export function LibraryContent({ category }: LibraryContentProps) {
  const {
    setGuides,
    updateGuide,
    setThumbnails,
    setPlaces,
    sort,
    display,
    total,
    setTotal,
    page,
    pageKey,
    setPage,
    pageSize,
    query,
    primaryTagFilter,
    secondaryTagFilter,
    importFiles,
    setImportFiles,
    setCounts,
    selecting,
    setSelecting,
    selectedIds,
    setSelectedIds,
  } = useFullview((s) => ({
    setGuides: s.setGuides,
    updateGuide: s.updateGuide,
    setThumbnails: s.setThumbnails,
    setPlaces: s.setPlaces,
    sort: s.sort,
    display: s.display,
    total: s.total,
    setTotal: s.setTotal,
    page: s.page,
    pageKey: s.pageKey,
    setPage: s.setPage,
    pageSize: s.pageSize,
    query: s.query,
    primaryTagFilter: s.primaryTagFilter,
    secondaryTagFilter: s.secondaryTagFilter,
    importFiles: s.importFiles,
    setImportFiles: s.setImportFiles,
    setCounts: s.setCounts,
    selecting: s.selecting,
    setSelecting: s.setSelecting,
    selectedIds: s.selectedIds,
    setSelectedIds: s.setSelectedIds,
  }));

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [duplicateFailed, setDuplicateFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const dragDepth = useRef(0);

  const allGuidesRef = useRef<Guide[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const { columns, thumbHeight } = usePageFit(rootRef, display);
  const key = `${category}:${sort}:${query.trim().toLowerCase()}:${primaryTagFilter ?? ''}:${secondaryTagFilter ?? ''}`;
  const shownRef = useRef({ page, pageKey });
  shownRef.current = { page, pageKey };

  const refreshCounts = useCallback(async () => {
    const [all, starred, trashed] = await Promise.all([getGuides(), getStarredGuides(), getTrashedGuides()]);
    setCounts({ all: all.length, starred: starred.length, trash: trashed.length });
  }, [setCounts]);

  const loadGuides = useCallback(async () => {
    const [all, starred, trashed] = await Promise.all([getGuides(), getStarredGuides(), getTrashedGuides()]);
    setCounts({ all: all.length, starred: starred.length, trash: trashed.length });

    const source = category === 'starred' ? starred : category === 'trash' ? trashed : all;
    const needle = query.trim().toLowerCase();
    const searched = needle ? source.filter((guide) => guide.title.toLowerCase().includes(needle)) : source;
    const matched = searched.filter((guide) => {
      if (!primaryTagFilter && !secondaryTagFilter) return true;
      const tags = guide.tags ?? deriveGuideTags(guide.title);
      if (primaryTagFilter && tags[0] !== primaryTagFilter) return false;
      if (secondaryTagFilter && tags[1] !== secondaryTagFilter) return false;
      return true;
    });
    const current = category === 'recent' ? matched.slice(0, RECENT_LIMIT) : matched;
    allGuidesRef.current = current;
    setTotal(current.length);

    const lastPage = Math.max(0, Math.ceil(current.length / pageSize) - 1);
    const shown = shownRef.current.pageKey === key ? Math.min(shownRef.current.page, lastPage) : 0;
    const paged = sortGuides(current, sort).slice(shown * pageSize, (shown + 1) * pageSize);
    setGuides(paged);
    setPage(shown, key);

    const cards = await loadCardData(paged);
    setThumbnails(cards.thumbnails);
    setPlaces(cards.places);
  }, [
    category,
    sort,
    key,
    pageSize,
    query,
    primaryTagFilter,
    secondaryTagFilter,
    setTotal,
    setPage,
    setCounts,
    setGuides,
    setThumbnails,
    setPlaces,
  ]);

  useEffect(() => {
    loadGuides();
  }, [loadGuides]);

  useEffect(
    () =>
      onGuidesChanged((event: GuideChangeEvent) => {
        if (event.type === 'starred') {
          updateGuide(event.id, { starred: event.starred });
          refreshCounts();
        } else {
          loadGuides();
        }
      }),
    [refreshCounts, loadGuides, updateGuide],
  );

  const totalPages = Math.ceil((total ?? 0) / pageSize);

  const applyPage = useCallback(
    async (newPage: number) => {
      const sorted = sortGuides(allGuidesRef.current, sort);
      const start = newPage * pageSize;
      const paged = sorted.slice(start, start + pageSize);
      setGuides(paged);
      setPage(newPage, key);

      const cards = await loadCardData(paged);
      setThumbnails(cards.thumbnails);
      setPlaces(cards.places);
    },
    [sort, key, pageSize, setPage, setGuides, setThumbnails, setPlaces],
  );

  const handleStar = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const guide = allGuidesRef.current.find((g) => g.id === id);
    if (guide) updateGuide(id, { starred: !guide.starred });
    await toggleStar(id);
    await refreshCounts();
  };
  const handleTrash = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await softDeleteGuide(id);
    await loadGuides();
  };
  const handleDuplicate = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDuplicateFailed(false);
    try {
      if (!(await duplicateGuide(id))) throw new Error('guide not found');
    } catch (err) {
      logger.error(' Duplicate guide failed', err);
      setDuplicateFailed(true);
      return;
    }
    await loadGuides();
    await refreshCounts();
  };
  const handleRestore = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await restoreGuide(id);
    await loadGuides();
  };
  const handlePermanentDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteTarget(id);
  };
  const confirmPermanentDelete = async () => {
    if (!deleteTarget) return;
    setDeleteTarget(null);
    await permanentlyDeleteGuide(deleteTarget);
    await loadGuides();
  };
  const confirmEmptyTrash = async () => {
    setConfirmEmpty(false);
    await emptyTrash();
    await loadGuides();
    await refreshCounts();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    dragDepth.current += 1;
    setDragging(true);
  };
  const handleDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const files = bundlesFrom(e.dataTransfer.files);
    if (files.length > 0) setImportFiles(files);
  };

  useEffect(() => {
    void category;
    setSelecting(false);
  }, [category, setSelecting]);

  const allSelected =
    allGuidesRef.current.length > 0 && allGuidesRef.current.every((guide) => selectedIds.has(guide.id));

  const toggleAll = () => {
    const ids = allGuidesRef.current.map((g) => g.id);
    setSelectedIds(allSelected ? new Set() : new Set(ids));
  };

  const exportSelection = async () => {
    setExportFailed(false);
    setExporting(true);
    try {
      await exportSelectedGuides([...selectedIds]);
    } catch (err) {
      logger.error(' Exporting the selected guides failed', err);
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  };

  const showPagination = total !== null && total > pageSize;

  return (
    <div
      ref={rootRef}
      className={`relative flex-1 flex flex-col ${display === 'list' ? 'w-full max-w-6xl mx-auto' : ''}`}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={handleDrop}
    >
      {dragging && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl border-2 border-dashed border-accent bg-secondary/90 pointer-events-none">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-accent">
            <Upload size={16} />
            {i18n.t('import.dropHere')}
          </div>
        </div>
      )}
      {duplicateFailed && (
        <p role="alert" className="text-xs mb-3 text-center text-destructive">
          {i18n.t('library.duplicateFailed')}
        </p>
      )}
      {selecting && total !== null && total > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
          <span className="text-[12px] font-semibold text-foreground">
            {i18n.t('editor.selectedCount', [String(selectedIds.size)])}
          </span>
          <button
            type="button"
            onClick={toggleAll}
            className="text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            {allSelected ? i18n.t('editor.deselect') : i18n.t('library.selectAll')}
          </button>
          <div className="ml-auto flex items-center gap-2">
            {exportFailed && <span className="text-[11.5px] text-destructive">{i18n.t('library.exportFailed')}</span>}
            <button
              type="button"
              disabled={selectedIds.size === 0 || exporting}
              onClick={() => void exportSelection()}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:border-violet hover:text-purple disabled:opacity-40 disabled:pointer-events-none"
            >
              {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              {i18n.t('library.exportSelected')}
            </button>
            <button
              type="button"
              onClick={() => setSelecting(false)}
              className="flex items-center justify-center w-7 h-7 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              aria-label={i18n.t('common.cancel')}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
      {category === 'trash' && total !== null && total > 0 && (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={() => setConfirmEmpty(true)}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
          >
            <Trash2 size={13} />
            {i18n.t('library.emptyTrash')}
          </button>
        </div>
      )}
      {total === null ? (
        <p className="text-sm py-12 text-center text-purple">{i18n.t('common.loading')}</p>
      ) : total === 0 && (query.trim() || primaryTagFilter || secondaryTagFilter) ? (
        <div className="py-12 text-center">
          <p className="text-sm text-purple">{i18n.t('library.noMatchingGuides')}</p>
        </div>
      ) : total === 0 ? (
        <div className="text-center py-20 flex flex-col items-center">
          <EmptyMascot category={category} />
          <p className="text-lg font-medium text-foreground mt-4">{i18n.t(emptyConfig[category].titleKey as any)}</p>
          <p className="text-sm text-muted-foreground mt-1">{i18n.t(emptyConfig[category].subKey as any)}</p>
        </div>
      ) : display === 'list' ? (
        <GuideListView
          category={category}
          onStar={handleStar}
          onTrash={handleTrash}
          onRestore={handleRestore}
          onPermanentDelete={handlePermanentDelete}
          onDuplicate={handleDuplicate}
        />
      ) : (
        <GuideGridView
          columns={columns}
          thumbHeight={thumbHeight}
          category={category}
          onStar={handleStar}
          onTrash={handleTrash}
          onRestore={handleRestore}
          onPermanentDelete={handlePermanentDelete}
          onDuplicate={handleDuplicate}
        />
      )}

      {showPagination && (
        <div className="sticky bottom-0 mt-auto flex items-center justify-center gap-3 pt-6 pb-2 bg-background">
          <button
            onClick={() => applyPage(page - 1)}
            disabled={page === 0}
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-card text-muted-foreground hover:border-violet hover:text-purple transition-colors disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-xs font-medium text-muted-foreground">
            {i18n.t('guide.pageOf', [String(page + 1), String(totalPages)])}
          </span>
          <button
            onClick={() => applyPage(page + 1)}
            disabled={page >= totalPages - 1}
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-card text-muted-foreground hover:border-violet hover:text-purple transition-colors disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
      <ConfirmDeleteModal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmPermanentDelete}
      />
      <ConfirmDialog
        open={confirmEmpty}
        heading={i18n.t('library.emptyTrashHeading')}
        description={i18n.t('library.emptyTrashMessage', [String(total ?? 0)])}
        confirmLabel={i18n.t('library.emptyTrash')}
        destructive
        onConfirm={() => void confirmEmptyTrash()}
        onCancel={() => setConfirmEmpty(false)}
      />
      <ImportGuideModal
        files={importFiles}
        onClose={() => setImportFiles([])}
        onImported={(guideIds) => {
          setImportFiles([]);
          const [first] = guideIds;
          if (first) navigate({ page: 'guide', guideId: first });
        }}
      />
    </div>
  );
}
