// How every tab, the inspector and the texts for agents write numbers

export const formatNumber = (n: number): string => n.toLocaleString('en-US');

export const plural = (n: number, word: string, many = `${word}s`): string => `${formatNumber(n)} ${n === 1 ? word : many}`;

/** "3 times"; `more` is "+" when older ones were dropped */
export const times = (n: number, more = ''): string => `${formatNumber(n)}${more} times`;

/** One decimal under 10 ms, whole milliseconds above; "0.0" would read as "took nothing", so tiny times read "<0.1 ms" */
export const formatMs = (ms: number): string => (ms < 0.05 ? '<0.1 ms' : ms < 9.95 ? `${ms.toFixed(1)} ms` : formatWholeMs(ms));

/** For times that come in whole milliseconds, such as Chrome's long frames and interactions */
export const formatWholeMs = (ms: number): string => `${formatNumber(Math.round(ms))} ms`;

export const percent = (part: number, whole: number): string => {
  const share = (part / whole) * 100;
  return `${share && share < 1 ? '<1' : Math.round(share)} %`;
};

/** An MB is 1,000,000 bytes, as in Chrome */
export const formatSize = (bytes: number): string =>
  bytes < 1000 ? `${bytes} B`
  : bytes < 1_000_000 ? `${Math.floor(bytes / 1000)} KB`
  : `${(bytes / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;

export const withoutWarningPrefix = (message: string): string => message.replace(/^\[DEV:aurelia\] /, '');

/** The parts that say something, in one line */
export const joined = (parts: unknown[], separator: string): string => parts.filter(Boolean).join(separator);
