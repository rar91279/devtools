import { describe, it, expect, mock } from 'bun:test';
import { MAP_NOT_LOADED, NOT_FOUND, SourceLocator, hasNoSourceMap } from '@/sidebar/source-locator';

const B = 'http://app.test/assets/index.js';
// line 0 maps to user-card.ts 1:1, line 1 col 2 maps to user-card.ts 12:3
const MAP = JSON.stringify({ version: 3, sources: ['../src/components/user-card.ts', '../src/pages/user-card.ts', '../src/other.ts'], mappings: 'AAAA;EAWE' });
const BUNDLE = `var a=1;\n  class UserCard { x = 1 }\n//# sourceMappingURL=index.js.map`;
const ORIGINAL = 'http://app.test/src/components/user-card.ts';

function locator(files: Record<string, string | null> = {}, scripts: string[] = [B], headers: Record<string, string> = {}, documents: string[] = []) {
  const all: Record<string, string | null> = { [B]: BUNDLE, [`${B}.map`]: MAP, ...files };
  const content = mock(async (url: string) => all[url] ?? null);
  const fetchText = mock(async (url: string) => all[url] ?? null);
  const fetchScript = mock(async (url: string) => ({ text: all[url] ?? null, sourceMap: headers[url] ?? null }));
  const scriptsFn = mock(async () => [
    ...documents.map((url) => ({ url, document: true, content: () => content(url) })),
    ...scripts.map((url) => ({ url, content: () => content(url) })),
  ]);
  return { locator: new SourceLocator({ scripts: scriptsFn, fetchText, fetchScript }), content, fetchText, fetchScript, scriptsFn };
}

describe('SourceLocator', () => {
  it('finds function text in the page scripts as a 0-based generated position', async () => {
    const { locator: l } = locator();
    expect(await l.findFunction('class UserCard { x = 1 }')).toEqual({ url: B, line: 1, column: 2 });
    expect(await l.findFunction('class Missing {}')).toBeNull();
  });

  it('refuses function text found twice so the caller falls back', async () => {
    const C = 'http://app.test/assets/other.js';
    const hook = 'detaching() { this.sub.dispose(); }';
    const { locator: twoScripts } = locator({ [B]: `class A { ${hook} }`, [C]: `class B { ${hook} }` }, [B, C]);
    expect(await twoScripts.findFunction(hook)).toBeNull();
    const { locator: oneScript } = locator({ [B]: `class A { ${hook} }
class B { ${hook} }` });
    expect(await oneScript.findFunction(hook)).toBeNull();
    const { locator: unique } = locator({ [C]: 'var b=2;' }, [B, C]);
    expect(await unique.findFunction('class UserCard { x = 1 }')).toEqual({ url: B, line: 1, column: 2 });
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
    const { locator: l, fetchScript } = locator({}, []);
    expect(await l.locate(B, 0, 0)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: ORIGINAL, line: 1, column: 1 });
    expect(fetchScript).toHaveBeenCalledTimes(1);
    expect(fetchScript).toHaveBeenCalledWith(B);
  });

  it('tells a script without a map from one whose map or text cannot be read, and from a place the map does not hold', async () => {
    const plain = 'http://app.test/plain.js';
    const { locator: l } = locator({ [plain]: 'var a=1;' }, [B, plain]);
    expect(hasNoSourceMap(await l.locate(plain, 0, 0))).toBe(true);
    const place = await l.locate(B, 7, 0);
    const lostMap = await locator({ [`${B}.map`]: null }).locator.locate(B, 1, 2);
    const lostText = await locator({ [B]: null }).locator.locate(B, 1, 2);
    expect([place, lostMap, lostText]).toEqual([{ error: NOT_FOUND }, { error: `${MAP_NOT_LOADED} index.js.` }, { error: `${MAP_NOT_LOADED} index.js.` }]);
    expect([place, lostMap, lostText].map(hasNoSourceMap)).toEqual([false, false, false]);
  });

  describe('index maps', () => {
    const PART = JSON.stringify({ version: 3, sources: ['../src/part.ts'], mappings: 'AAAA;AACA' });
    const INDEX = JSON.stringify({ version: 3, sections: [{ offset: { line: 0, column: 0 }, url: 'part.js.map' }] });

    it('Section url fetched once: both positions map', async () => {
      const { locator: l, fetchText } = locator({ [`${B}.map`]: INDEX, 'http://app.test/assets/part.js.map': PART });
      expect(await l.locate(B, 0, 0)).toEqual({ file: { relative: 'src/part.ts' }, url: 'http://app.test/src/part.ts', line: 1, column: 1 });
      expect(await l.locate(B, 1, 0)).toEqual({ file: { relative: 'src/part.ts' }, url: 'http://app.test/src/part.ts', line: 2, column: 1 });
      expect(fetchText.mock.calls.filter(([url]) => url.endsWith('part.js.map'))).toHaveLength(1);
    });

    it('names the index map when a section url cannot be loaded', async () => {
      expect(await locator({ [`${B}.map`]: INDEX }).locator.locate(B, 0, 0)).toEqual({ error: 'Unsupported source map (index map)' });
    });
  });

  describe('response header', () => {
    const PLAIN = 'var a=1;\n  class UserCard { x = 1 }\n';

    it('SourceMap header: a script without a comment maps through the map its response names', async () => {
      const { locator: l, fetchScript } = locator({ [B]: PLAIN }, [B], { [B]: 'index.js.map' });
      expect(await l.locate(B, 1, 2)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: ORIGINAL, line: 12, column: 3 });
      await l.locate(B, 0, 0);
      await l.byName('user-card');
      expect(fetchScript).toHaveBeenCalledTimes(1);
    });

    it('fetches a script outside the resource list once for both its text and its header', async () => {
      const { locator: l, fetchScript } = locator({ [B]: PLAIN }, [], { [B]: 'index.js.map' });
      expect(await l.locate(B, 1, 2)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: ORIGINAL, line: 12, column: 3 });
      expect(fetchScript).toHaveBeenCalledTimes(1);
    });

    it('No request while a comment exists', async () => {
      const { locator: l, fetchScript } = locator();
      await l.locate(B, 1, 2);
      expect(fetchScript).not.toHaveBeenCalled();
    });
  });

  describe('inline scripts', () => {
    const DOC = 'http://app.test/';
    const INLINE_MAP = JSON.stringify({ version: 3, sources: ['src/inline-helper.ts'], mappings: 'AAAA;AACA;AACA' });
    const blank = (count: number) => '\n'.repeat(count);
    // The second block's <script> tag is on line 29, so its function starts on line 30 (0-based 29)
    const HTML = `<!DOCTYPE html>\n<script>var first = 1;</script>${blank(27)}<script>\nfunction inlineFailure() { throw new Error('x'); }\n//# sourceMappingURL=data:application/json;base64,${btoa(INLINE_MAP)}\n</script>\n<script src="/a.js"></script>\n`;

    it('Inline script block: found at its line in the HTML and mapped through the block map', async () => {
      const { locator: l } = locator({ [DOC]: HTML }, [B], {}, [DOC]);
      const position = await l.findFunction("function inlineFailure() { throw new Error('x'); }");
      expect(position).toEqual({ url: DOC, line: 29, column: 0 });
      expect(await l.locate(DOC, position!.line, position!.column)).toEqual({ file: { relative: 'src/inline-helper.ts' }, url: 'http://app.test/src/inline-helper.ts', line: 2, column: 1 });
    });

    it('lists the sources of inline maps by name', async () => {
      expect(await locator({ [DOC]: HTML }, [], {}, [DOC]).locator.byName('inline-helper')).toEqual([{ relative: 'src/inline-helper.ts' }]);
    });

    it('explains a document position outside every inline block, and a block without a map', async () => {
      const { locator: l, fetchScript } = locator({ [DOC]: HTML }, [], {}, [DOC]);
      expect(await l.locate(DOC, 0, 0)).toEqual({ error: NOT_FOUND });
      expect(await l.locate(DOC, 1, 10)).toEqual({ error: 'No source map for http://app.test/. Turn on source maps in your build to open the original file.' });
      expect(fetchScript).not.toHaveBeenCalled();
    });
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

  it('explains a missing map, an index map section that cannot be loaded, an unreadable map and an unmapped position', async () => {
    expect(await locator({ [B]: 'class X {}' }).locator.locate(B, 0, 0)).toEqual({ error: 'No source map for index.js. Turn on source maps in your build to open the original file.' });
    expect(await locator({ [`${B}.map`]: '{"version":3,"sections":[{"offset":{"line":0,"column":0},"url":"missing.js.map"}]}' }).locator.locate(B, 0, 0)).toEqual({ error: 'Unsupported source map (index map)' });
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

  it.each(['data:application/json;base64,%%%', 'http://[bad'])('keeps a broken map reference (%s) to its own script', async (reference) => {
    const A = 'http://app.test/assets/broken.js';
    const { locator: l } = locator({ [A]: `var x;\n//# sourceMappingURL=${reference}` }, [A, B]);
    expect(await l.byName('other')).toEqual([{ relative: 'src/other.ts' }]);
    expect(await l.locate(A, 0, 0)).toEqual({ error: expect.stringContaining('broken.js') });
    expect(await l.byName('user-card')).toHaveLength(2);
  });

  it('matches a component name against the sources of every map', async () => {
    const { locator: l } = locator();
    expect(await l.byName('other')).toEqual([{ relative: 'src/other.ts' }]);
    expect(await l.byName('user-card')).toEqual([{ relative: 'src/components/user-card.ts' }, { relative: 'src/pages/user-card.ts' }]);
    expect(await l.byName('nothing')).toEqual([]);
  });

  it('Null and percent sources: skips sources that are not strings and keeps paths that do not decode', async () => {
    const l = locator({ [`${B}.map`]: JSON.stringify({ version: 3, sources: [null, '../src/50%.ts', '../src/user-card.ts', '../src/user-card.html'], mappings: 'AAAA' }) }).locator;
    expect(await l.byName('user-card')).toEqual([{ relative: 'src/user-card.ts' }]);
    expect((await l.templateFor(null, 'user-card'))?.file).toEqual({ relative: 'src/user-card.html' });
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

  describe('Vite dev server after a reload', () => {
    // DevTools then lists /src/components/user-card.ts only as the source-mapped original, not as the served module
    const DEV = 'http://localhost:4193/src/components/user-card.ts';
    const DEV_MAP = JSON.stringify({ version: 3, sources: ['user-card.ts'], mappings: 'AAAA;EAWE' });
    const SERVED = `var a=1;\n  class UserCard { x = 1 }\n//# sourceMappingURL=data:application/json;base64,${btoa(DEV_MAP)}`;

    function devLocator(scripts: string[]) {
      const fetchScript = mock(async (url: string) => ({ text: url === DEV ? SERVED : null, sourceMap: null }));
      const files: Record<string, string> = { [B]: BUNDLE, [`${B}.map`]: MAP };
      const l = new SourceLocator({
        scripts: async () => scripts.map((url) => ({ url, content: async () => files[url] ?? null })),
        originals: async () => [DEV],
        fetchText: async (url: string) => files[url] ?? null,
        fetchScript,
      });
      return { l, fetchScript };
    }

    it('fetches the served module behind an original URL when no listed script has the code', async () => {
      const { l, fetchScript } = devLocator([]);
      const position = await l.findFunction('class UserCard { x = 1 }');
      expect(position).toEqual({ url: DEV, line: 1, column: 2 });
      expect(await l.locate(DEV, 1, 2)).toEqual({ file: { relative: 'src/components/user-card.ts' }, url: DEV, line: 12, column: 3 });
      expect(fetchScript).toHaveBeenCalledTimes(1);
    });

    it('keeps no HTML fallback page served for an original URL and fetches it once per look', async () => {
      const fetchScript = mock(async () => ({ text: '<!DOCTYPE html><html><body>app</body></html>', sourceMap: null }));
      const l = new SourceLocator({ scripts: async () => [], originals: async () => [DEV], fetchText: async () => null, fetchScript });
      expect(await l.findInKept('class UserCard { x = 1 }')).toBeNull();
      expect(await l.findInKept('class UserCard { x = 1 }')).toBeNull();
      expect(fetchScript).toHaveBeenCalledTimes(1);
      expect(await (l as unknown as { texts: Map<string, Promise<string | null>> }).texts.get(DEV)).toBeNull();
    });

    it('never fetches originals when a listed script has the code', async () => {
      const { l, fetchScript } = devLocator([B]);
      expect(await l.findFunction('class UserCard { x = 1 }')).toEqual({ url: B, line: 1, column: 2 });
      expect(fetchScript).not.toHaveBeenCalled();
    });
  });

  describe('a second look', () => {
    const DEV = 'http://localhost:4193/src/components/user-card.ts';
    const CODE = 'class UserCard { x = 1 }';
    const DEV_MAP = JSON.stringify({ version: 3, sources: ['user-card.ts'], mappings: 'AAAA;EAWE' });
    const served = (map = DEV_MAP) => `var a=1;\n  ${CODE}\n//# sourceMappingURL=data:application/json;base64,${btoa(map)}`;
    const PLACE = { file: { relative: 'src/components/user-card.ts' }, url: DEV, line: 12, column: 3 };

    /** Each read of the script gives the next text, the last one again and again */
    function changing(...texts: string[]) {
      const content = mock(async () => (texts.length > 1 ? texts.shift()! : texts[0]));
      const l = new SourceLocator({
        scripts: async () => [{ url: DEV, content }],
        fetchText: async () => null,
        fetchScript: async () => ({ text: null, sourceMap: null }),
      });
      return { l, content };
    }

    it.each([
      ['a text without the class', 'class UserCard { x: number = 1 }'],
      ['the text of the source, which holds the class and names no map', `\n\n${CODE}`],
      ['a map without the place', served(JSON.stringify({ version: 3, sources: ['user-card.ts'], mappings: 'AAAA' })).replace('var a=1;\n', 'var a=1;\n\n\n')],
    ])('finds the class when the first read gave %s', async (_name, first) => {
      const { l, content } = changing(first, served());
      const position = await l.findFunction(CODE);
      expect(position).toEqual({ url: DEV, line: 1, column: 2 });
      expect(await l.locate(position!.url, position!.line, position!.column)).toEqual(PLACE);
      expect(content).toHaveBeenCalledTimes(2);
    });

    it('reads the scripts once more for a class that is in none, and not again at the next click', async () => {
      const { l, content } = changing('var a=1;');
      expect(await l.findFunction(CODE)).toBeNull();
      expect(content).toHaveBeenCalledTimes(2);
      expect(await l.findFunction(CODE)).toBeNull();
      expect(content).toHaveBeenCalledTimes(2);
    });

    it('reads the scripts once more for a class without a source map, and not again at the next click', async () => {
      const { l, content } = changing(`var a=1;\n  ${CODE}`);
      const place = { url: DEV, line: 1, column: 2 };
      expect(await l.findFunction(CODE)).toEqual(place);
      expect(content).toHaveBeenCalledTimes(2);
      expect(await l.findFunction(CODE)).toEqual(place);
      expect(hasNoSourceMap(await l.locate(DEV, 1, 2))).toBe(true);
      expect(content).toHaveBeenCalledTimes(2);
    });

    it('comes again once after one more script', async () => {
      const urls = [DEV];
      const content = mock(async () => 'var a=1;');
      const l = new SourceLocator({ scripts: async () => urls.map((url) => ({ url, content })), fetchText: async () => null, fetchScript: async () => ({ text: null, sourceMap: null }) });
      await l.findFunction(CODE);
      await l.findFunction(CODE);
      expect(content).toHaveBeenCalledTimes(2);
      urls.push(B);
      await l.findFunction(CODE);
      // The new script with the kept ones, then both anew
      expect(content).toHaveBeenCalledTimes(5);
      await l.findFunction(CODE);
      expect(content).toHaveBeenCalledTimes(5);
    });

    it.each(['clear', 'lookAgain'] as const)('comes again after a reload (%s)', async (reload) => {
      const { l, content } = changing('var a=1;', 'var a=1;', 'var a=1;', served());
      await l.findFunction(CODE);
      l[reload]();
      if (reload === 'lookAgain') await l.findInKept('class Other {}');
      const before = content.mock.calls.length;
      await l.findFunction(CODE);
      expect(content.mock.calls.length - before).toBe(reload === 'clear' ? 2 : 1);
    });

    it('comes once for each class, also for one that a hot reload changed under the same address', async () => {
      const { l, content } = changing('var a=1;', 'var a=1;', served());
      expect(await l.findFunction('class UserCard { x = 0 }')).toBeNull();
      expect(await l.findFunction(CODE)).toEqual({ url: DEV, line: 1, column: 2 });
      expect(content).toHaveBeenCalledTimes(3);
    });

    it('is not remembered while the page still loads, or when the page reloads during it', async () => {
      let loaded = false;
      const texts = ['var a=1;', 'var a=1;', 'var a=1;', served()];
      let onRead = () => {};
      const content = mock(async () => { onRead(); return texts.length > 1 ? texts.shift()! : texts[0]; });
      const l = new SourceLocator({ scripts: async () => [{ url: DEV, content }], loaded: async () => loaded, fetchText: async () => null, fetchScript: async () => ({ text: null, sourceMap: null }) });
      expect(await l.findFunction(CODE)).toBeNull();
      loaded = true;
      onRead = () => { onRead = () => {}; l.clear(); };
      expect(await l.findFunction(CODE)).toBeNull();
      expect(content).toHaveBeenCalledTimes(3);
      expect(await l.findFunction(CODE)).toEqual({ url: DEV, line: 1, column: 2 });
    });

    it('is shared by two clicks at once', async () => {
      const { l, content } = changing('var a=1;', served());
      const position = { url: DEV, line: 1, column: 2 };
      expect(await Promise.all([l.findFunction(CODE), l.findFunction(CODE)])).toEqual([position, position]);
      expect(content).toHaveBeenCalledTimes(2);
    });

    it('does not happen for code that is found, for a place of a stack or for a look at the kept texts', async () => {
      const found = changing(served());
      await found.l.findFunction(CODE);
      await found.l.findFunction(CODE);
      expect(found.content).toHaveBeenCalledTimes(1);
      const missing = changing('var a=1;');
      expect(await missing.l.locate(DEV, 0, 0)).toHaveProperty('error');
      expect(await missing.l.locate(DEV, 4, 0)).toHaveProperty('error');
      expect(await missing.l.findInKept(CODE)).toBeNull();
      expect(missing.content).toHaveBeenCalledTimes(1);
    });
  });

  describe('sourcesMatching', () => {
    const withSources = (sources: string[]) => locator({ [`${B}.map`]: JSON.stringify({ version: 3, sources, mappings: 'AAAA' }) });

    it('Folder: names the script files under the path, folded like the name search', async () => {
      const { locator: l } = withSources(['../src/users/user-card.ts', '../src/users/UserList.ts', '../src/users/user-card.html', '../src/app.ts']);
      expect([...(await l.sourcesMatching('users/'))!]).toEqual(['usercard', 'userlist']);
    });

    it('Path text: ignores case and reads backslashes as slashes', async () => {
      const { locator: l } = withSources(['../src/Users/UserCard.ts', '../src/app.ts']);
      expect([...(await l.sourcesMatching('src\\users'))!]).toEqual(['usercard']);
    });

    it('Index file in a component folder: the folder name stands for index', async () => {
      const { locator: l } = withSources(['../src/components/user-card/index.ts', '../src/app.ts', '../index.ts']);
      expect([...(await l.sourcesMatching('components/'))!]).toEqual(['usercard']);
      expect([...(await l.sourcesMatching('index'))!]).toEqual(['usercard']);
    });

    it('Read once: a second search reuses the loaded maps', async () => {
      const { locator: l, fetchText } = withSources(['../src/users/user-card.ts']);
      await l.sourcesMatching('a');
      await l.sourcesMatching('ab');
      expect(fetchText).toHaveBeenCalledTimes(1);
    });

    it('No maps: null when no source map loads', async () => {
      const { locator: l } = locator({ [B]: 'var a=1;' });
      expect(await l.sourcesMatching('users')).toBeNull();
    });
  });
});
