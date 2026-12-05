import { describe, expect, it } from 'bun:test';
import { parseStack } from '@/shared/stack';

describe('parseStack', () => {
  it('reads named, anonymous, async and new frames with line and column', () => {
    const stack = [
      'Error: boom',
      '    at Widget.binding (http://localhost:4173/src/widget.ts?t=1:12:11)',
      '    at http://localhost:4173/src/main.ts:3:5',
      '    at async loadAll (http://localhost:4173/src/load.ts:7:2)',
      '    at async http://localhost:4173/src/boot.ts:1:1',
      '    at new Store (webpack://app/src/store.js:4:9)',
    ].join('\n');
    expect(parseStack(stack).map(({ fn, site }) => ({ fn, site }))).toEqual([
      { fn: 'Widget.binding', site: { url: 'http://localhost:4173/src/widget.ts?t=1', line: 12, column: 11 } },
      { fn: null, site: { url: 'http://localhost:4173/src/main.ts', line: 3, column: 5 } },
      { fn: 'loadAll', site: { url: 'http://localhost:4173/src/load.ts', line: 7, column: 2 } },
      { fn: null, site: { url: 'http://localhost:4173/src/boot.ts', line: 1, column: 1 } },
      { fn: 'new Store', site: { url: 'webpack://app/src/store.js', line: 4, column: 9 } },
    ]);
  });

  it('keeps frames without a URL as text and skips the message lines', () => {
    const stack = 'Error: two\nlines\n    at Array.map (<anonymous>)\n    at eval (eval at run (http://x/a.js:1:2), <anonymous>:1:1)';
    expect(parseStack(stack)).toEqual([
      { fn: 'Array.map', site: null, raw: 'at Array.map (<anonymous>)' },
      { fn: 'eval', site: null, raw: 'at eval (eval at run (http://x/a.js:1:2), <anonymous>:1:1)' },
    ]);
  });

  it('returns nothing for an empty or missing stack', () => {
    expect(parseStack('')).toEqual([]);
    expect(parseStack(undefined)).toEqual([]);
  });
});
