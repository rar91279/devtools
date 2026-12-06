import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

const read = (file: string) => readFileSync(resolvePath(__dirname, '../src', file), 'utf8');

describe('round 10 state texts', () => {
  const texts: Array<[string, string, string]> = [
    ['panel/tabs/store-tab.html', 'Loading store…', 'Loading store...'],
    ['panel/tabs/store-tab.html', 'Time travel is off: this store does not keep past states.', 'Time travel unavailable on this page'],
    ['panel/tabs/store-tab.ts', 'Time travel is off: this store does not keep past states.', 'Time travel unavailable on this page'],
    ['panel/tabs/store-tab.html', 'This store does not keep the state of past actions.', 'State not kept'],
    ['panel/tabs/store-tab.html', 'retry-label="the store"', 'retry-label="store"'],
    ['sidebar/components/inspector-view.html', 'This component has no getters that depend on observed values.', 'No reactive dependencies'],
    ['panel/tabs/profiler-tab.html', '>Waiting</span>', '>Awaited</span>'],
    ['sidebar/sidebar-app.ts', 'Click the Aurelia tab at the top of DevTools', 'Switch to the Aurelia tab to'],
    ['sidebar/components/inspector-view.ts', 'Click the Aurelia tab at the top of DevTools', 'Switch to the Aurelia tab to'],
  ];

  for (const [file, now, before] of texts) {
    it(`${file} says "${now}" instead of "${before}"`, () => {
      const source = read(file);
      expect(source).toContain(now);
      expect(source).not.toContain(before);
    });
  }
});
