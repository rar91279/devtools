import { isString, listFrom } from './natives';

const AURELIA_WARNING = /^(?:\[DEV:aurelia\]|AUR\d{4}|WARN \[)/;
const MAX_TEXT = 2000;

type WarnTarget = { warn: (...args: unknown[]) => unknown };

export const isAureliaWarning = (first: unknown): boolean => isString(first) && AURELIA_WARNING.test(first);

export const warningText = (args: ArrayLike<unknown>, preview: (value: unknown) => string): string =>
  listFrom(args, (arg) => (isString(arg) ? arg : preview(arg))).join(' ').slice(0, MAX_TEXT);

/** Wraps `target.warn` so the page's own runs first and unchanged; returns the restore, which leaves a later replacement in place. */
export function wrapConsoleWarn(target: WarnTarget, onWarning: (args: unknown[]) => void): () => void {
  const original = target.warn;
  const wrapper = function (this: unknown, ...args: unknown[]) {
    const result = original.apply(this, args);
    if (isAureliaWarning(args[0])) {
      try {
        onWarning(args);
      } catch {}
    }
    return result;
  };
  target.warn = wrapper;
  return () => {
    if (target.warn === wrapper) target.warn = original;
  };
}
