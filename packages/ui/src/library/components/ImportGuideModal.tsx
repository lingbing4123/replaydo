import { i18n } from '@mimik/core/env';
import { importGuide } from '@mimik/core/guides/service';
import { logger } from '@mimik/core/logger';
import type { ParsedBundle } from '@mimik/core/transfer/parse';
import { readBundles } from '@mimik/core/transfer/read-bundles';
import { FileWarning, Loader2, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { ImportBundleList } from './ImportBundleList';
import { ImportBundlePreview } from './ImportBundlePreview';

interface ImportGuideModalProps {
  files: File[];
  onClose: () => void;
  onImported: (guideIds: string[]) => void;
}

export function ImportGuideModal({ files, onClose, onImported }: ImportGuideModalProps) {
  const [bundles, setBundles] = useState<ParsedBundle[] | null>(null);
  const [rejected, setRejected] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (files.length === 0) return;
    let active = true;

    setBundles(null);
    setRejected(0);
    setError(null);

    readBundles(files)
      .then((result) => {
        if (!active) return;
        setRejected(result.rejected);
        if (result.bundles.length === 0) {
          setError(i18n.t('import.errorNotABundle'));
          return;
        }
        setBundles(result.bundles);
      })
      .catch((err) => {
        if (!active) return;
        setError(i18n.t('import.errorUnreadable'));
        logger.error(' Bundle could not be read', err);
      });

    return () => {
      active = false;
    };
  }, [files]);

  const handleImport = async () => {
    if (!bundles) return;
    setImporting(true);
    const imported: string[] = [];
    try {
      for (const bundle of bundles) {
        imported.push(await importGuide(bundle));
      }
    } catch (err) {
      logger.error(' Import failed', err);
    } finally {
      setImporting(false);
    }
    if (imported.length === 0) {
      setError(i18n.t('import.errorFailed'));
      return;
    }
    onImported(imported);
  };

  const single = bundles?.length === 1 ? bundles[0] : null;
  const canImport = bundles !== null && bundles.length > 0 && !importing;

  return (
    <Dialog open={files.length > 0} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-[15px] font-bold flex items-center gap-2">
            <Package size={16} className="text-accent" />
            {i18n.t('import.title')}
          </DialogTitle>
          <DialogDescription className="sr-only">{i18n.t('import.dialogDescription')}</DialogDescription>
        </DialogHeader>

        {error ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-secondary/50 px-3.5 py-3">
            <FileWarning size={16} className="text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-[13px] text-foreground leading-snug">{error}</p>
          </div>
        ) : !bundles ? (
          <div className="flex items-center gap-2 py-6 justify-center text-[13px] text-muted-foreground">
            <Loader2 size={14} className="animate-spin" />
            {i18n.t('import.reading')}
          </div>
        ) : single ? (
          <div className="space-y-3">
            <ImportBundlePreview bundle={single} />
            {rejected > 0 && (
              <p className="text-[11.5px] text-muted-foreground">{i18n.t('import.someFailed', [String(rejected)])}</p>
            )}
          </div>
        ) : (
          <ImportBundleList bundles={bundles} rejected={rejected} />
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button size="sm" variant="ghost" onClick={onClose} className="border border-border">
            {i18n.t('import.cancel')}
          </Button>
          <Button size="sm" disabled={!canImport} onClick={handleImport}>
            {importing && <Loader2 size={14} className="animate-spin" />}
            {bundles && bundles.length > 1
              ? i18n.t('import.confirmMany', [String(bundles.length)])
              : i18n.t('import.confirm')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
