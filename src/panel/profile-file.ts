import type { Activity, ProfileSnapshotV3, SavedProfile, WaterfallSpan } from '../shared/types';
import { untilLastRow } from '../shared/profile';
import { stringifyFile } from '../shared/hide-secrets';
import { readHidePattern } from '../sidebar/preferences';

export const MAX_PROFILE_BYTES = 20_000_000;
export const NOT_A_PROFILE = 'This file is not an Aurelia DevTools profile.';
export const NEWER_FILE = 'This profile was saved by a newer version of the extension.';
export const TOO_LARGE = 'This file is larger than 20 MB.';

const two = (n: number): string => String(n).padStart(2, '0');
const day = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replaceAll(':', '-') || 'page';
  } catch {
    return 'page';
  }
}

export function stampedFileName(kind: string, url: string, at: Date): string {
  return `aurelia-${kind}-${hostOf(url)}-${day(at)}-${two(at.getHours())}${two(at.getMinutes())}.json`;
}

export const profileFileName = (url: string, at: Date): string => stampedFileName('profile', url, at);

export function savedAtText(savedAt: string): string {
  const at = new Date(savedAt);
  return Number.isNaN(at.getTime()) ? savedAt : `${day(at)} ${two(at.getHours())}:${two(at.getMinutes())}`;
}

export const savedProfile = (profile: ProfileSnapshotV3, page: SavedProfile['page'], at = new Date()): SavedProfile =>
  ({ format: 'aurelia-devtools-profile', version: 1, savedAt: at.toISOString(), page, profile });

export const saveProfileFile = (profile: ProfileSnapshotV3, page: SavedProfile['page'], at: Date): string => stringifyFile(savedProfile(profile, page, at), readHidePattern(), true);

const MAX_SPAN_DEPTH = 64;
const TRIGGER_KINDS = new Set(['navigation', 'event', 'activation', 'updates']);

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
export const isTime = (value: unknown): boolean => typeof value === 'number' && Number.isFinite(value);

const isTiming = (timing: unknown): boolean =>
  timing === undefined || timing === 'hidden' || (isRecord(timing) && [timing.connect, timing.waitingForServer, timing.download].every(isTime));

const isRead = (read: unknown): boolean => read === undefined || (isRecord(read) && isTime(read.start) && isTime(read.end) && (read.end as number) >= (read.start as number));

const isRequest = (request: unknown): boolean =>
  isRecord(request) && typeof request.url === 'string' && (request.status === undefined || isTime(request.status)) && isTiming(request.timing) && isRead(request.read);

const isBinding = (binding: unknown): boolean =>
  isRecord(binding) && typeof binding.expression === 'string' && (binding.target === undefined || typeof binding.target === 'string') && isTime(binding.count) && isTime(binding.time);

function isSpan(span: unknown): span is WaterfallSpan {
  if (!isRecord(span) || !isTime(span.id) || !isTime(span.start) || !isTime(span.end)) return false;
  if (typeof span.kind !== 'string' || typeof span.label !== 'string') return false;
  if (span.parent !== null && !isTime(span.parent)) return false;
  if (span.ownUpdates !== undefined && !(isTime(span.ownUpdates) && (span.ownUpdates as number) >= 0)) return false;
  if (span.bindings !== undefined && !(Array.isArray(span.bindings) && span.bindings.every(isBinding))) return false;
  if (span.moreBindings !== undefined && !isTime(span.moreBindings)) return false;
  return span.request === undefined || isRequest(span.request);
}

// The Profiler walks parent ids, so a circular or very deep chain would hang or overflow the render
function isSpanList(spans: unknown): spans is WaterfallSpan[] {
  if (!Array.isArray(spans) || !spans.every(isSpan)) return false;
  const parents = new Map(spans.map((span) => [span.id, span.parent]));
  return spans.every((span) => {
    let depth = 1;
    for (let parent = span.parent; parent !== null && parents.has(parent); parent = parents.get(parent) ?? null) if (++depth > MAX_SPAN_DEPTH) return false;
    return true;
  });
}

const isScript = (script: unknown): boolean => script === undefined || (isRecord(script) && typeof script.name === 'string' && typeof script.url === 'string' && isTime(script.duration) && (script.start === undefined || isTime(script.start)));

const isFrame = (frame: unknown): boolean => isRecord(frame) && [frame.start, frame.duration, frame.blocking].every(isTime) && isScript(frame.script);

const isEvent = (event: unknown): boolean => isRecord(event) && isTime(event.start) && typeof event.text === 'string';

const isListOf = (list: unknown, test: (item: unknown) => boolean): boolean => list === undefined || (Array.isArray(list) && list.every(test));

function isActivity(activity: unknown): activity is Activity {
  if (!isRecord(activity) || !isTime(activity.index) || !isTime(activity.start) || !isTime(activity.end) || (activity.lastEvent !== undefined && !isTime(activity.lastEvent))) return false;
  const trigger = activity.trigger;
  return isRecord(trigger) && TRIGGER_KINDS.has(trigger.kind as string) && typeof trigger.text === 'string' && isSpanList(activity.spans) && isListOf(activity.frames, isFrame) && isListOf(activity.events, isEvent);
}

function isInteraction(item: unknown): boolean {
  if (!isRecord(item) || typeof item.type !== 'string' || typeof item.target !== 'string') return false;
  return [item.start, item.duration, item.inputDelay, item.processing, item.presentation].every(isTime) && isScript(item.script);
}

export const readProfileFile = async (file: File): Promise<SavedProfile | { error: string }> =>
  parseProfileFile(file.size > MAX_PROFILE_BYTES ? '' : await file.text(), file.size);

export function parseProfileFile(text: string, bytes = 0): SavedProfile | { error: string } {
  if (bytes > MAX_PROFILE_BYTES) return { error: TOO_LARGE };
  let saved: Partial<SavedProfile> | null;
  try {
    saved = JSON.parse(text);
  } catch {
    return { error: NOT_A_PROFILE };
  }
  if (!saved || saved.format !== 'aurelia-devtools-profile') return { error: NOT_A_PROFILE };
  if (typeof saved.version === 'number' && saved.version > 1) return { error: NEWER_FILE };
  const profile = saved.profile;
  if (profile?.version !== 3 || !Array.isArray(profile.activities) || !profile.activities.every(isActivity) || !isSpanList(profile.otherRequests)) return { error: NOT_A_PROFILE };
  if (!isListOf(profile.interactions, isInteraction)) return { error: NOT_A_PROFILE };
  return { format: saved.format, version: 1, savedAt: String(saved.savedAt ?? ''), page: { url: String(saved.page?.url ?? ''), aureliaVersion: saved.page?.aureliaVersion ?? null }, profile: { ...profile, activities: profile.activities.map(untilLastRow) } };
}
