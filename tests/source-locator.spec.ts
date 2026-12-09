import { describe, it, expect, mock } from 'bun:test';
import { NOT_FOUND, SourceLocator } from '@/sidebar/source-locator';

const B = 'http://app.test/assets/index.js';
// line 0 maps to user-card.ts 1:1, line 1 col 2 maps to user-card.ts 12:3
const MAP = JSON.stringify({ version: 3, sources: ['../src/components/user-card.ts', '../src/pages/user-card.ts', '../src/other.ts'], mappings: 'AAAA;EAWE' });
const BUNDLE = `var a=1;\n  class UserCard { x = 1 }\n//# sourceMappingURL=index.js.map`;
const ORIGINAL = 'http://app.test/src/components/user-card.ts';

function locator(files: Record<string, string | null> = {}, scripts: string[] = [B]) {
  const all: Record<string, string | null> = { [B]: BUNDLE, [`${B}.map`]: MAP, ...files };
  const content = mock(async (url: string) => all[url] ?? null);
  const fetchText = mock(async (url: string) => all[url] ?? null);
  const scriptsFn = mock(async () => scripts.map((url) => ({ url, content: () => content(url) })));
  return { locator: new SourceLocator({ scripts: scriptsFn, fetchText }), content, fetchText, scriptsFn };
}

describe('SourceLocator', () => {
  it('finds function text in the page scripts as a 0-based generated position', async () => {
    const { locator: l } = locator();
    expect(await l.findFunction('class UserCard { x = 1 }')).toEqual({ url: B, line: 1, column: 2 });
    expect(await l.findFunction('class Missing {}')).toBeNull();
  });

  it('maps a generated position through the fetched map', async () => {
    const { locator: l } = locator();
    expect(await l.locate(B, 1, 2)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: ORIGINAL, line: 12, column: 3 });
  });

  it('reads inline data: maps relative to the script url', async () => {
    const inline = BUNDLE.replace('index.js.map', `data:application/json;base64,${btoa(MAP)}`);
    const { locator: l, fetchText } = locator({ [B]: inline });
    expect(await l.locate(B, 1, 2)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: ORIGINAL, line: 12, column: 3 });
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('fetches a script that the resource list does not have', async () => {
    const { locator: l, fetchText } = locator({}, []);
    expect(await l.locate(B, 0, 0)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: ORIGINAL, line: 1, column: 1 });
    expect(fetchText).toHaveBeenCalledWith(B);
  });

  it('caches script texts and maps until cleared', async () => {
    const { locator: l, content, fetchText } = locator();
    await l.findFunction('class UserCard');
    await l.locate(B, 1, 2);
    await l.locate(B, 0, 0);
    expect(content).toHaveBeenCalledTimes(1);
    expect(fetchText).toHaveBeenCalledTimes(1);
    l.clear();
    await l.locate(B, 1, 2);
    expect(content).toHaveBeenCalledTimes(2);
    expect(fetchText).toHaveBeenCalledTimes(2);
  });

  it('explains a missing map, an index map, an unreadable map and an unmapped position', async () => {
    expect(await locator({ [B]: 'class X {}' }).locator.locate(B, 0, 0)).toEqual({ error: 'No source map for index.js. Turn on source maps in your build to open the original file.' });
    expect(await locator({ [`${B}.map`]: '{"version":3,"sections":[]}' }).locator.locate(B, 0, 0)).toEqual({ error: 'Unsupported source map (index map)' });
    expect(await locator({ [`${B}.map`]: null }).locator.locate(B, 0, 0)).toEqual({ error: 'Could not load the source map for index.js.' });
    expect(await locator({ [`${B}.map`]: '<html>' }).locator.locate(B, 0, 0)).toEqual({ error: 'Could not load the source map for index.js.' });
    expect(await locator().locator.locate(B, 5, 0)).toEqual({ error: NOT_FOUND });
  });

  it.each([
    ['a Vite relative source', {}, '../src/components/user-card.ts', 'http://app.test/src/components/user-card.ts'],
    ['a sourceRoot', { sourceRoot: '/project/' }, 'src/a.ts', 'http://app.test/project/src/a.ts'],
    ['a webpack source, with the dot segments DevTools drops', {}, 'webpack://fixture/./src/components/message-log.js', 'webpack://fixture/src/components/message-log.js'],
    ['a Vite /@fs/ source', {}, '/@fs/C:/dev/app/src/a.ts', 'http://app.test/@fs/C:/dev/app/src/a.ts'],
    ['a Windows path', {}, 'C:\\dev\\app\\src\\a.ts', undefined],
    ['a file: source', {}, 'file:///C:/dev/app/src/a.ts', undefined],
  ])('gives the URL DevTools uses for %s, never a file: URL', async (_label, extra, source, url) => {
    const map = JSON.stringify({ version: 3, sources: [source], mappings: 'AAAA', ...extra });
    expect(((await locator({ [`${B}.map`]: map }).locator.locate(B, 0, 0)) as { url?: string }).url).toBe(url);
  });

  it('matches a component name against the sources of every map', async () => {
    const { locator: l } = locator();
    expect(await l.byName('other')).toEqual([{ relative: 'src/other.ts' }]);
    expect(await l.byName('user-card')).toEqual([{ relative: 'src/components/user-card.ts' }, { relative: 'src/pages/user-card.ts' }]);
    expect(await l.byName('nothing')).toEqual([]);
  });
  describe('templateFor', () => {
    const withSources = (sources: string[]) => locator({ [`${B}.map`]: JSON.stringify({ version: 3, sources, mappings: 'AAAA' }) }).locator;

    it('Aurelia 2 sibling: the .html next to the located class file, at line 1', async () => {
      const l = withSources(['../src/components/user-card.ts', '../src/components/user-card.html', '../src/pages/user-card.html']);
      expect(await l.templateFor({ relative: 'src/components/user-card.ts' }, 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, url: 'http://app.test/src/components/user-card.html', line: 1, column: 1 });
    });

    it('takes the Aurelia Vite plugin build name .$au.ts as the template, opening the .html file in the editor', async () => {
      const l = withSources(['../src/components/user-card.$au.ts', '../src/components/user-card.ts']);
      expect(await l.templateFor({ relative: 'src/components/user-card.ts' }, 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, url: 'http://app.test/src/components/user-card.$au.ts', line: 1, column: 1 });
    });

    it('falls back to the one source named after the component when no class file was located', async () => {
      const l = withSources(['../src/components/user-card.html', '../src/other.html']);
      expect(await l.templateFor(null, 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, url: 'http://app.test/src/components/user-card.html', line: 1, column: 1 });
    });

    it('Ambiguous name: two sources named user-card.html and no class file give no template', async () => {
      const l = withSources(['../src/components/user-card.html', '../src/pages/user-card.html']);
      expect(await l.templateFor(null, 'user-card')).toBeNull();
    });

    it('guesses no path: no template source, no template', async () => {
      const l = withSources(['../src/components/user-card.ts']);
      expect(await l.templateFor({ relative: 'src/components/user-card.ts' }, 'user-card')).toBeNull();
    });
  });
});
