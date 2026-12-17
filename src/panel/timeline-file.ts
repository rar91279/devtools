import type { SavedTimeline, TimelineLayer, TimelineRow } from '../shared/types';
import { stringifyHidden } from '../shared/hide-secrets';
import { readHidePattern } from '../sidebar/preferences';
import { MAX_PROFILE_BYTES, TOO_LARGE, isRecord, isTime, stampedFileName } from './profile-file';

export const NOT_A_TIMELINE = 'This file is not an Aurelia DevTools Timeline.';
export const NEWER_TIMELINE = 'This Timeline was saved by a newer version of the extension.';

const LAYERS = new Set<TimelineLayer>(['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins']);

export const timelineFileName = (url: string, at: Date): string => stampedFileName('timeline', url, at);

export function saveTimelineFile(rows: TimelineRow[], page: SavedTimeline['page'], dropped: number, at: Date): string {
  const saved: SavedTimeline = { format: 'aurelia-devtools-timeline', version: 1, savedAt: at.toISOString(), page, dropped, rows };
  return stringifyHidden(saved, readHidePattern());
}

const isRow = (row: unknown): row is TimelineRow =>
  isRecord(row) && typeof row.id === 'string' && LAYERS.has(row.layer as TimelineLayer) && isTime(row.t) && typeof row.title === 'string';

const isPrimitive = (value: unknown): boolean => value === null || ['string', 'number', 'boolean'].includes(typeof value);

const isString = (value: unknown): boolean => typeof value === 'string';

const OPTIONAL: Partial<Record<keyof TimelineRow, (value: unknown) => boolean>> = {
  duration: isTime,
  count: isTime,
  stack: isString,
  componentId: isString,
  componentName: isString,
  site: (site) => isRecord(site) && isString(site.url) && isTime(site.line) && isTime(site.column),
  cause: (cause) => isRecord(cause) && isString(cause.rowId) && isString(cause.label) && (cause.parent === undefined || isString(cause.parent)),
};

function readRow(row: TimelineRow, index: number): TimelineRow {
  const detail = isRecord(row.detail) ? Object.fromEntries(Object.entries(row.detail).filter(([, value]) => isPrimitive(value))) : undefined;
  const read: TimelineRow = { ...row, seq: isTime(row.seq) ? row.seq : index + 1, detail: detail as TimelineRow['detail'] };
  for (const [key, valid] of Object.entries(OPTIONAL)) {
    if (key in read && !valid(read[key as keyof TimelineRow])) delete read[key as keyof TimelineRow];
  }
  return read;
}

export const readTimelineFile = async (file: File): Promise<SavedTimeline | { error: string }> =>
  parseTimelineFile(file.size > MAX_PROFILE_BYTES ? '' : await file.text(), file.size);

export function parseTimelineFile(text: string, bytes = 0): SavedTimeline | { error: string } {
  if (bytes > MAX_PROFILE_BYTES) return { error: TOO_LARGE };
  let saved: Partial<SavedTimeline> | null;
  try {
    saved = JSON.parse(text);
  } catch {
    return { error: NOT_A_TIMELINE };
  }
  if (!saved || saved.format !== 'aurelia-devtools-timeline') return { error: NOT_A_TIMELINE };
  if (typeof saved.version === 'number' && saved.version > 1) return { error: NEWER_TIMELINE };
  if (!Array.isArray(saved.rows) || !saved.rows.every(isRow)) return { error: NOT_A_TIMELINE };
  const version = saved.page?.aureliaVersion;
  return {
    format: saved.format,
    version: 1,
    savedAt: String(saved.savedAt ?? ''),
    page: { url: String(saved.page?.url ?? ''), aureliaVersion: version === 1 || version === 2 ? version : null },
    dropped: isTime(saved.dropped) ? (saved.dropped as number) : 0,
    rows: saved.rows.map(readRow),
  };
}
