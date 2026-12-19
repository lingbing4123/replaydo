import { BUNDLE_EXTENSIONS } from '@mimik/core/transfer/schema';

const ARCHIVE_EXTENSION = 'zip';

export function bundlesFrom(list: FileList | null): File[] {
  return Array.from(list ?? []).filter((file) => {
    const name = file.name.toLowerCase();
    return BUNDLE_EXTENSIONS.some((ext) => name.endsWith(`.${ext}`)) || name.endsWith(`.${ARCHIVE_EXTENSION}`);
  });
}
