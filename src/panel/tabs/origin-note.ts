import type { RecordOrigin } from '../../shared/types';
import { appFrameFirst } from '../../shared/stack';

const WORDS = {
  store: { thing: 'action', verb: 'dispatched', again: 'Dispatch', tab: 'Store' },
  messaging: { thing: 'message', verb: 'published', again: 'Publish', tab: 'Messaging' },
} as const;

export const causeParent = (cause?: { parent?: string }) => (cause?.parent ? ` ← ${cause.parent}` : '');

export type OriginKind = keyof typeof WORDS;

export interface OriginView {
  /** The stack with the app frame first, or '' when there is none */
  stack: string;
  /** Why there is no stack, or '' when there is one */
  note: string;
  /** The setting is off, so the note offers Record origins */
  offerRecord: boolean;
}

/** turnedOnHere: the user pressed Record origins in this tab */
export function originView(record: { stack?: string; origin?: RecordOrigin }, recording: boolean, kind: OriginKind, turnedOnHere = false): OriginView {
  const { thing, verb, again, tab } = WORDS[kind];
  if (record.stack) return { stack: appFrameFirst(record.stack), note: '', offerRecord: false };
  if (record.origin) return { stack: '', note: `${verb.charAt(0).toUpperCase()}${verb.slice(1)} from the ${tab} tab.`, offerRecord: false };
  if (!recording) return { stack: '', note: `Where this ${thing} came from was not recorded.`, offerRecord: true };
  if (turnedOnHere) return { stack: '', note: `Recording origins from now on. ${again} again to see where it came from.`, offerRecord: false };
  return { stack: '', note: `No stack trace: this ${thing} was recorded before the setting was on.`, offerRecord: false };
}
