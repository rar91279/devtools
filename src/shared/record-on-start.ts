import { RECORD_ON_START_KEY, type RecordOnStart } from './types';

/** Runs in every frame before the page's scripts. The pre-hook copy is a no-op when the content script's ran first; otherwise it keeps app capture and the Redux shim working */
export const recordOnStartScript = (config: RecordOnStart, prehook: string, hook: string): string =>
  `if (window === window.top) {\nwindow.${RECORD_ON_START_KEY} = ${JSON.stringify(config)};\n${prehook};\n${hook};\n}`;
