import type { RecordOrigin } from '../../shared/types';
import { appFrameFirst } from '../../shared/stack';

const WORDS = {
  store: { thing: 'action', verb: 'dispatched', tab: 'Store' },
  messaging: { thing: 'message', verb: 'published', tab: 'Messaging' },
} as const;

export type OriginKind = keyof typeof WORDS;

export interface OriginView {
  /** The stack with the app frame first, or '' when there is none */
  stack: string;
  /** Why there is no stack, or '' when there is one */
  note: string;
  /** The setting is off, so the note offers Open Settings */
  offerSettings: boolean;
}

export function originView(record: { stack?: string; origin?: RecordOrigin }, recording: boolean, kind: OriginKind): OriginView {
  const { thing, verb, tab } = WORDS[kind];
  if (record.stack) return { stack: appFrameFirst(record.stack), note: '', offerSettings: false };
  if (record.origin) return { stack: '', note: `${verb.charAt(0).toUpperCase()}${verb.slice(1)} from the ${tab} tab.`, offerSettings: false };
  if (!recording) {
    return { stack: '', note: `Turn on Record where actions and messages come from in Settings to see the code that ${verb} this ${thing}.`, offerSettings: true };
  }
  return { stack: '', note: `No stack trace: this ${thing} was recorded before the setting was on.`, offerSettings: false };
}
