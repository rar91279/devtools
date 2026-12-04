import { describe, it, expect, mock } from 'bun:test';
import { createPageLog } from '@/hook/page-console';

const STYLE = 'color:#c8017f;font-weight:600';

describe('createPageLog', () => {
  it('makes one prefixed, styled log call with the label and the value', () => {
    const fakeConsole = { log: mock() };
    createPageLog(fakeConsole)('<counter>.count', 3);

    expect(fakeConsole.log.mock.calls).toEqual([['%c[Aurelia DevTools]%c <counter>.count', STYLE, '', 3]]);
  });

  it('passes several values through in order and by reference', () => {
    const fakeConsole = { log: mock() };
    const a = { a: 1 };
    const b = [1];
    createPageLog(fakeConsole)('x', a, b);

    const args = fakeConsole.log.mock.calls[0];
    expect(args.slice(3)).toEqual([a, b]);
    expect(args[3]).toBe(a);
    expect(args[4]).toBe(b);
  });

  it('escapes % in the label so it prints literally', () => {
    const fakeConsole = { log: mock() };
    createPageLog(fakeConsole)('<a>.50%done %s', 1);

    expect(fakeConsole.log.mock.calls[0][0]).toBe('%c[Aurelia DevTools]%c <a>.50%%done %%s');
  });

  it('keeps the console captured at creation when the page wraps log later', () => {
    const original = mock();
    const fakeConsole: { log: (...args: unknown[]) => void } = { log: original };
    const pageLog = createPageLog(fakeConsole);
    const wrapper = mock();
    fakeConsole.log = wrapper;
    pageLog('x', 1);

    expect(original).toHaveBeenCalledTimes(1);
    expect(wrapper).not.toHaveBeenCalled();
  });
});
