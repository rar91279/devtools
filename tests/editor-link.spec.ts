import { describe, it, expect, spyOn } from 'bun:test';
import { DEFAULT_EDITOR, editorInUse, editorTemplate, editorUrl, fetchScript, isValidTemplate, jetbrainsNavigateUrl, missingSetting, nameMatches, parseEditorPrefs, projectFile, sourcePath } from '@/shared/editor-link';

const MAP = 'http://localhost:4173/assets/index-abc.js.map';

describe('sourcePath', () => {
  it('turns Vite map-relative sources into project paths', () => {
    expect(sourcePath('../../src/components/user-card.ts', '', MAP)).toEqual({ relative: 'src/components/user-card.ts' });
    expect(sourcePath('user-card.ts', 'src/components', 'http://x/assets/a.js.map')).toEqual({ relative: 'assets/src/components/user-card.ts' });
    expect(sourcePath('../src/my%20file.ts', '', MAP)).toEqual({ relative: 'src/my file.ts' });
  });

  it('keeps a path with a raw percent sign as it is', () => {
    expect(sourcePath('../src/50%.ts', '', MAP)).toEqual({ relative: 'src/50%.ts' });
  });

  it('strips webpack prefixes and module queries', () => {
    expect(sourcePath('webpack://app/./src/pages/report-page.js?1aa1', '', MAP)).toEqual({ relative: 'src/pages/report-page.js' });
    expect(sourcePath('webpack:///./src/main.js', '', MAP)).toEqual({ relative: 'src/main.js' });
    expect(sourcePath('webpack:///src/main.js', '', MAP)).toEqual({ relative: 'src/main.js' });
  });

  it('keeps absolute paths from /@fs/, file: and drive letters', () => {
    expect(sourcePath('/@fs/C:/dev/app/src/a.ts', '', MAP)).toEqual({ absolute: 'C:/dev/app/src/a.ts' });
    expect(sourcePath('/@fs/home/me/app/src/a.ts', '', MAP)).toEqual({ absolute: '/home/me/app/src/a.ts' });
    expect(sourcePath('file:///C:/dev/app/src/a.ts', '', MAP)).toEqual({ absolute: 'C:/dev/app/src/a.ts' });
    expect(sourcePath('file:///home/me/app/a.ts', '', MAP)).toEqual({ absolute: '/home/me/app/a.ts' });
    expect(sourcePath('C:\\dev\\app\\src\\a.ts', '', MAP)).toEqual({ absolute: 'C:/dev/app/src/a.ts' });
  });
});

describe('projectFile', () => {
  it('joins relative paths with a Windows root written with backslashes', () => {
    expect(projectFile('C:\\dev\\my-app\\', { relative: 'src/a.ts' })).toEqual({ absolute: 'C:/dev/my-app/src/a.ts', relative: 'src/a.ts' });
  });

  it('resolves dot segments and rejects escapes', () => {
    expect(projectFile('/home/me/app', { relative: './src/../lib/a.ts' })).toEqual({ absolute: '/home/me/app/lib/a.ts', relative: 'lib/a.ts' });
    expect(projectFile('C:/dev/app', { relative: '../../../secret.txt' })).toBeNull();
    expect(projectFile('C:/dev/app', { relative: '../app-other/a.ts' })).toBeNull();
  });

  it('accepts absolute paths inside the root, comparing drive paths without case', () => {
    expect(projectFile('c:\\Dev\\App', { absolute: 'C:/dev/app/src/a.ts' })).toEqual({ absolute: 'C:/dev/app/src/a.ts', relative: 'src/a.ts' });
    expect(projectFile('/home/me/app', { absolute: '/home/me/App/a.ts' })).toBeNull();
    expect(projectFile('C:/dev/app', { absolute: 'D:/dev/app/a.ts' })).toBeNull();
  });

  it('needs a root', () => {
    expect(projectFile('  ', { relative: 'src/a.ts' })).toBeNull();
  });
});

describe('editorUrl', () => {
  const file = { absolute: 'C:/dev/my app/src/a#b.ts', relative: 'src/a#b.ts' };

  it('encodes path segments for http templates only', () => {
    expect(editorUrl('http://localhost:63342/api/file/{path}:{line}:{column}', file, 12, 3)).toBe('http://localhost:63342/api/file/C:/dev/my%20app/src/a%23b.ts:12:3');
    expect(editorUrl('http://e.test/open?file={relativePath}&line={line}', file, 12, 3)).toBe('http://e.test/open?file=src/a%23b.ts&line=12');
    expect(editorUrl('vscode://file/{path}:{line}:{column}', file, 12, 3)).toBe('vscode://file/C:/dev/my app/src/a#b.ts:12:3');
  });

  it('does not double the slash before a POSIX path in custom schemes', () => {
    expect(editorUrl('vscode://file/{path}:{line}', { absolute: '/home/me/a.ts', relative: 'a.ts' }, 1, 1)).toBe('vscode://file/home/me/a.ts:1');
  });
});

describe('jetbrainsNavigateUrl', () => {
  it('names the project by the root folder and gives a 0-based line and column after the relative path', () => {
    expect(jetbrainsNavigateUrl('WebStorm', 'C:\\dev\\WebstormProjects\\AureliaDevTools\\', 'e2e/fixtures/aurelia-app/src/components/counter.ts', 12, 3))
      .toBe('jetbrains://web-storm/navigate/reference?project=AureliaDevTools&path=e2e/fixtures/aurelia-app/src/components/counter.ts:11:2');
  });

  it('encodes spaces and # in the project name and path', () => {
    expect(jetbrainsNavigateUrl('PhpStorm', '/home/me/my app', 'src/a#b c.ts', 1, 1)).toBe('jetbrains://php-storm/navigate/reference?project=my%20app&path=src/a%23b%20c.ts:0:0');
  });

  it.each([
    ['IntelliJ IDEA', 'idea'], ['PyCharm', 'pycharm'], ['RubyMine', 'rubymine'], ['Rider', 'rd'], ['GoLand', 'goland'], ['DataGrip', 'dbe'], ['CLion', 'clion'], ['RustRover', 'idea'], [null, 'idea'],
  ] as const)('uses the tool host of %s', (product, tool) => {
    expect(jetbrainsNavigateUrl(product, 'C:/p', 'a.ts', 1, 1).startsWith(`jetbrains://${tool}/navigate/reference?`)).toBe(true);
  });
});

describe('editor prefs', () => {
  it('counts the chosen editor, else Vite on a local page it serves and JetBrains IDEs anywhere else', () => {
    const preset = (chosen: boolean, viteBase: string | null) => editorInUse({ root: '', preset: chosen ? 'zed' : 'jetbrains', template: '' }, chosen, viteBase).preset;
    expect(['http://localhost:5173/', 'http://127.0.0.1:5173/app/', 'https://localhost:5173/', 'http://app.localhost:5173/', null].map((base) => preset(false, base))).toEqual(['vite', 'vite', 'jetbrains', 'jetbrains', 'jetbrains']);
    expect(preset(true, 'http://localhost:5173/')).toBe('zed');
  });

  it('names the setting that is missing; Vite needs none', () => {
    const missing = (preset: 'vite' | 'jetbrains' | 'custom', root: string) => missingSetting({ root: '', preset, template: '' }, root);
    expect([missing('vite', ''), missing('jetbrains', ''), missing('jetbrains', 'C:/a'), missing('custom', 'C:/a')]).toEqual([null, 'root', null, 'template']);
  });

  it('defaults to JetBrains with no root', () => {
    expect(parseEditorPrefs('{"preset":"vite"}')?.preset).toBe('vite');
    expect(DEFAULT_EDITOR).toEqual({ root: '', preset: 'jetbrains', template: '' });
    expect(parseEditorPrefs('nope')).toBeUndefined();
    expect(parseEditorPrefs('{"root":"C:/x","preset":"bogus","template":5}')).toEqual({ root: 'C:/x', preset: 'jetbrains', template: '' });
    expect(parseEditorPrefs('{"root":"C:/x","preset":"custom","template":"x://{path}"}')).toEqual({ root: 'C:/x', preset: 'custom', template: 'x://{path}' });
  });

  it('picks the preset template or the custom one', () => {
    expect(editorTemplate({ root: '', preset: 'vscode', template: 'ignored' })).toBe('vscode://file/{path}:{line}:{column}');
    expect(editorTemplate({ root: '', preset: 'jetbrains', template: '' })).toBe('http://localhost:63342/api/file/{path}:{line}:{column}');
    expect(editorTemplate({ root: '', preset: 'custom', template: 'x://{relativePath}' })).toBe('x://{relativePath}');
  });

  it('puts the chosen JetBrains port into the JetBrains URL only', () => {
    const file = { absolute: 'C:/dev/app/src/a.ts', relative: 'src/a.ts' };
    expect(editorUrl(editorTemplate({ root: '', preset: 'jetbrains', template: '', port: 63343 }), file, 1, 1)).toBe('http://localhost:63343/api/file/C:/dev/app/src/a.ts:1:1');
    expect(editorTemplate({ root: '', preset: 'custom', template: 'http://localhost:63342/api/file/{path}', port: 63343 })).toBe('http://localhost:63342/api/file/{path}');
  });

  it('keeps a stored port only from 63342 to 63352', () => {
    expect(parseEditorPrefs('{"root":"","preset":"jetbrains","template":"","port":63352}')?.port).toBe(63352);
    for (const port of [63341, 63353, '63343', 63343.5]) expect(parseEditorPrefs(JSON.stringify({ root: '', preset: 'jetbrains', template: '', port }))?.port).toBeUndefined();
  });

  it('keeps a stored IDE name only as a string', () => {
    expect(parseEditorPrefs('{"root":"","preset":"jetbrains","template":"","port":63343,"product":"RustRover"}')?.product).toBe('RustRover');
    expect(parseEditorPrefs('{"root":"","preset":"jetbrains","template":"","port":63343,"product":5}')?.product).toBeUndefined();
  });

  it('needs {path} or {relativePath} in a template', () => {
    expect(isValidTemplate('myeditor://open')).toBe(false);
    expect(isValidTemplate('myeditor://open?f={path}')).toBe(true);
    expect(isValidTemplate('myeditor://open?f={relativePath}')).toBe(true);
  });
});

describe('nameMatches', () => {
  it('matches element and class names against source basenames', () => {
    expect(nameMatches('src/components/user-card.ts', 'user-card')).toBe(true);
    expect(nameMatches('src/components/UserCard.js?x=1', 'user-card')).toBe(true);
    expect(nameMatches('src/components/user-card.$au.ts', 'user-card')).toBe(false);
    expect(nameMatches('src/components/user-cards.ts', 'user-card')).toBe(false);
  });
});

describe('fetchScript', () => {
  const answer = (headers: Record<string, string>, status = 200) => spyOn(globalThis, 'fetch').mockResolvedValue(new Response('var a;', { status, headers }));

  it('SourceMap header: gives the text and the header', async () => {
    const fetch = answer({ SourceMap: 'app.js.map', 'X-SourceMap': 'old.js.map' });
    expect(await fetchScript('http://app.test/app.js')).toEqual({ text: 'var a;', sourceMap: 'app.js.map' });
    fetch.mockRestore();
  });

  it('X-SourceMap header: read when SourceMap is absent', async () => {
    const fetch = answer({ 'X-SourceMap': 'app.js.map' });
    expect(await fetchScript('http://app.test/app.js')).toEqual({ text: 'var a;', sourceMap: 'app.js.map' });
    fetch.mockRestore();
  });

  it('gives nothing for a failed or refused request', async () => {
    const fetch = answer({ SourceMap: 'app.js.map' }, 404);
    expect(await fetchScript('http://app.test/app.js')).toEqual({ text: null, sourceMap: null });
    fetch.mockRejectedValue(new TypeError('offline'));
    expect(await fetchScript('http://app.test/app.js')).toEqual({ text: null, sourceMap: null });
    fetch.mockRestore();
  });

  it('gives nothing for an HTML page a single-page-app server sends for an unknown path', async () => {
    const fetch = answer({ 'Content-Type': 'text/html; charset=utf-8' });
    expect(await fetchScript('http://app.test/src/components/broken-widget.ts')).toEqual({ text: null, sourceMap: null });
    fetch.mockRestore();
  });
});
