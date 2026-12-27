import { pageLogHead } from '../shared/page-log';

export type PageLog = (label: string, ...values: unknown[]) => void;

// Captured once at install, so a page that wraps console.log later does not change our output
export function createPageLog(target: { log: (...args: unknown[]) => void } = console): PageLog {
  const log = target.log.bind(target);
  return (label, ...values) => log(...pageLogHead(label), ...values);
}
