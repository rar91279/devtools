/** One sentence for one state, on every surface and in what the hook answers. The panel and the panes take them from here. */

import { isHookCallError } from './types';

export const COMPONENT_GONE = 'This component is no longer on the page.';
export const NO_ANSWER = 'The page did not answer. Reload the page.';

/** Codes the hook answers for code to compare; a reader gets a sentence */
const CODES: Record<string, string> = {
  gone: 'It is no longer on the page.',
  detached: COMPONENT_GONE,
  'component-not-found': COMPONENT_GONE,
  'container-not-found': 'This container is no longer on the page.',
  'service-not-found': 'This service is no longer registered.',
  'not-instantiated': 'This service is not created yet.',
  'unknown-resource': 'This resource is no longer registered.',
  'no-class': 'It has no class in the page.',
  'not-found': 'It is no longer on the page.',
  'no-router': 'This page has no router.',
  unsupported: 'It is not available on this page.',
  'time-travel-unavailable': 'This store does not keep past states.',
};

export const errorSentence = (error: string): string => CODES[error] ?? error;

/** What a list says when its filter hides everything; a button beside it clears the filter */
export const noMatch = (things: string, query: string): string => `No ${things} match "${query}".`;

/** The title of a Clear button; `action` is what it clears */
export const clearTitle = (any: boolean, action: string): string => `${any ? action : 'Nothing to clear'} (Ctrl+L)`;

/** What the tooltip of a list row ends with: where its double-click leads */
export const opensWith = (where: string): string => `\nDouble-click or Alt+Enter: ${where}`;

/** An action that failed, with the reason when there is one */
export const couldNot = (action: string, error?: string): string => `Could not ${action}${error ? `: ${errorSentence(error)}` : ''}`;

export const couldNotOpenInEditor = (what: string, reason?: string): string => couldNot(`open ${what} in your editor`, reason);

/** `result` is what the page answered: an error with its reason, or a plain false */
export const couldNotOpen = (what: string, result?: unknown): string =>
  isHookCallError(result) ? couldNot(`open ${what} in Sources`, result.error) : couldNot(`open ${what} in Sources. Reload the page with DevTools open and try again.`);
