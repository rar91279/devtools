import { describe, it, expect, mock } from 'bun:test';
import { siteText } from '@/shared/stack';
import type { SourceSite } from '@/shared/types';
import { MAP_NOT_LOADED, NOT_FOUND, NO_SOURCE_MAP, SourceLocator, type Located } from '@/sidebar/source-locator';
import { SourceSites } from '@/sidebar/source-sites';
import { nextTick, original } from './helpers';

const at = (line: number, url = 'http://localhost/src/counter.ts?t=1'): SourceSite => ({ url, line, column: 5 });

async function texts(located: () => Promise<Located>, site = at(73)) {
  const sites = new SourceSites(located);
  const before = siteText(sites.shown(site));
  await nextTick();
  return [before, siteText(sites.shown(site))];
}

describe('SourceSites', () => {
  it('Mapped line: the file alone, then the line of the original', async () => {
    expect(await texts(async () => original('src/counter.ts', 23))).toEqual(['counter.ts', 'counter.ts:23']);
    expect(await texts(async () => original('src/counter.ts', 23), at(1, 'http://localhost/app.js'))).toEqual(['app.js', 'counter.ts:23']);
    expect(await texts(async () => ({ file: { absolute: 'C:/app/src/counter.ts' }, line: 23, column: 1 }))).toEqual(['counter.ts', 'counter.ts:23']);
  });

  it('Map not readable, or without this place: the file alone', async () => {
    expect(await texts(async () => ({ error: `${MAP_NOT_LOADED} counter.ts.` }))).toEqual(['counter.ts', 'counter.ts']);
    expect(await texts(async () => ({ error: NOT_FOUND }))).toEqual(['counter.ts', 'counter.ts']);
    expect(await texts(() => Promise.reject(new Error('gone')))).toEqual(['counter.ts', 'counter.ts']);
  });

  it('No source map: the line of the file itself', async () => {
    expect(await texts(async () => ({ error: `${NO_SOURCE_MAP} counter.ts.` }))).toEqual(['counter.ts', 'counter.ts:73']);
    expect(await texts(async () => ({ error: `${NO_SOURCE_MAP} it` }), at(12, 'http://localhost/'))).toEqual(['(index)', '(index):12']);
  });

  it('asks once per site and loads the source map of a file once', async () => {
    const map = JSON.stringify({ version: 3, sources: ['app.ts'], mappings: 'AAAA;AACA;AACA' });
    const fetchText = mock(async () => map);
    const content = mock(async () => 'a\nb\nc\n//# sourceMappingURL=app.js.map');
    const locator = new SourceLocator({ scripts: async () => [{ url: 'http://x/app.js', content }], fetchText, fetchScript: async () => ({ text: null, sourceMap: null }) });
    const locate = mock((site: SourceSite) => locator.locate(site.url, site.line - 1, site.column - 1));
    const sites = new SourceSites(locate);
    const rows = Array.from({ length: 200 }, (_, i) => at((i % 3) + 1, 'http://x/app.js'));
    rows.forEach((row) => sites.shown(row));
    await nextTick();
    expect(rows.slice(0, 3).map((row) => siteText(sites.shown(row)))).toEqual(['app.ts:1', 'app.ts:2', 'app.ts:3']);
    await nextTick();
    expect([locate.mock.calls.length, content.mock.calls.length, fetchText.mock.calls.length]).toEqual([3, 1, 1]);
  });

  const LIB = 'node_modules/aurelia-logging-console/dist/aurelia-logging-console.js';
  const bundle = (...lines: number[]) => lines.map((line) => `at f${line} (http://x/app-bundle.js:${line}:1)`).join('\n');

  it('First app site: undefined until the frames above it are known, then the first original outside the framework', async () => {
    const locate = mock(async ({ line }: SourceSite) => (line < 3 ? original(LIB, 35) : original('src/app.js', 143)));
    const sites = new SourceSites(locate);
    const stack = `Error\nat dep (http://x/node_modules/aurelia.js:1:1)\nat Array.map (<anonymous>)\n${bundle(1, 2, 3, 4)}\nat late (http://x/other.js:9:1)`;
    expect(sites.firstAppSite(stack)).toBeUndefined();
    await nextTick();
    expect(sites.firstAppSite(stack)).toEqual({ url: 'http://x/app-bundle.js', line: 3, column: 1 });
    await nextTick();
    // one round for the bundle, nothing for the framework URL above or the file below
    expect(locate.mock.calls.map(([site]) => `${site.url}:${site.line}`)).toEqual([1, 2, 3, 4].map((line) => `http://x/app-bundle.js:${line}`));
  });

  it('First app site: null without one, and the first frame of a script nobody can map', async () => {
    const framework = new SourceSites(async () => original(LIB, 35));
    framework.firstAppSite(bundle(1, 2));
    await nextTick();
    expect(framework.firstAppSite(bundle(1, 2))).toBeNull();
    expect([framework.firstAppSite('at a (http://x/node_modules/a.js:1:1)'), framework.firstAppSite('')]).toEqual([null, null]);
    for (const error of [`${NO_SOURCE_MAP} it`, `${MAP_NOT_LOADED} it.`]) {
      const sites = new SourceSites(async () => ({ error }));
      sites.firstAppSite(bundle(1, 2));
      await nextTick();
      expect(sites.firstAppSite(bundle(1, 2))?.line).toBe(1);
    }
  });

  it('First app site: found in a webpack app whose package is named aurelia-app', async () => {
    const sites = new SourceSites(async ({ line }) => ({ ...original(line < 2 ? LIB : 'src/app.ts', 7), url: `webpack://aurelia-app/${line < 2 ? LIB : 'src/app.ts'}` }));
    sites.firstAppSite(bundle(1, 2));
    await nextTick();
    expect(sites.firstAppSite(bundle(1, 2))?.line).toBe(2);
  });

  it('drops the answers of the page before, also those still on their way', async () => {
    const answers: Array<(located: Located) => void> = [];
    const sites = new SourceSites(() => new Promise((done) => answers.push(done)));
    sites.shown(at(73));
    await nextTick();
    sites.clear();
    answers[0](original('src/counter.ts', 23));
    await nextTick();
    expect(sites.known(at(73))).toBeNull();
    expect(siteText(sites.shown(at(73)))).toBe('counter.ts');
    await nextTick();
    answers[1](original('src/counter.ts', 24));
    await nextTick();
    expect(siteText(sites.shown(at(73)))).toBe('counter.ts:24');
  });
});
