import { i18n } from '@mimik/core/env';
import type { GuideCaseMeta } from '@mimik/core/guides/types';
import { useEffect, useState } from 'react';
import { Input } from '../../components/ui/input';

interface CaseMetaFieldsProps {
  caseMeta?: GuideCaseMeta;
  readOnly: boolean;
  onSave: (caseMeta: GuideCaseMeta | undefined) => void;
}

const TEXTAREA_CLASS =
  'w-full min-w-0 resize-none rounded-md border border-input bg-field px-3 py-1.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring';

export function CaseMetaFields({ caseMeta, readOnly, onSave }: CaseMetaFieldsProps) {
  const [draft, setDraft] = useState<GuideCaseMeta>(caseMeta ?? {});

  useEffect(() => {
    setDraft(caseMeta ?? {});
  }, [caseMeta]);

  const commit = () => {
    const caseId = draft.caseId?.trim();
    const precondition = draft.precondition?.trim();
    const expected = draft.expected?.trim();
    const next: GuideCaseMeta = {};
    if (caseId) next.caseId = caseId;
    if (precondition) next.precondition = precondition;
    if (expected) next.expected = expected;
    const normalized = caseId || precondition || expected ? next : undefined;
    const current = caseMeta?.caseId || caseMeta?.precondition || caseMeta?.expected ? caseMeta : undefined;
    if (
      normalized?.caseId === current?.caseId &&
      normalized?.precondition === current?.precondition &&
      normalized?.expected === current?.expected
    ) {
      return;
    }
    onSave(normalized);
  };

  if (readOnly) {
    if (!caseMeta?.caseId && !caseMeta?.precondition && !caseMeta?.expected) return null;
    return (
      <div className="mb-4 rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {i18n.t('guide.caseMeta')}
        </p>
        <dl className="mt-2 grid gap-2 text-[13px]">
          {caseMeta.caseId && (
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted-foreground">{i18n.t('guide.caseId')}</dt>
              <dd className="break-words text-foreground">{caseMeta.caseId}</dd>
            </div>
          )}
          {caseMeta.precondition && (
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted-foreground">{i18n.t('guide.casePrecondition')}</dt>
              <dd className="whitespace-pre-wrap break-words text-foreground">{caseMeta.precondition}</dd>
            </div>
          )}
          {caseMeta.expected && (
            <div className="flex gap-2">
              <dt className="shrink-0 text-muted-foreground">{i18n.t('guide.caseExpected')}</dt>
              <dd className="whitespace-pre-wrap break-words text-foreground">{caseMeta.expected}</dd>
            </div>
          )}
        </dl>
      </div>
    );
  }

  return (
    <div className="mb-4 rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {i18n.t('guide.caseMeta')}
      </p>
      <div className="mt-2 grid gap-2">
        <label className="grid gap-1 text-[12px] text-muted-foreground">
          {i18n.t('guide.caseId')}
          <Input
            value={draft.caseId ?? ''}
            onChange={(e) => setDraft((prev) => ({ ...prev, caseId: e.target.value }))}
            onBlur={commit}
            className="h-8 text-[13px]"
          />
        </label>
        <label className="grid gap-1 text-[12px] text-muted-foreground">
          {i18n.t('guide.casePrecondition')}
          <textarea
            value={draft.precondition ?? ''}
            rows={2}
            onChange={(e) => setDraft((prev) => ({ ...prev, precondition: e.target.value }))}
            onBlur={commit}
            className={TEXTAREA_CLASS}
          />
        </label>
        <label className="grid gap-1 text-[12px] text-muted-foreground">
          {i18n.t('guide.caseExpected')}
          <textarea
            value={draft.expected ?? ''}
            rows={2}
            onChange={(e) => setDraft((prev) => ({ ...prev, expected: e.target.value }))}
            onBlur={commit}
            className={TEXTAREA_CLASS}
          />
        </label>
      </div>
    </div>
  );
}
