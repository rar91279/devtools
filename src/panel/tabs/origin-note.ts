import type { RecordOrigin } from '../../shared/types';
import { appFrameFirst } from '../../shared/stack';

const WORDS = {
  store: { title: 'Dispatched from', again: 'Dispatch', tab: 'Store' },
  messaging: { title: 'Published from', again: 'Publish', tab: 'Messaging' },
} as const;

const NOT_RECORDED = 'Origin not recorded';

export const causeParent = (cause?: { parent?: string }) => (cause?.parent ? ` ← ${cause.parent}` : '');

/** What Store and Messaging need of the Timeline tab */
export interface TimelineRecorder {
  recording: boolean;
  setRecording(on: boolean): Promise<void>;
}

/** Starts the Timeline's recording, which finds the cause of the next record; null while it records or the cause is known */
export function timelineStarter(timeline: TimelineRecorder | null | undefined, record: { cause?: unknown } | null | undefined): (() => Promise<void>) | null {
  return !timeline || timeline.recording || record?.cause ? null : () => timeline.setRecording(true);
}

export type OriginKind = keyof typeof WORDS;

export interface OriginView {
  /** The stack with the app frame first, or '' when there is none */
  stack: string;
  /** The section header: its title with a stack, else one line on where the record came from, or '' while the section is only its button */
  header: string;
  /** The setting is off, so the note offers Record origins */
  offerRecord: boolean;
}

/** turnedOnHere: the user pressed Record origins in this tab */
export function originView(record: { stack?: string; origin?: RecordOrigin }, recording: boolean, kind: OriginKind, turnedOnHere = false): OriginView {
  const { title, again, tab } = WORDS[kind];
  if (record.stack) return { stack: appFrameFirst(record.stack), header: title, offerRecord: false };
  if (record.origin) return { stack: '', header: `${title} ${record.origin === 'agent' ? 'an AI agent' : `the ${tab} tab`}`, offerRecord: false };
  if (!recording) return { stack: '', header: '', offerRecord: true };
  return { stack: '', header: turnedOnHere ? `${NOT_RECORDED} · ${again} again to record it` : NOT_RECORDED, offerRecord: false };
}
