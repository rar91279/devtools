import { type CalledMethod, calledMethodOf } from './profile';
import type { TimelineRow, UpdateCause } from './types';

/** One line on a cause: "click → voucher-box.apply()" is lead, joint, component and tail; a component always stands behind a lead */
export interface CauseParts {
  lead: string;
  joint: string;
  component: string;
  tail: string;
  /** The method that Sources and Editor open */
  method: CalledMethod | null;
}

const ARROW = ' → ';
/** Starts with a call of the component's own, also when the text was cut */
const OWN_CALL = /^[\w$]+\(/;

// The type of an action object that a template dispatches, alone or in dispatch(…), as either Aurelia version writes the expression; only plain values may stand before it
const DISPATCHED_TYPE = /^(?:dispatch\()?\{(?:\s*['"]?[\w$-]+['"]?\s*:\s*(?:'[^']*'|"[^"]*"|[\w$.-]+)\s*,)*\s*['"]?type['"]?\s*:\s*(['"])([^'"\\]+)\1\s*[,}]/;

/** "dispatch removeLine" for an action a template dispatches, else the handler as it is written */
export function shortHandler(handler: string): string {
  const type = DISPATCHED_TYPE.exec(handler)?.[2];
  return type ? `dispatch ${type}` : handler;
}

/** The name of an event with a dispatch in short, also when an older hook wrote it */
export function shortEvent(text: string): string {
  const [type, ...handler] = text.split(ARROW);
  return handler.length ? type + ARROW + shortHandler(handler.join(ARROW)) : text;
}

/** The cause of a Timeline row has only a label; the row it points to knows the handler and its component */
export function rowCause(cause: UpdateCause, row: Pick<TimelineRow, 'title' | 'detail' | 'componentId' | 'componentName'> | undefined): UpdateCause {
  const handler = row?.detail?.handler;
  return handler ? { ...cause, event: row.title + ARROW + handler, componentId: row.componentId, componentName: row.componentName } : cause;
}

/** The words for the cause of an update, a store action or a message. The component is left out when it is the one selected, and in a cause of an older hook. */
export function causeText(cause: UpdateCause, selectedId: string | null = null): CauseParts {
  const { event, label, componentId, componentName } = cause;
  const at = event?.indexOf(ARROW) ?? -1;
  if (!event || at < 0) return { lead: event ?? label, joint: '', component: '', tail: '', method: null };
  const type = event.slice(0, at);
  const handler = event.slice(at + ARROW.length);
  const words = shortHandler(handler);
  const method = calledMethodOf(event, cause);
  if (!componentName || componentId === selectedId) return { lead: type + ARROW + words, joint: '', component: '', tail: '', method };
  if (words === handler && OWN_CALL.test(handler)) return { lead: type, joint: ARROW, component: componentName, tail: `.${handler}`, method };
  return { lead: type + ARROW + words, joint: ' in ', component: componentName, tail: '', method };
}
