import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import { importFresh } from './helpers';
import './setup';
import { ChromeTest } from './setup';
import type { EditorPrefs } from '@/shared/editor-link';

const site = { kind: 'site' as const, site: { url: 'http://localhost:4173/src/a.ts', line: 12, column: 3 } };
const prefs = (preset: EditorPrefs['preset'], template = ''): EditorPrefs => ({ root: 'C:\\dev\\app', preset, template });

describe('openLocated', () => {
  let host: any;
  let openLocated: typeof import('@/sidebar/editor-open').openLocated;
  let locate: ReturnType<typeof mock>;
  let open: ReturnType<typeof spyOn>;
  let external: ReturnType<typeof mock>;
  const run = (located: any, p: EditorPrefs) => openLocated(located, p, external);
  let fetchMock: ReturnType<typeof mock>;
  let writeText: ReturnType<typeof mock>;
  const realFetch = globalThis.fetch;

  beforeEach(async () => {
    ChromeTest.reset();
    const { SidebarDebugHost } = await importFresh('@/sidebar/sidebar-debug-host');
    host = new SidebarDebugHost();
    ({ openLocated } = await importFresh('@/sidebar/editor-open'));
    locate = mock(async () => ({ file: { absolute: 'C:/dev/app/src/a.ts' }, line: 12, column: 3 }));
    host.locator = { locate };
    open = spyOn(window, 'open').mockImplementation(() => ({}) as Window);
    external = mock(async () => true);
    fetchMock = mock(async () => new Response(''));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    writeText = mock(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
    globalThis.fetch = realFetch;
  });

  it('asks the JetBrains built-in server to open the file at the line and column', async () => {
    expect(await run(await host.locateForEditor(site), prefs('jetbrains'))).toEqual({ ok: true, message: 'Opened src/a.ts:12 in your JetBrains IDE' });
    expect(locate.mock.calls).toEqual([['http://localhost:4173/src/a.ts', 11, 2]]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain('http://localhost:63342/api/file/C:/dev/app/src/a.ts:12:3');
    expect(open).not.toHaveBeenCalled();
  });

  it.each([
    ['vscode', 'VS Code', 'vscode://file/C:/dev/app/src/a.ts:12:3'],
    ['cursor', 'Cursor', 'cursor://file/C:/dev/app/src/a.ts:12:3'],
    ['windsurf', 'Windsurf', 'windsurf://file/C:/dev/app/src/a.ts:12:3'],
    ['zed', 'Zed', 'zed://file/C:/dev/app/src/a.ts:12:3'],
  ] as const)('sends the %s URL and says it was sent, since Chrome gives no answer for an external protocol', async (preset, name, url) => {
    expect(await run(await host.locateForEditor(site), prefs(preset))).toEqual({ ok: true, message: `Sent src/a.ts:12 to ${name}. If nothing opens, check that ${name} is installed.` });
    expect(external.mock.calls).toEqual([[url]]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fills a custom template with the relative path', async () => {
    expect(await run(await host.locateForEditor(site), prefs('custom', 'myeditor://open?file={relativePath}&line={line}'))).toEqual({ ok: true, message: 'Sent src/a.ts:12 to your editor. If nothing opens, check that your editor is installed.' });
    expect(external.mock.calls).toEqual([['myeditor://open?file=src/a.ts&line=12']]);
  });

  it('copies the path when the editor cannot be reached', async () => {
    external.mockImplementation(async () => false);
    expect(await run(await host.locateForEditor(site), prefs('zed'))).toEqual({ ok: false, file: 'a.ts', message: 'Your editor did not answer. The path is copied.' });
    expect(writeText.mock.calls).toEqual([['C:/dev/app/src/a.ts:12:3']]);
  });

  describe('JetBrains answers', () => {
    const FILE = 'http://localhost:63342/api/file/C:/dev/app/src/a.ts:12:3';
    const answers = new Map<string, () => Response>();
    const about = (port: number, productName: string) => answers.set(`http://localhost:${port}/api/about`, () => new Response(JSON.stringify({ productName })));

    beforeEach(() => {
      answers.clear();
      fetchMock.mockImplementation(async (url: string) => {
        const reply = answers.get(url);
        if (!reply) throw new TypeError('Failed to fetch');
        return reply();
      });
    });

    it('names the IDE that opened the file', async () => {
      about(63342, 'WebStorm');
      answers.set(FILE, () => new Response(''));
      expect(await run(await host.locateForEditor(site), prefs('jetbrains'))).toEqual({ ok: true, message: 'Opened src/a.ts:12 in WebStorm' });
    });

    it('hands a jetbrains:// link to the inspected-tab opener when the IDE answers /api/about but has no file service, and copies the path', async () => {
      about(63342, 'WebStorm');
      answers.set(FILE, () => new Response('', { status: 404 }));
      expect(await run(await host.locateForEditor(site), prefs('jetbrains'))).toEqual({ ok: true, message: 'WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link for the project "app". If it does not open, set the project root in Settings to the folder WebStorm has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied.' });
      expect(external.mock.calls).toEqual([['jetbrains://web-storm/navigate/reference?project=app&path=src/a.ts:11:2']]);
      expect(writeText.mock.calls).toEqual([['C:/dev/app/src/a.ts:12:3']]);
      expect(fetchMock.mock.calls.find(([url]) => url === FILE)![1]).toMatchObject({ referrerPolicy: 'no-referrer', credentials: 'omit' });
    });

    it('says your JetBrains IDE and names the plugin when the jetbrains:// link cannot be opened', async () => {
      answers.set('http://localhost:63342/api/about', () => new Response('{}'));
      answers.set(FILE, () => new Response('', { status: 403 }));
      external.mockImplementation(async () => false);
      locate.mockImplementation(async () => ({ file: { absolute: 'C:/dev/AureliaDevTools/e2e/fixtures/aurelia-app/src/a.ts' }, line: 12, column: 3 }));
      answers.set('http://localhost:63342/api/file/C:/dev/AureliaDevTools/e2e/fixtures/aurelia-app/src/a.ts:12:3', () => new Response('', { status: 403 }));
      const detected = { ...prefs('jetbrains'), root: 'C:/dev/AureliaDevTools/e2e/fixtures/aurelia-app' };
      const { message, ok } = await run(await host.locateForEditor(site), detected);
      expect({ message, ok }).toEqual({ ok: false, message: 'Your JetBrains IDE has no open-file service for the browser and the jetbrains:// link for the project "aurelia-app" could not be opened. Set the project root in Settings to the folder your JetBrains IDE has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins). The path is copied.' });
      expect(external.mock.calls).toEqual([['jetbrains://idea/navigate/reference?project=aurelia-app&path=src/a.ts:11:2']]);
      expect(message).not.toContain('could not find');
    });

    it('does not use the jetbrains:// link when the file opens directly', async () => {
      about(63342, 'WebStorm');
      answers.set(FILE, () => new Response(''));
      expect((await run(await host.locateForEditor(site), prefs('jetbrains'))).message).toStartWith('Opened');
      expect(external).not.toHaveBeenCalled();
    });

    it('names the setting when /api/about is refused too', async () => {
      answers.set('http://localhost:63342/api/about', () => new Response('', { status: 404 }));
      answers.set(FILE, () => new Response('', { status: 404 }));
      expect((await run(await host.locateForEditor(site), prefs('jetbrains'))).message).toBe('Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied.');
    });

    it('asks the IDE on the chosen port', async () => {
      about(63343, 'RustRover');
      answers.set('http://localhost:63343/api/file/C:/dev/app/src/a.ts:12:3', () => new Response(''));
      expect(await run(await host.locateForEditor(site), { ...prefs('jetbrains'), port: 63343 })).toEqual({ ok: true, message: 'Opened src/a.ts:12 in RustRover' });
    });

    it('names the IDEs on the other ports when nothing answers on the port', async () => {
      about(63344, 'RustRover');
      expect((await run(await host.locateForEditor(site), { ...prefs('jetbrains'), port: 63343 })).message).toBe('No JetBrains IDE answers on port 63343. Start the IDE, or choose another IDE in Settings. The path is copied. RustRover answers on port 63344.');
      expect(fetchMock.mock.calls.filter(([url]) => url === 'http://localhost:63343/api/about')).toHaveLength(1);
      answers.clear();
      about(63343, 'RustRover');
      expect((await run(await host.locateForEditor(site), prefs('jetbrains'))).message).toBe('No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied. RustRover answers on port 63343.');
    });

    it('names at most three other IDEs', async () => {
      for (const port of [63343, 63344, 63345, 63346]) about(port, `IDE ${port}`);
      expect((await run(await host.locateForEditor(site), prefs('jetbrains'))).message).toBe('No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied. IDE 63343 answers on port 63343. IDE 63344 answers on port 63344. IDE 63345 answers on port 63345.');
    });

    it('gives the status of another http editor', async () => {
      answers.set('http://localhost:9000/open?f=src/a.ts', () => new Response('', { status: 500 }));
      expect((await run(await host.locateForEditor(site), prefs('custom', 'http://localhost:9000/open?f={relativePath}'))).message).toBe('Your editor answered 500 and did not open the file. The path is copied.');
      expect((await run(await host.locateForEditor(site), prefs('custom', 'http://localhost:9001/open?f={relativePath}'))).message).toBe('Your editor did not answer. The path is copied.');
    });

    it('leaves out the copy sentence when copying fails', async () => {
      writeText.mockImplementation(async () => { throw new Error('denied'); });
      expect(await run(await host.locateForEditor(site), prefs('jetbrains'))).toEqual({ ok: false, file: 'a.ts', message: 'No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings.' });
    });
  });

  describe('Vite dev server', () => {
    const BASE = 'http://localhost:5173/';
    const vite = (root = ''): EditorPrefs => ({ root, preset: 'vite', template: '' });
    const send = (file: any, p = vite(), base: string | null = BASE) => openLocated({ file, line: 3, column: 5 }, p, external, base);
    const asked = () => fetchMock.mock.calls.map(([url]) => url);
    const fileOf = (url: string) => new URL(url).searchParams.get('file');

    it('sends the file with line and column and says that it was sent', async () => {
      expect(await send({ relative: 'src/my page/counter.ts' })).toEqual({ ok: true, message: 'Sent counter.ts:3 to the dev server. Nothing opened? Settings > Editor' });
      expect(asked()).toEqual(['http://localhost:5173/__open-in-editor?file=src%2Fmy%20page%2Fcounter.ts%3A3%3A5']);
      expect(fileOf(asked()[0])).toBe('src/my page/counter.ts:3:5');
      expect(external).not.toHaveBeenCalled();
      expect(writeText).not.toHaveBeenCalled();
    });

    it('stands below the base of Vite, which is no folder of the project', async () => {
      await send({ relative: 'my app/src/a.ts' }, vite(), 'http://localhost:5173/my%20app/');
      await send({ relative: 'my app/@fs/C:/repo/lib/b.ts' }, vite(), 'http://localhost:5173/my%20app/');
      expect(asked().map((url) => url.split('?')[0])).toEqual(Array(2).fill('http://localhost:5173/my%20app/__open-in-editor'));
      expect(asked().map(fileOf)).toEqual(['src/a.ts:3:5', 'C:/repo/lib/b.ts:3:5']);
    });

    it('sends an absolute path with a project folder, and nothing outside it', async () => {
      await send({ relative: 'src/a.ts' }, vite('C:\\dev\\app'));
      expect(fileOf(asked()[0])).toBe('C:/dev/app/src/a.ts:3:5');
      expect(await send({ absolute: 'C:/other/b.ts' }, vite('C:/dev/app'))).toEqual({ ok: false, file: 'b.ts', message: 'The file C:/other/b.ts is outside the project folder C:/dev/app. Check the project root in Settings.' });
      expect(asked()).toHaveLength(1);
    });

    it.each([
      ['another status', async () => new Response('', { status: 404 }), 'The dev server answered 404 and did not open the file. The path is copied.'],
      ['a page', async () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }), 'The dev server answered with a page and did not open the file. The path is copied.'],
      ['no answer', async () => { throw new TypeError('Failed to fetch'); }, 'The dev server did not answer. The path is copied.'],
    ])('fails with %s', async (_name, answer, message) => {
      fetchMock.mockImplementation(answer);
      expect(await send({ relative: 'src/a.ts' })).toEqual({ ok: false, file: 'a.ts', message });
      expect(writeText.mock.calls).toEqual([['src/a.ts:3:5']]);
    });

    it('asks nobody on a page without Vite or on another site', async () => {
      expect(await send({ relative: 'src/a.ts' }, vite(), null)).toEqual({ ok: false, file: 'a.ts', message: 'This page does not come from a Vite dev server.' });
      expect(await send({ relative: 'src/a.ts' }, vite(), 'https://app.example.com/')).toEqual({ ok: false, file: 'a.ts', message: 'The extension can ask a Vite dev server only on http://localhost and http://127.0.0.1.' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('offers same-named files by the path the dev server knows', async () => {
      const { choices } = await openLocated({ error: 'Several files are named a. Pick one:', choices: [{ relative: 'app/src/a.ts' }] }, vite(), external, 'http://localhost:5173/app/');
      expect(choices).toEqual([{ path: 'src/a.ts', absolute: 'src/a.ts' }]);
    });
  });

  it('never opens a file outside the project root', async () => {
    locate.mockImplementation(async () => ({ file: { absolute: 'C:/other/b.ts' }, line: 1, column: 1 }));
    expect(await run(await host.locateForEditor(site), prefs('vscode'))).toEqual({ ok: false, file: 'b.ts', message: 'The file C:/other/b.ts is outside the project folder C:\\dev\\app. Check the project root in Settings.' });
    expect(open).not.toHaveBeenCalled();
  });

  it('opens a service class from its function text, with no name fallback', async () => {
    ChromeTest.setEvalImplementation((expression, callback) => callback(expression.includes('getServiceSource("root:0", "ScopedCounter")') ? { text: 'class ScopedCounter {}' } : false));
    const findFunction = mock(async (_text: string): Promise<unknown> => ({ url: 'http://localhost:4173/src/services.ts', line: 4, column: 0 }));
    const byName = mock(async () => []);
    host.locator = { locate, findFunction, byName };
    expect(await run(await host.locateForEditor({ kind: 'service', containerId: 'root:0', name: 'ScopedCounter' }), prefs('vscode'))).toMatchObject({ ok: true });
    expect(findFunction.mock.calls).toEqual([['class ScopedCounter {}']]);
    expect(locate.mock.calls).toEqual([['http://localhost:4173/src/services.ts', 4, 0]]);
    findFunction.mockImplementation(async () => null);
    expect(await run(await host.locateForEditor({ kind: 'service', containerId: 'root:0', name: 'ScopedCounter' }), prefs('vscode'))).toMatchObject({ ok: false });
    expect(byName).not.toHaveBeenCalled();
    ChromeTest.setEvalImplementation((_expression, callback) => callback({ error: 'no-class' }));
    expect(await run(await host.locateForEditor({ kind: 'service', containerId: 'root:0', name: 'AppConfig' }), prefs('vscode'))).toEqual({ ok: false, message: 'AppConfig is registered as a value, so there is no class to open.' });
  });

  it('opens a resource class and a leaked component class from their function text', async () => {
    ChromeTest.setEvalImplementation((expression, callback) => callback(expression.includes('getResourceSource("element:user-card@root:0")') ? { text: 'class UserCard {}' } : expression.includes('getLeakSource("leaky-panel")') ? { text: 'class LeakyPanel {}' } : false));
    const findFunction = mock(async (_text: string): Promise<unknown> => ({ url: 'http://localhost:4173/src/a.ts', line: 1, column: 0 }));
    host.locator = { locate, findFunction, byName: mock(async () => []) };
    expect(await run(await host.locateForEditor({ kind: 'resource', key: 'element:user-card@root:0', name: 'user-card' }), prefs('vscode'))).toMatchObject({ ok: true });
    expect(await run(await host.locateForEditor({ kind: 'leak', name: 'leaky-panel' }), prefs('vscode'))).toMatchObject({ ok: true });
    expect(findFunction.mock.calls).toEqual([['class UserCard {}'], ['class LeakyPanel {}']]);
  });

  it('looks for a template in the kept scripts only, because each selection asks for it', async () => {
    ChromeTest.setEvalImplementation((_expression, callback) => callback({ text: 'class UserCard {}' }));
    const findFunction = mock(async () => null);
    const findInKept = mock(async () => null);
    host.locator = { findFunction, findInKept, byName: async () => [], templateFor: async () => null };
    expect(await host.findTemplate('aui-4', 'user-card')).toBeNull();
    expect(findInKept.mock.calls).toEqual([['class UserCard {}']] as never);
    expect(findFunction).not.toHaveBeenCalled();
  });

  it('passes the locator error through', async () => {
    locate.mockImplementation(async () => ({ error: 'No source map for a.js. Turn on source maps in your build to open the original file.' }));
    expect(await run(await host.locateForEditor(site), prefs('zed'))).toEqual({ ok: false, message: 'No source map for a.js. Turn on source maps in your build to open the original file.' });
  });
});
