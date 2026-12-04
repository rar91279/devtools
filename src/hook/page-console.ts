export type PageLog = (label: string, ...values: unknown[]) => void;

const PREFIX_STYLE = 'color:#c8017f;font-weight:600';

// Captured once at install, so a page that wraps console.log later does not change our output
export function createPageLog(target: { log: (...args: unknown[]) => void } = console): PageLog {
  const log = target.log.bind(target);
  return (label, ...values) => log('%c[Aurelia DevTools]%c ' + label.replace(/%/g, '%%'), PREFIX_STYLE, '', ...values);
}
