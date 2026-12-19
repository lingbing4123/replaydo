import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Input } from '@mimik/ui';
import { RotateCcw, Save, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { i18n } from '#imports';
import type { ReplayPreset } from '@/core/guideme/replay-preset';
import { getGuide } from '@/core/guides/service';
import { type ReplayInputRow, replayInputRows } from './lib/replay-input-rows';
import { replayOverrides } from './lib/replay-overrides';
import { replayPresetValues } from './lib/replay-preset-values';
import { loadReplayPresets } from './lib/replay-presets';
import { type ReplayRowState, replayRowState } from './lib/replay-row-state';
import { saveReplayPresets } from './lib/save-replay-presets';

interface ReplayParametersDialogProps {
  guideId: string;
  onCancel: () => void;
  onStart: (overrides: Record<string, string> | undefined) => void;
}

const MARKER: Record<ReplayRowState, { key: string; className: string }> = {
  unchanged: { key: 'replay.paramsUnchanged', className: 'text-muted-foreground bg-secondary' },
  changed: { key: 'replay.paramsChanged', className: 'text-accent bg-secondary' },
  missing: { key: 'replay.paramsMissing', className: 'text-destructive bg-secondary' },
};

export function ReplayParametersDialog({ guideId, onCancel, onStart }: ReplayParametersDialogProps) {
  const [rows, setRows] = useState<ReplayInputRow[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [presets, setPresets] = useState<ReplayPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void getGuide(guideId).then((data) => {
      const next = data ? replayInputRows(data.steps) : [];
      setRows(next);
      setValues(Object.fromEntries(next.map((row) => [row.step.id, row.recorded ?? ''])));
      if (next.length === 0) onStart(undefined);
    });
    void loadReplayPresets(guideId).then(setPresets);
  }, [guideId, onStart]);

  if (!rows || rows.length === 0) return null;

  const isOpen = (stepId: string) => showAll || expanded.has(stepId);
  const setValue = (stepId: string, value: string) => setValues((prev) => ({ ...prev, [stepId]: value }));

  const choosePreset = (id: string) => {
    setSelectedPresetId(id);
    const preset = presets.find((item) => item.id === id);
    if (!preset) {
      setValues(Object.fromEntries(rows.map((row) => [row.step.id, row.recorded ?? ''])));
      setExpanded(new Set());
      setShowAll(false);
      setPresetName('');
      return;
    }
    setValues(replayPresetValues(rows, preset));
    setExpanded(new Set(rows.map((row) => row.step.id)));
    setPresetName(preset.name);
  };

  const savePreset = async () => {
    const name = presetName.trim();
    if (!name) return;
    const snapshot = Object.fromEntries(rows.map((row) => [row.step.id, values[row.step.id] ?? row.recorded ?? '']));
    const existing = presets.find((item) => item.name === name);
    const nextPreset: ReplayPreset = { id: existing?.id ?? crypto.randomUUID(), name, values: snapshot };
    const next = existing
      ? presets.map((item) => (item.id === existing.id ? nextPreset : item))
      : [...presets, nextPreset];
    setPresets(next);
    setSelectedPresetId(nextPreset.id);
    setSaving(false);
    await saveReplayPresets(guideId, next);
  };

  const deletePreset = async () => {
    if (!selectedPresetId) return;
    const next = presets.filter((item) => item.id !== selectedPresetId);
    setPresets(next);
    setSelectedPresetId('');
    await saveReplayPresets(guideId, next);
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{i18n.t('replay.paramsTitle')}</DialogTitle>
        </DialogHeader>
        <p className="text-[12px] text-muted-foreground leading-relaxed">{i18n.t('replay.paramsHint')}</p>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <select
              value={selectedPresetId}
              onChange={(event) => choosePreset(event.target.value)}
              aria-label={i18n.t('replay.presetSelect')}
              className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 text-[12px] text-foreground outline-none focus-visible:border-ring"
            >
              <option value="">{i18n.t('replay.presetNone')}</option>
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSaving((prev) => !prev)}
              aria-label={i18n.t('replay.presetSave')}
              className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Save size={13} />
            </button>
            <button
              type="button"
              onClick={() => void deletePreset()}
              disabled={!selectedPresetId}
              aria-label={i18n.t('replay.presetDelete')}
              className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-30"
            >
              <Trash2 size={13} />
            </button>
          </div>
          {saving && (
            <div className="flex items-center gap-1.5">
              <Input
                value={presetName}
                onChange={(event) => setPresetName(event.target.value)}
                placeholder={i18n.t('replay.presetNamePlaceholder')}
                aria-label={i18n.t('replay.presetNamePlaceholder')}
                className="h-8 flex-1 rounded-lg border-border !text-[12px]"
              />
              <Button size="sm" onClick={() => void savePreset()} disabled={!presetName.trim()}>
                {i18n.t('replay.presetSaveConfirm')}
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-foreground">
          <span>{i18n.t('replay.paramsSummary', [String(rows.length)])}</span>
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="shrink-0 text-[11px] font-semibold text-accent hover:underline"
          >
            {i18n.t(showAll ? 'replay.paramsCollapseAll' : 'replay.paramsExpandAll')}
          </button>
        </div>

        <div className="flex max-h-[46vh] flex-col gap-2 overflow-y-auto">
          {rows.map((row) => {
            const value = values[row.step.id] ?? '';
            const state = replayRowState(row, value);
            const marker = MARKER[state];
            const open = isOpen(row.step.id);
            return (
              <div key={row.step.id} className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-bold text-accent">
                    {row.number}
                  </span>
                  <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">
                    {row.step.description}
                  </p>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${marker.className}`}>
                    {i18n.t(marker.key)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded((prev) => {
                        const next = new Set(prev);
                        if (next.has(row.step.id)) next.delete(row.step.id);
                        else next.add(row.step.id);
                        return next;
                      })
                    }
                    className="shrink-0 text-[11px] font-semibold text-purple hover:underline"
                  >
                    {i18n.t(row.recorded === null && state === 'missing' ? 'replay.paramsFill' : 'replay.paramsEdit')}
                  </button>
                </div>

                {open && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <Input
                      value={value}
                      onChange={(event) => setValue(row.step.id, event.target.value)}
                      placeholder={row.recorded ?? ''}
                      aria-label={row.step.description}
                      className="h-8 flex-1 rounded-lg border-border !text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => setValue(row.step.id, '')}
                      aria-label={i18n.t('replay.paramsClear')}
                      className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      <X size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setValue(row.step.id, row.recorded ?? '')}
                      aria-label={i18n.t('replay.paramsRestore')}
                      disabled={value === (row.recorded ?? '')}
                      className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-30"
                    >
                      <RotateCcw size={13} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button size="sm" variant="ghost" onClick={onCancel} className="border border-border">
            {i18n.t('common.cancel')}
          </Button>
          <Button size="sm" onClick={() => onStart(replayOverrides(rows, values))}>
            {i18n.t('replay.paramsStart')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
