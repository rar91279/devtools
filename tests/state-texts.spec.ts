import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

const read = (file: string) => readFileSync(resolvePath(__dirname, '../src', file), 'utf8');

describe('round 10 state texts', () => {
  const texts: Array<[string, string, string]> = [
    ['panel/tabs/store-tab.html', 'Loading store…', 'Loading store...'],
    ['panel/tabs/store-tab.html', 'Time travel is off: this store does not keep past states.', 'Time travel unavailable on this page'],
    ['panel/tabs/store-tab.ts', 'Time travel is off: this store does not keep past states.', 'Time travel unavailable on this page'],
    ['panel/tabs/store-tab.ts', 'This store does not keep the state of past actions.', "'State not kept'"],
    ['panel/tabs/store-tab.html', 'retry-label="the store"', 'retry-label="store"'],
    ['sidebar/components/inspector-view.html', 'This component has no bound or observed properties.', 'No reactive dependencies'],
    ['panel/tabs/profiler-tab.html', '>Waiting</span>', '>Awaited</span>'],
    ['sidebar/components/state-notice.ts', 'App in an iframe? Select an element inside it in Elements.', 'Open the Aurelia panel to pick its frame'],
    ['sidebar/sidebar-app.html', 'select-component.bind="selectInPane"', 'open-panel'],
    ['panel/panel-app.html', 'state.bind="status.notice" iframe-hint.bind="false"', 'state.bind="status.notice" reload.bind'],
  ];

  for (const [file, now, before] of texts) {
    it(`${file} says "${now}" instead of "${before}"`, () => {
      const source = read(file);
      expect(source).toContain(now);
      expect(source).not.toContain(before);
    });
  }
});
