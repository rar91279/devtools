import { type CalledMethod, calledMethodOf } from './profile';
import type { UpdateCause } from './types';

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
/** An action written in a template, { type: 'removeLine' } or 'removeLine': no handler starts like that */
const ACTION = /^(?:\{\s*(?:type|'type'|"type")\s*:\s*)?(['"`])([^'"`]*)\1(?=\s*[,}]|$)/;
/** Starts with a call of the component's own, also when the text was cut */
const OWN_CALL = /^[\w$]+\(/;

/** "dispatch removeLine" for an action a template dispatches, else the handler as it is written */
const handlerWords = (handler: string): string => {
  const action = ACTION.exec(handler)?.[2];
  return action || handler.startsWith('{') ? `dispatch ${action || handler}` : handler;
};

/** The words for the cause of an update, a store action or a message. The component is left out when it is the one selected, and in a cause of an older hook. */
export function causeText(cause: UpdateCause, selectedId: string | null = null): CauseParts {
  const { event, label, componentId, componentName } = cause;
  const at = event?.indexOf(ARROW) ?? -1;
  if (!event || at < 0) return { lead: event ?? label, joint: '', component: '', tail: '', method: null };
  const type = event.slice(0, at);
  const handler = event.slice(at + ARROW.length);
  const words = handlerWords(handler);
  const method = calledMethodOf(event, cause);
  if (!componentId || !componentName || componentId === selectedId) return { lead: type + ARROW + words, joint: '', component: '', tail: '', method };
  if (OWN_CALL.test(handler)) return { lead: type, joint: ARROW, component: componentName, tail: `.${handler}`, method };
  return { lead: type + ARROW + words, joint: ' in ', component: componentName, tail: '', method };
}
