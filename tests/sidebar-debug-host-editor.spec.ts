import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import { importFresh } from './helpers';
import './setup';
import { ChromeTest } from './setup';
import type { EditorPrefs } from '@/shared/editor-link';

const site = { kind: 'site' as const, site: { url: 'http://localhost:4173/src/a.ts', line: 12, column: 3 } };
const prefs = (preset: EditorPrefs['preset'], template = ''): EditorPrefs => ({ root: 'C:\\dev\\app', preset, template });

describe('SidebarDebugHost.openInEditor', () => {
  let host: any;
  let locate: ReturnType<typeof mock>;
  let open: ReturnType<typeof spyOn>;
  let fetchMock: ReturnType<typeof mock>;
  let writeText: ReturnType<typeof mock>;
  const realFetch = globalThis.fetch;

  beforeEach(async () => {
    ChromeTest.reset();
    const { SidebarDebugHost } = await importFresh('@/sidebar/sidebar-debug-host');
    host = new SidebarDebugHost();
    locate = mock(async () => ({ file: { absolute: 'C:/dev/app/src/a.ts' }, line: 12, column: 3 }));
    host.locator = { locate };
    open = spyOn(window, 'open').mockImplementation(() => ({}) as Window);
    fetchMock = mock(async () => new Response(''));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    writeText = mock(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    open.mockRestore();
    globalThis.fetch = realFetch;
  });

  it('asks the JetBrains built-in server to open the file at the line and column', async () => {
    expect(await host.openInEditor(site, prefs('jetbrains'))).toEqual({ ok: true, message: 'Opened src/a.ts:12 in JetBrains IDEs' });
    expect(locate.mock.calls).toEqual([['http://localhost:4173/src/a.ts', 11, 2]]);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:63342/api/file/C:/dev/app/src/a.ts:12:3');
    expect(open).not.toHaveBeenCalled();
  });

  it.each([
    ['vscode', 'VS Code', 'vscode://file/C:/dev/app/src/a.ts:12:3'],
    ['zed', 'Zed', 'zed://file/C:/dev/app/src/a.ts:12:3'],
  ] as const)('opens the %s URL', async (preset, name, url) => {
    expect(await host.openInEditor(site, prefs(preset))).toEqual({ ok: true, message: `Opened src/a.ts:12 in ${name}` });
    expect(open.mock.calls).toEqual([[url, '_blank']]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fills a custom template with the relative path', async () => {
    expect(await host.openInEditor(site, prefs('custom', 'myeditor://open?file={relativePath}&line={line}'))).toEqual({ ok: true, message: 'Opened src/a.ts:12 in your editor' });
    expect(open.mock.calls[0][0]).toBe('myeditor://open?file=src/a.ts&line=12');
  });

  it('copies the path when the editor cannot be reached', async () => {
    open.mockImplementation(() => null);
    expect(await host.openInEditor(site, prefs('zed'))).toEqual({ ok: true, message: 'Copied src/a.ts:12. Open it in your editor.' });
    expect(writeText.mock.calls).toEqual([['C:/dev/app/src/a.ts:12:3']]);
  });

  it('reports a failure when neither opening nor copying works', async () => {
    fetchMock.mockImplementation(async () => { throw new TypeError('offline'); });
    writeText.mockImplementation(async () => { throw new Error('denied'); });
    expect(await host.openInEditor(site, prefs('jetbrains'))).toEqual({ ok: false, message: 'Could not open src/a.ts:12' });
  });

  it('never opens a file outside the project root', async () => {
    locate.mockImplementation(async () => ({ file: { absolute: 'C:/other/b.ts' }, line: 1, column: 1 }));
    expect(await host.openInEditor(site, prefs('vscode'))).toEqual({ ok: false, message: 'The file C:/other/b.ts is outside the project folder C:\\dev\\app. Check the project root in Settings.' });
    expect(open).not.toHaveBeenCalled();
  });

  it('opens a service class from its function text, with no name fallback', async () => {
    ChromeTest.setEvalImplementation((expression, callback) => callback(expression.includes('getServiceSource("root:0", "ScopedCounter")') ? { text: 'class ScopedCounter {}' } : false));
    const findFunction = mock(async (_text: string): Promise<unknown> => ({ url: 'http://localhost:4173/src/services.ts', line: 4, column: 0 }));
    const byName = mock(async () => []);
    host.locator = { locate, findFunction, byName };
    expect(await host.openInEditor({ kind: 'service', containerId: 'root:0', name: 'ScopedCounter' }, prefs('vscode'))).toMatchObject({ ok: true });
    expect(findFunction.mock.calls).toEqual([['class ScopedCounter {}']]);
    expect(locate.mock.calls).toEqual([['http://localhost:4173/src/services.ts', 4, 0]]);
    findFunction.mockImplementation(async () => null);
    expect(await host.openInEditor({ kind: 'service', containerId: 'root:0', name: 'ScopedCounter' }, prefs('vscode'))).toMatchObject({ ok: false });
    expect(byName).not.toHaveBeenCalled();
    ChromeTest.setEvalImplementation((_expression, callback) => callback({ error: 'no-class' }));
    expect(await host.openInEditor({ kind: 'service', containerId: 'root:0', name: 'AppConfig' }, prefs('vscode'))).toEqual({ ok: false, message: 'AppConfig is registered as a value, so there is no class to open.' });
  });

  it('passes the locator error through', async () => {
    locate.mockImplementation(async () => ({ error: 'No source map for a.js. Turn on source maps in your build to open the original file.' }));
    expect(await host.openInEditor(site, prefs('zed'))).toEqual({ ok: false, message: 'No source map for a.js. Turn on source maps in your build to open the original file.' });
  });
});
