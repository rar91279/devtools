import type { RecordOrigin, UpdateCause } from '../../shared/types';
import { appFrameFirst } from '../../shared/stack';
import type { SourceSites } from '../../sidebar/source-sites';

const WORDS = {
  store: { title: 'Dispatched from', again: 'Dispatch', tab: 'Store' },
  messaging: { title: 'Published from', again: 'Publish', tab: 'Messaging' },
} as const;

const NOT_RECORDED = 'Origin not recorded';

export const causeParent = (cause?: { parent?: string }) => (cause?.parent ? ` ← ${cause.parent}` : '');

/** An event with its handler says itself what it led to */
export const causePrefix = (cause?: UpdateCause) => (cause?.event ? '' : 'Caused by ');

/** The element of the event, for the title of a line that names the handler instead */
export const causeElement = (cause?: UpdateCause) => (cause?.event ? cause.label : '');

/** The body is open; without a header there is no toggle, so what is known always shows */
export const originBodyShown = (view: OriginView, open: boolean): boolean => view.hasBody && (open || !view.header);

export type OriginKind = keyof typeof WORDS;

export interface OriginView {
  /** The stack with the app frame first, or '' when there is none or the event says it better */
  stack: string;
  /** The section header: its title with a stack, else one line on where the record came from, or '' while the section is only its button */
  header: string;
  /** The setting is off, so the note offers to turn it on */
  offerRecord: boolean;
  /** There is a stack or a cause below the header */
  hasBody: boolean;
}

/** With an event, a stack counts only once it is known to hold an app frame. turnedOnHere: the user turned the setting on in this tab */
export function originView(record: { stack?: string; origin?: RecordOrigin; cause?: Partial<UpdateCause> }, sites: Pick<SourceSites, 'firstAppSite'>, recording: boolean, kind: OriginKind, turnedOnHere = false): OriginView {
  const { title, again, tab } = WORDS[kind];
  const hasBody = !!(record.stack || record.cause);
  if (record.stack) return { stack: record.cause?.event && !sites.firstAppSite(record.stack) ? '' : appFrameFirst(record.stack), header: title, offerRecord: false, hasBody };
  if (record.origin) return { stack: '', header: `${title} ${record.origin === 'agent' ? 'an AI agent' : `the ${tab} tab`}`, offerRecord: false, hasBody };
  if (!recording) return { stack: '', header: '', offerRecord: true, hasBody };
  return { stack: '', header: turnedOnHere ? `${NOT_RECORDED} · ${again} again to record it` : record.cause ? title : NOT_RECORDED, offerRecord: false, hasBody };
}
