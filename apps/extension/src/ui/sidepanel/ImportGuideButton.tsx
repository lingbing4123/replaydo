import { BUNDLE_EXTENSIONS } from '@mimik/core/transfer/schema';
import { bundlesFrom } from '@mimik/ui';
import { Upload } from 'lucide-react';
import { useRef } from 'react';
import { i18n } from '#imports';

interface ImportGuideButtonProps {
  onFiles: (files: File[]) => void;
}

export function ImportGuideButton({ onFiles }: ImportGuideButtonProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={[...BUNDLE_EXTENSIONS.map((ext) => `.${ext}`), '.zip'].join(',')}
        className="hidden"
        data-testid="import-file"
        onChange={(event) => {
          const files = bundlesFrom(event.target.files);
          event.target.value = '';
          if (files.length > 0) onFiles(files);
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
