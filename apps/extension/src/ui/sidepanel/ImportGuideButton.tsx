import { BUNDLE_EXTENSION } from '@mimik/core/transfer/schema';
import { bundleFrom } from '@mimik/ui';
import { Upload } from 'lucide-react';
import { useRef } from 'react';
import { i18n } from '#imports';

interface ImportGuideButtonProps {
  onFile: (file: File) => void;
}

export function ImportGuideButton({ onFile }: ImportGuideButtonProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={`.${BUNDLE_EXTENSION}`}
        className="hidden"
        data-testid="import-file"
        onChange={(event) => {
          const file = bundleFrom(event.target.files);
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-purple hover:text-foreground transition-colors"
      >
        <Upload size={13} />
        {i18n.t('import.button')}
      </button>
    </>
  );
}
