/** One sentence for one state, on every surface and in what the hook answers. The panel and the panes take them from here. */

export const COMPONENT_GONE = 'This component is no longer on the page.';
export const NO_ANSWER = 'The page did not answer. Reload the page.';

/** Codes the hook answers for code to compare; a reader gets a sentence */
const CODES: Record<string, string> = {
  gone: 'It is no longer on the page.',
  detached: COMPONENT_GONE,
  'component-not-found': COMPONENT_GONE,
  'container-not-found': 'This container is no longer on the page.',
  'service-not-found': 'This service is no longer registered.',
  'not-instantiated': 'This service has no instance.',
  'unknown-resource': 'This resource is no longer registered.',
  'not-found': 'It is no longer on the page.',
  'no-router': 'This page has no router.',
  'time-travel-unavailable': 'This store does not keep past states.',
};

export const errorSentence = (error: string): string => CODES[error] ?? error;
