import { BUNDLE_EXTENSION } from '@mimik/core/transfer/schema';

const ARCHIVE_EXTENSION = 'zip';

export function bundlesFrom(list: FileList | null): File[] {
  return Array.from(list ?? []).filter((file) => {
    const name = file.name.toLowerCase();
    return name.endsWith(`.${BUNDLE_EXTENSION}`) || name.endsWith(`.${ARCHIVE_EXTENSION}`);
  });
}
