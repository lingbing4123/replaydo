import { i18n } from '@mimik/core/env';
import { BUNDLE_EXTENSIONS } from '@mimik/core/transfer/schema';
import { ArrowDownWideNarrow, ChevronDown, LayoutGrid, LayoutList, ListChecks, Rows3, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../components/ui/tooltip';
import { useFullview } from '../../stores/use-fullview';
import { bundlesFrom } from '../lib/bundles-from';
import { PAGE_SIZES } from '../pages';
import type { PageSize, SortKey } from '../types';

const sortLabelKeys: Record<SortKey, string> = {
  recent: 'sort.recentFirst',
  oldest: 'sort.oldestFirst',
  alpha: 'sort.alphaAZ',
  steps: 'sort.mostSteps',
};

export function LibraryTools() {
  const { sort, setSort, display, setDisplay, setImportFiles, selecting, setSelecting, pageSize, setPageSize } =
    useFullview((s) => ({
      sort: s.sort,
      setSort: s.setSort,
      display: s.display,
      setDisplay: s.setDisplay,
      setImportFiles: s.setImportFiles,
      selecting: s.selecting,
      setSelecting: s.setSelecting,
      pageSize: s.pageSize,
      setPageSize: s.setPageSize,
    }));
  const [sortOpen, setSortOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
      if (sizeRef.current && !sizeRef.current.contains(e.target as Node)) setSizeOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="flex items-center gap-2">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept={[...BUNDLE_EXTENSIONS.map((ext) => `.${ext}`), '.zip'].join(',')}
        className="hidden"
        onChange={(e) => {
          setImportFiles(bundlesFrom(e.target.files));
          e.target.value = '';
        }}
      />
      <button
        onClick={() => fileRef.current?.click()}
        className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground px-3 h-8 rounded-lg border border-border bg-card hover:border-violet hover:text-purple transition-colors"
      >
        <Upload size={13} />
        {i18n.t('import.button')}
      </button>
      <button
        onClick={() => setSelecting(!selecting)}
        className={`flex items-center gap-1.5 text-[13px] font-medium px-3 h-8 rounded-lg border transition-colors ${
          selecting
            ? 'border-accent bg-secondary text-foreground'
            : 'border-border bg-card text-muted-foreground hover:border-violet hover:text-purple'
        }`}
      >
        <ListChecks size={13} />
        {i18n.t('library.select')}
      </button>
      <div ref={sizeRef} className="relative">
        <button
          onClick={() => setSizeOpen(!sizeOpen)}
          className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground px-3 h-8 rounded-lg border border-border bg-card hover:border-violet hover:text-purple transition-colors"
        >
          <Rows3 size={13} />
          {i18n.t('library.perPage', [String(pageSize)])}
          <ChevronDown size={10} className="ml-0.5" />
        </button>
        {sizeOpen && (
          <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-lg shadow-lg py-1 z-10 min-w-[120px]">
            {PAGE_SIZES.map((size) => (
              <button
                key={size}
                onClick={() => {
                  setPageSize(size as PageSize);
                  setSizeOpen(false);
                }}
                className={`w-full text-left text-[13px] font-medium px-3 py-2 transition-colors ${
                  pageSize === size
                    ? 'text-foreground bg-secondary'
                    : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={sortRef} className="relative">
        <button
          onClick={() => setSortOpen(!sortOpen)}
          className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground px-3 h-8 rounded-lg border border-border bg-card hover:border-violet hover:text-purple transition-colors"
        >
          <ArrowDownWideNarrow size={13} />
          {i18n.t(sortLabelKeys[sort] as any)}
          <ChevronDown size={10} className="ml-0.5" />
        </button>
        {sortOpen && (
          <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-lg shadow-lg py-1 z-10 min-w-[140px]">
            {(Object.keys(sortLabelKeys) as SortKey[]).map((key) => (
              <button
                key={key}
                onClick={() => {
                  setSort(key);
                  setSortOpen(false);
                }}
                className={`w-full text-left text-[13px] font-medium px-3 py-2 transition-colors ${
                  sort === key
                    ? 'text-foreground bg-secondary'
                    : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'
                }`}
              >
                {i18n.t(sortLabelKeys[key] as any)}
              </button>
            ))}
          </div>
        )}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => setDisplay(display === 'list' ? 'grid' : 'list')}
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-card text-muted-foreground hover:border-violet hover:text-purple transition-colors"
          >
            {display === 'list' ? <LayoutGrid size={15} /> : <LayoutList size={15} />}
          </button>
        </TooltipTrigger>
        <TooltipContent align="end">
          {display === 'list' ? i18n.t('sort.gridView') : i18n.t('sort.listView')}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
