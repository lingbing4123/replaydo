import type {
  BlockType,
  CalloutVariant,
  DescriptionSource,
  Guide,
  GuideCaseMeta,
  Screenshot,
  ScreenshotBounds,
  Snapshot,
  Step,
  StepAssertion,
  StepFrame,
  StepSkipRule,
} from '@/core/guides/types';
import type { ScreenshotEdits } from '@/core/screenshot/types';
import type { LibraryBackupManifest, LibraryBackupScreenshot } from './library-backup-types';
import { BundleError, parseElementMeta } from './schema';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const str = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const DESCRIPTION_SOURCES: DescriptionSource[] = ['narration', 'ai', 'heuristic', 'manual'];
const BLOCK_TYPES: BlockType[] = ['heading', 'callout'];
const CALLOUT_VARIANTS: CalloutVariant[] = ['info', 'warning', 'error', 'success', 'custom'];
const SKIP_MODES: StepSkipRule['mode'][] = ['manual', 'auto-detect'];
const ASSERTION_KINDS: StepAssertion['kind'][] = ['exists', 'text-equals', 'text-contains', 'value-equals'];

const oneOf = <T extends string>(value: unknown, allowed: T[]): T | undefined =>
  typeof value === 'string' && (allowed as string[]).includes(value) ? (value as T) : undefined;

function parseBounds(value: unknown): ScreenshotBounds | undefined {
  if (!isObject(value)) return undefined;
  const x = num(value.x);
  const y = num(value.y);
  const width = num(value.width);
  const height = num(value.height);
  if (x === undefined || y === undefined || width === undefined || height === undefined) return undefined;
  return { x, y, width, height };
}

function parsePoint(value: unknown): { x: number; y: number } | undefined {
  if (!isObject(value)) return undefined;
  const x = num(value.x);
  const y = num(value.y);
  return x === undefined || y === undefined ? undefined : { x, y };
}

function parseSkipRule(value: unknown): StepSkipRule | undefined {
  if (!isObject(value)) return undefined;
  const mode = oneOf(value.mode, SKIP_MODES);
  if (!mode) return undefined;
  const reason = str(value.reason);
  return {
    mode,
    ...(value.skip === false ? { skip: false } : {}),
    ...(reason !== undefined ? { reason } : {}),
  };
}

function parseAssertion(value: unknown): StepAssertion | undefined {
  if (!isObject(value)) return undefined;
  const kind = oneOf(value.kind, ASSERTION_KINDS);
  if (!kind) return undefined;
  const expected = str(value.value);
  return { kind, ...(expected !== undefined ? { value: expected } : {}) };
}

function parseFrame(value: unknown): StepFrame | undefined {
  if (!isObject(value)) return undefined;
  const id = num(value.id);
  const url = str(value.url);
  if (id === undefined || !Number.isInteger(id) || id <= 0 || !url) return undefined;
  return { id, url };
}

function parseCaseMeta(value: unknown): GuideCaseMeta | undefined {
  if (!isObject(value)) return undefined;
  const caseId = str(value.caseId)?.trim();
  const precondition = str(value.precondition)?.trim();
  const expected = str(value.expected)?.trim();
  const meta: GuideCaseMeta = {};
  if (caseId) meta.caseId = caseId;
  if (precondition) meta.precondition = precondition;
  if (expected) meta.expected = expected;
  return Object.keys(meta).length > 0 ? meta : undefined;
}

function parseGuide(value: unknown): Guide | null {
  if (!isObject(value)) return null;
  const id = str(value.id);
  const title = str(value.title);
  if (!id || title === undefined) return null;
  const stepIds = Array.isArray(value.stepIds)
    ? value.stepIds.filter((item): item is string => typeof item === 'string')
    : [];
  const tags = Array.isArray(value.tags)
    ? value.tags.filter((item): item is string => typeof item === 'string')
    : undefined;
  const caseMeta = parseCaseMeta(value.caseMeta);
  const description = str(value.description);
  return {
    id,
    title,
    ...(description !== undefined ? { description } : {}),
    ...(tags ? { tags } : {}),
    ...(caseMeta ? { caseMeta } : {}),
    createdAt: num(value.createdAt) ?? Date.now(),
    updatedAt: num(value.updatedAt) ?? Date.now(),
    stepIds,
    starred: value.starred === true,
    deletedAt: num(value.deletedAt) ?? null,
  };
}

function parseStep(value: unknown, index: number): Step | null {
  if (!isObject(value)) return null;
  const id = str(value.id);
  const guideId = str(value.guideId);
  const description = str(value.description);
  const action = str(value.action);
  const url = str(value.url);
  if (!id || !guideId || description === undefined || !action || url === undefined) return null;
  const step: Step = {
    id,
    guideId,
    index: num(value.index) ?? index,
    description,
    action,
    url,
    timestamp: num(value.timestamp) ?? 0,
  };
  const screenshotId = str(value.screenshotId);
  if (screenshotId) step.screenshotId = screenshotId;
  const inputValue = str(value.inputValue);
  if (inputValue !== undefined) step.inputValue = inputValue;
  if (value.inputRedacted === true) step.inputRedacted = true;
  const source = oneOf(value.descriptionSource, DESCRIPTION_SOURCES);
  if (source) step.descriptionSource = source;
  const narrated = str(value.narratedDescription);
  if (narrated !== undefined) step.narratedDescription = narrated;
  const blockType = oneOf(value.blockType, BLOCK_TYPES);
  if (blockType) step.blockType = blockType;
  const variant = oneOf(value.calloutVariant, CALLOUT_VARIANTS);
  if (variant) step.calloutVariant = variant;
  const color = str(value.calloutColor);
  if (color) step.calloutColor = color;
  const skipRule = parseSkipRule(value.skipRule);
  if (skipRule) step.skipRule = skipRule;
  const assertion = parseAssertion(value.assertion);
  if (assertion) step.assertion = assertion;
  const frame = parseFrame(value.frame);
  if (frame) step.frame = frame;
  const meta = parseElementMeta(value.elementMeta);
  if (meta) step.elementMeta = meta;
  if (isObject(value.app) && typeof value.app.name === 'string') {
    step.app = { name: value.app.name, ...(typeof value.app.id === 'string' ? { id: value.app.id } : {}) };
  }
  if (isObject(value.window) && (typeof value.window.title === 'string' || value.window.title === null)) {
    step.window = { title: value.window.title as string | null };
  }
  return step;
}

function parseScreenshot(value: unknown): LibraryBackupScreenshot | null {
  if (!isObject(value)) return null;
  const id = str(value.id);
  const stepId = str(value.stepId);
  const file = str(value.file);
  const mimeType = str(value.mimeType);
  const width = num(value.width);
  const height = num(value.height);
  if (!id || !stepId || !file || !mimeType || width === undefined || height === undefined) return null;
  if (!file.startsWith('screenshots/') || file.includes('..') || file.includes('\\')) return null;
  const shot: LibraryBackupScreenshot = { id, stepId, file, mimeType, width, height };
  const bounds = parseBounds(value.bounds);
  if (bounds) shot.bounds = bounds;
  const ratio = num(value.pixelRatio);
  if (ratio !== undefined) shot.pixelRatio = ratio;
  const click = parsePoint(value.clickPoint);
  if (click) shot.clickPoint = click;
  if (isObject(value.edits)) shot.edits = value.edits as ScreenshotEdits;
  return shot;
}

function parseSnapshotScreenshot(value: unknown): Omit<Screenshot, 'blob'> | null {
  if (!isObject(value)) return null;
  const id = str(value.id);
  const stepId = str(value.stepId);
  const mimeType = str(value.mimeType);
  const width = num(value.width);
  const height = num(value.height);
  if (!id || !stepId || !mimeType || width === undefined || height === undefined) return null;
  const shot: Omit<Screenshot, 'blob'> = { id, stepId, mimeType, width, height };
  const bounds = parseBounds(value.bounds);
  if (bounds) shot.bounds = bounds;
  const ratio = num(value.pixelRatio);
  if (ratio !== undefined) shot.pixelRatio = ratio;
  const click = parsePoint(value.clickPoint);
  if (click) shot.clickPoint = click;
  if (isObject(value.edits)) shot.edits = value.edits as ScreenshotEdits;
  const src = str(value.src);
  if (src) shot.src = src;
  return shot;
}

function parseSnapshot(value: unknown): Snapshot | null {
  if (!isObject(value)) return null;
  const id = str(value.id);
  const guideId = str(value.guideId);
  const title = str(value.title);
  if (!id || !guideId || title === undefined) return null;
  const stepIds = Array.isArray(value.stepIds)
    ? value.stepIds.filter((item): item is string => typeof item === 'string')
    : [];
  const steps = (Array.isArray(value.steps) ? value.steps : [])
    .map((item, index) => parseStep(item, index))
    .filter((step): step is Step => step !== null);
  const screenshots = (Array.isArray(value.screenshots) ? value.screenshots : [])
    .map(parseSnapshotScreenshot)
    .filter((shot): shot is Omit<Screenshot, 'blob'> => shot !== null);
  const name = str(value.name);
  return {
    id,
    guideId,
    createdAt: num(value.createdAt) ?? Date.now(),
    contentHash: str(value.contentHash) ?? '',
    ...(name !== undefined ? { name } : {}),
    title,
    stepIds,
    steps,
    screenshots,
  };
}

export function parseLibraryBackup(raw: unknown): LibraryBackupManifest {
  if (!isObject(raw)) throw new BundleError('not-a-bundle', 'backup is not an object');
  const version = num(raw.version);
  if (version === undefined) throw new BundleError('not-a-bundle', 'backup has no version');
  if (version > 1) throw new BundleError('unsupported-version', `backup version ${version} is newer than 1`);
  const guides = (Array.isArray(raw.guides) ? raw.guides : [])
    .map(parseGuide)
    .filter((guide): guide is Guide => guide !== null);
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .map((item, index) => parseStep(item, index))
    .filter((step): step is Step => step !== null);
  const snapshots = (Array.isArray(raw.snapshots) ? raw.snapshots : [])
    .map(parseSnapshot)
    .filter((snapshot): snapshot is Snapshot => snapshot !== null);
  const screenshots = (Array.isArray(raw.screenshots) ? raw.screenshots : [])
    .map(parseScreenshot)
    .filter((shot): shot is LibraryBackupScreenshot => shot !== null);
  return { version, exportedAt: num(raw.exportedAt) ?? Date.now(), guides, steps, snapshots, screenshots };
}
