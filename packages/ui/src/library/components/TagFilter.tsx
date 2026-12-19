import { i18n } from '@mimik/core/env';
import { getGuideTagOptions, onGuidesChanged } from '@mimik/core/guides/service';
import type { GuideTagPair } from '@mimik/core/guides/types';
import { Tag } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select';
import { useFullviewStore } from '../../stores/fullview';
import { useFullview } from '../../stores/use-fullview';

const ALL_TAGS = '__all__';
const TRIGGER_CLASS =
  'h-8 w-32 rounded-lg border-border bg-card text-[13px] text-foreground hover:bg-secondary hover:text-accent';

export function TagFilter() {
  const primaryFilter = useFullview((s) => s.primaryTagFilter);
  const secondaryFilter = useFullview((s) => s.secondaryTagFilter);
  const setPrimaryTagFilter = useFullview((s) => s.setPrimaryTagFilter);
  const setSecondaryTagFilter = useFullview((s) => s.setSecondaryTagFilter);
  const [pairs, setPairs] = useState<GuideTagPair[]>([]);

  const loadOptions = useCallback(async () => {
    const next = await getGuideTagOptions();
    setPairs(next);
    const state = useFullviewStore.getState();
    if (state.primaryTagFilter && !next.some((pair) => pair.primary === state.primaryTagFilter)) {
      state.setPrimaryTagFilter(null);
    }
    if (state.secondaryTagFilter && !next.some((pair) => pair.secondary === state.secondaryTagFilter)) {
      state.setSecondaryTagFilter(null);
    }
  }, []);

  useEffect(() => {
    void loadOptions();
    return onGuidesChanged(() => void loadOptions());
  }, [loadOptions]);

  const primaryOptions = useMemo(
    () => [...new Set(pairs.map((pair) => pair.primary))].sort((a, b) => a.localeCompare(b)),
    [pairs],
  );

  const secondaryOptions = useMemo(
    () =>
      [
        ...new Set(
          pairs
            .filter((pair) => !primaryFilter || pair.primary === primaryFilter)
            .map((pair) => pair.secondary)
            .filter((tag): tag is string => Boolean(tag)),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [pairs, primaryFilter],
  );

  const handlePrimaryChange = (value: string) => {
    const next = value === ALL_TAGS ? null : value;
    setPrimaryTagFilter(next);
    const current = useFullviewStore.getState().secondaryTagFilter;
    if (current && !pairs.some((pair) => (!next || pair.primary === next) && pair.secondary === current)) {
      setSecondaryTagFilter(null);
    }
  };

  return (
    <>
      <Select value={primaryFilter ?? ALL_TAGS} onValueChange={handlePrimaryChange}>
        <SelectTrigger aria-label={i18n.t('library.primaryTag')} className={TRIGGER_CLASS}>
          <Tag size={13} className="shrink-0 text-muted-foreground" />
          <SelectValue placeholder={i18n.t('library.allPrimaryTags')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_TAGS}>{i18n.t('library.allPrimaryTags')}</SelectItem>
          {primaryOptions.map((tag) => (
            <SelectItem key={tag} value={tag}>
              {tag}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={secondaryFilter ?? ALL_TAGS}
        onValueChange={(value) => setSecondaryTagFilter(value === ALL_TAGS ? null : value)}
      >
        <SelectTrigger aria-label={i18n.t('library.secondaryTag')} className={TRIGGER_CLASS}>
          <SelectValue placeholder={i18n.t('library.allSecondaryTags')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_TAGS}>{i18n.t('library.allSecondaryTags')}</SelectItem>
          {secondaryOptions.map((tag) => (
            <SelectItem key={tag} value={tag}>
              {tag}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
