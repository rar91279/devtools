import type { RecordOrigin } from '../../shared/types';
import { appFrameFirst } from '../../shared/stack';

const WORDS = {
  store: { title: 'Dispatched from', again: 'Dispatch', tab: 'Store' },
  messaging: { title: 'Published from', again: 'Publish', tab: 'Messaging' },
} as const;

const NOT_RECORDED = 'Origin not recorded';

export const causeParent = (cause?: { parent?: string }) => (cause?.parent ? ` ← ${cause.parent}` : '');

export type OriginKind = keyof typeof WORDS;

export interface OriginView {
  /** The stack with the app frame first, or '' when there is none */
  stack: string;
  /** The section header: its title with a stack, else one line on where the record came from */
  header: string;
  /** The setting is off, so the note offers Record origins */
  offerRecord: boolean;
}

/** turnedOnHere: the user pressed Record origins in this tab */
export function originView(record: { stack?: string; origin?: RecordOrigin }, recording: boolean, kind: OriginKind, turnedOnHere = false): OriginView {
  const { title, again, tab } = WORDS[kind];
  if (record.stack) return { stack: appFrameFirst(record.stack), header: title, offerRecord: false };
  if (record.origin) return { stack: '', header: `${title} the ${tab} tab`, offerRecord: false };
  if (!recording) return { stack: '', header: NOT_RECORDED, offerRecord: true };
  if (turnedOnHere) return { stack: '', header: `${NOT_RECORDED} · ${again} again to record it`, offerRecord: false };
  return { stack: '', header: `${NOT_RECORDED} · recorded before the setting was on`, offerRecord: false };
}
