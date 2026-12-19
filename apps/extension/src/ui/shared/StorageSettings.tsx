import { i18n } from '@mimik/core/env';
import { downloadBlob, safeFilename } from '@mimik/core/export/download';
import { clearSnapshots, clearTranscripts, clearVoiceClips, emptyTrash } from '@mimik/core/guides/service';
import { type StorageUsage, storageUsage } from '@mimik/core/storage/usage';
import { exportLibraryBackup } from '@mimik/core/transfer/library-backup';
import { restoreLibraryBackup } from '@mimik/core/transfer/restore-library';
import { ConfirmDialog, SettingsCard } from '@mimik/ui';
import { Download, HardDrive, Loader2, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatBytes } from './lib/format-bytes';

type CleanupKind = 'trash' | 'snapshots' | 'transcripts' | 'voiceClips';

const CONFIRM_KEYS: Record<CleanupKind, string> = {
  trash: 'storage.confirmClearTrash',
  snapshots: 'storage.confirmClearSnapshots',
  transcripts: 'storage.confirmClearTranscripts',
  voiceClips: 'storage.confirmClearVoiceClips',
};

const CLEAR_KEYS: Record<CleanupKind, string> = {
  trash: 'storage.clearTrash',
  snapshots: 'storage.clearSnapshots',
  transcripts: 'storage.clearTranscripts',
  voiceClips: 'storage.clearVoiceClips',
};

export function StorageSettings() {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<CleanupKind | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadUsage = useCallback(async () => {
    setUsage(await storageUsage());
  }, []);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  const exportBackup = async () => {
    setBusy('export');
    setMessage(null);
    try {
      const blob = await exportLibraryBackup();
      downloadBlob(blob, safeFilename(i18n.t('storage.backupFileName'), 'zip'));
      setMessage(i18n.t('storage.exportDone'));
    } catch {
      setMessage(i18n.t('storage.exportFailed'));
    } finally {
      setBusy(null);
    }
  };

  const restoreBackup = async (file: File) => {
    setBusy('restore');
    setMessage(null);
    try {
      const result = await restoreLibraryBackup(file);
      setMessage(i18n.t('storage.restoreDone', [String(result.guides)]));
      await loadUsage();
    } catch {
      setMessage(i18n.t('storage.restoreFailed'));
    } finally {
      setBusy(null);
    }
  };

  const cleanup = async (kind: CleanupKind) => {
    setConfirm(null);
    setBusy(kind);
    setMessage(null);
    try {
      if (kind === 'trash') await emptyTrash();
      else if (kind === 'snapshots') await clearSnapshots();
      else if (kind === 'transcripts') await clearTranscripts();
      else await clearVoiceClips();
      setMessage(i18n.t('storage.cleared'));
      await loadUsage();
    } finally {
      setBusy(null);
    }
  };

  const rows: Array<{ key: string; label: string; value: string; action?: CleanupKind; disabled?: boolean }> = usage
    ? [
        {
          key: 'guides',
          label: i18n.t('storage.guides'),
          value: String(usage.guides),
        },
        {
          key: 'steps',
          label: i18n.t('storage.steps'),
          value: String(usage.steps),
        },
        {
          key: 'screenshots',
          label: i18n.t('storage.screenshots'),
          value: `${usage.screenshots} · ${formatBytes(usage.screenshotBytes)}`,
        },
        {
          key: 'snapshots',
          label: i18n.t('storage.snapshots'),
          value: `${usage.snapshots} · ${formatBytes(usage.snapshotBytes)}`,
          action: 'snapshots',
          disabled: usage.snapshots === 0,
        },
        {
          key: 'transcripts',
          label: i18n.t('storage.transcripts'),
          value: `${usage.transcripts} · ${formatBytes(usage.transcriptBytes)}`,
          action: 'transcripts',
          disabled: usage.transcripts === 0,
        },
        {
          key: 'voiceClips',
          label: i18n.t('storage.voiceClips'),
          value: `${usage.voiceClips} · ${formatBytes(usage.voiceClipBytes)}`,
          action: 'voiceClips',
          disabled: usage.voiceClips === 0,
        },
        {
          key: 'other',
          label: i18n.t('storage.other'),
          value: formatBytes(usage.otherBytes),
        },
      ]
    : [];

  return (
    <SettingsCard icon={HardDrive} title={i18n.t('storage.title')} hint={i18n.t('storage.hint')}>
      {!usage ? (
        <p className="text-[12px] text-muted-foreground">{i18n.t('common.loading')}</p>
      ) : (
        <>
          <div className="rounded-lg bg-secondary px-3 py-2.5">
            <p className="text-[11px] text-muted-foreground">{i18n.t('storage.total')}</p>
            <p className="text-[18px] font-bold text-foreground">{formatBytes(usage.totalBytes)}</p>
          </div>

          <div className="grid gap-1.5">
            {rows.map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="flex items-center gap-2 text-foreground">
                  {row.value}
                  {row.action && (
                    <button
                      type="button"
                      disabled={row.disabled || busy !== null}
                      onClick={() => setConfirm(row.action!)}
                      aria-label={i18n.t(CLEAR_KEYS[row.action])}
                      className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void exportBackup()}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:border-violet hover:text-purple disabled:opacity-40"
            >
              {busy === 'export' ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              {i18n.t('storage.backup')}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:border-violet hover:text-purple disabled:opacity-40"
            >
              {busy === 'restore' ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              {i18n.t('storage.restore')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void restoreBackup(file);
              }}
            />
            <button
              type="button"
              disabled={usage.trashedGuides === 0 || busy !== null}
              onClick={() => setConfirm('trash')}
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:border-destructive hover:text-destructive disabled:opacity-40"
            >
              <Trash2 size={13} />
              {i18n.t('storage.clearTrash')}
            </button>
          </div>

          <p className="text-[11px] leading-snug text-muted-foreground">{i18n.t('storage.backupHint')}</p>
          {message && <p className="text-[11px] text-foreground">{message}</p>}
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        heading={confirm ? i18n.t(CONFIRM_KEYS[confirm]) : ''}
        destructive
        onConfirm={() => confirm && void cleanup(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </SettingsCard>
  );
}
