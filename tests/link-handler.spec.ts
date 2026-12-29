import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import './setup';
import { createLinkHandler, type LinkHandlerDeps } from '@/devtools/link-handler';
import type { EditorPrefs } from '@/shared/editor-link';
import type { Located } from '@/sidebar/source-locator';
import { openLocated } from '@/sidebar/editor-open';

const ROOT = 'C:/dev/app';
const JETBRAINS: EditorPrefs = { root: ROOT, preset: 'jetbrains', template: '' };
const NO_MAP: Located = { error: 'No source map for x.js. Turn on source maps in your build to open the original file.' };

function setup(overrides: Partial<LinkHandlerDeps> = {}) {
  const deps = {
    prefs: mock(() => JETBRAINS),
    hasChoice: mock(() => true),
    viteBase: mock(async () => null as string | null),
    detectRoot: mock(async () => null as string | null),
    locate: mock(async (): Promise<Located> => NO_MAP),
    inspectedOrigin: mock(async () => 'http://localhost:4173' as string | null),
    openExternal: mock(async () => true),
    openResource: mock(async () => true),
    ...overrides,
  };
  return { deps, handle: createLinkHandler(deps) };
}

describe('DevTools link handler', () => {
  let fetchSpy: ReturnType<typeof spyOn>;

  beforeEach(() => {
    fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(''));
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  const fetched = () => fetchSpy.mock.calls.map(([url]) => String(url));

  it('opens a mapped bundle position at the original file', async () => {
    const { deps, handle } = setup({ locate: mock(async (): Promise<Located> => ({ file: { relative: 'src/app.ts' }, line: 12, column: 3 })) });
    const outcome = await handle({ url: 'http://localhost:4173/assets/index-a1b2.js' }, 1, 500);
    expect(deps.locate).toHaveBeenCalledWith('http://localhost:4173/assets/index-a1b2.js', 0, 499);
    expect(outcome).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/src/app.ts:12:3' });
    expect(fetched()).toContain('http://localhost:63342/api/file/C:/dev/app/src/app.ts:12:3');
    expect(fetchSpy.mock.calls.every(([, init]) => init.referrerPolicy === 'no-referrer')).toBe(true);
    expect(deps.openResource).not.toHaveBeenCalled();
  });

  it('takes a source-map original of the page as the project path', async () => {
    const { handle } = setup();
    const outcome = await handle({ url: 'http://localhost:4173/src/components/user-card.ts' }, 12);
    expect(outcome).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/src/components/user-card.ts:12:1' });
  });

  it('opens a webpack original on Aurelia 1', async () => {
    const { handle } = setup({ inspectedOrigin: mock(async () => 'http://localhost:4175') });
    const outcome = await handle({ url: 'webpack:///./src/components/message-log.js' }, 8, 3);
    expect(outcome).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/src/components/message-log.js:8:3' });
  });

  it('opens a file URL inside the project folder', async () => {
    const { handle } = setup();
    expect(await handle({ url: 'file:///C:/dev/app/src/main.js' }, 3, 1)).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/src/main.js:3:1' });
  });

  it('uses line 1 and column 1 when DevTools leaves them out', async () => {
    const { deps, handle } = setup();
    const outcome = await handle({ url: 'http://localhost:4173/src/main.ts' }, undefined, undefined);
    expect(deps.locate).toHaveBeenCalledWith('http://localhost:4173/src/main.ts', 0, 0);
    expect(outcome).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/src/main.ts:1:1' });
  });

  it('waits for the settings of the inspected origin', async () => {
    const { handle } = setup({ prefs: mock(async () => ({ ...JETBRAINS, root: 'D:/other' })) });
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 2, 1)).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/D:/other/src/main.ts:2:1' });
  });

  it('builds the editor URL from the detected root when none is saved', async () => {
    const { deps, handle } = setup({ prefs: mock(() => ({ ...JETBRAINS, root: '' })), detectRoot: mock(async () => 'D:/work/site') });
    const outcome = await handle({ url: 'http://localhost:4173/src/main.ts' }, 4, 2);
    expect(deps.detectRoot).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/D:/work/site/src/main.ts:4:2' });
  });

  it('does not ask for the detected root when one is saved', async () => {
    const { deps, handle } = setup();
    await handle({ url: 'http://localhost:4173/src/main.ts' }, 4, 2);
    expect(deps.detectRoot).not.toHaveBeenCalled();
  });

  it('opens Sources when there is no project folder', async () => {
    const { deps, handle } = setup({ prefs: mock(() => ({ ...JETBRAINS, root: '' })) });
    const outcome = await handle({ url: 'http://localhost:4173/src/main.ts' }, 7, 4);
    expect(outcome).toEqual({ opened: 'sources', reason: 'no-editor' });
    expect(deps.openResource).toHaveBeenCalledWith('http://localhost:4173/src/main.ts', 6, 3);
    expect(deps.locate).not.toHaveBeenCalled();
    expect(fetched()).toEqual([]);
  });

  it('opens Sources when the custom URL template is not valid', async () => {
    const { handle } = setup({ prefs: mock(() => ({ root: ROOT, preset: 'custom' as const, template: 'idea://open' })) });
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 7, 4)).toEqual({ opened: 'sources', reason: 'no-editor' });
  });

  it('opens compiled code without a source map in Sources', async () => {
    const { deps, handle } = setup();
    for (const url of ['http://localhost:4173/vendor.js', 'http://localhost:4173/lib.mjs?v=2', 'http://localhost:4173/a.cjs']) {
      expect(await handle({ url }, 3, 9)).toEqual({ opened: 'sources', reason: 'compiled' });
    }
    expect(deps.openResource).toHaveBeenCalledWith('http://localhost:4173/vendor.js', 2, 8);
    expect(fetched()).toEqual([]);
  });

  it('opens files of another origin in Sources', async () => {
    const { deps, handle } = setup();
    expect(await handle({ url: 'https://cdn.example.com/lib.css' }, 2)).toEqual({ opened: 'sources', reason: 'other-origin' });
    expect(deps.openResource).toHaveBeenCalledWith('https://cdn.example.com/lib.css', 1, 0);
    expect(fetched()).toEqual([]);
  });

  it('opens other schemes in Sources', async () => {
    const { handle } = setup();
    expect(await handle({ url: 'chrome-extension://abc/content.js' }, 2)).toEqual({ opened: 'sources', reason: 'compiled' });
    expect(await handle({ url: 'debugger:///VM12' }, 2)).toEqual({ opened: 'sources', reason: 'other-origin' });
  });

  it('opens files outside the project folder in Sources', async () => {
    const { deps, handle } = setup({ locate: mock(async (): Promise<Located> => ({ file: { absolute: 'C:/other/lib.ts' }, line: 2, column: 1 })) });
    expect(await handle({ url: 'http://localhost:4173/assets/index.js' }, 1, 10)).toEqual({ opened: 'sources', reason: 'outside-root' });
    expect(deps.openResource).toHaveBeenCalledWith('http://localhost:4173/assets/index.js', 0, 9);
  });

  it('opens Sources once when the editor link cannot be opened', async () => {
    const { deps, handle } = setup({ prefs: mock(() => ({ ...JETBRAINS, preset: 'vscode' as const })), openExternal: mock(async () => false) });
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 5)).toEqual({ opened: 'sources', reason: 'not-found' });
    expect(deps.openResource).toHaveBeenCalledTimes(1);
  });

  it('asks only the chosen JetBrains port and opens Sources at once when the IDE is closed', async () => {
    fetchSpy.mockImplementation(async () => { throw new TypeError('Failed to fetch'); });
    const { deps, handle } = setup();
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 5)).toEqual({ opened: 'sources', reason: 'not-found' });
    expect(fetched().every((url) => new URL(url).port === '63342')).toBe(true);
    expect(deps.openResource).toHaveBeenCalledTimes(1);
  });

  it('opens Sources when the JetBrains IDE refuses the file', async () => {
    fetchSpy.mockImplementation(async () => new Response('', { status: 404 }));
    const { deps, handle } = setup();
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 5)).toEqual({ opened: 'sources', reason: 'not-found' });
    expect(deps.openResource).toHaveBeenCalledTimes(1);
  });

  it('hands the file to the JetBrains IDE through its jetbrains:// link when it has no file service', async () => {
    fetchSpy.mockImplementation(async (url: string) => (String(url).endsWith('/api/about') ? new Response('{"productName":"WebStorm"}') : new Response('', { status: 404 })));
    const { deps, handle } = setup();
    const link = 'jetbrains://web-storm/navigate/reference?project=app&path=src/main.ts:4:1';
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 5, 2)).toEqual({ opened: 'editor', url: link });
    expect(deps.openExternal).toHaveBeenCalledWith(link);
    expect(deps.openResource).not.toHaveBeenCalled();
  });

  it('opens Sources when the jetbrains:// link cannot be handed over', async () => {
    fetchSpy.mockImplementation(async (url: string) => (String(url).endsWith('/api/about') ? new Response('{"productName":"WebStorm"}') : new Response('', { status: 404 })));
    const { deps, handle } = setup({ openExternal: mock(async () => { throw new Error('no tab'); }) });
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 5)).toEqual({ opened: 'sources', reason: 'not-found' });
    expect(deps.openResource).toHaveBeenCalledTimes(1);
  });

  it('calls openResource once on a fallback and never itself again', async () => {
    const { deps, handle } = setup();
    await handle({ url: 'https://cdn.example.com/lib.css' }, 2);
    expect(deps.openResource).toHaveBeenCalledTimes(1);
    expect(deps.openResource).toHaveBeenCalledWith('https://cdn.example.com/lib.css', 1, 0);
    expect(deps.locate).toHaveBeenCalledTimes(1);
  });

  it('hands a VS Code link to the custom-scheme path once', async () => {
    const { deps, handle } = setup({ prefs: mock(() => ({ ...JETBRAINS, preset: 'vscode' as const })) });
    const outcome = await handle({ url: 'http://localhost:4173/src/main.ts' }, 5, 2);
    expect(outcome).toEqual({ opened: 'editor', url: 'vscode://file/C:/dev/app/src/main.ts:5:2' });
    expect(deps.openExternal).toHaveBeenCalledTimes(1);
    expect(deps.openExternal).toHaveBeenCalledWith('vscode://file/C:/dev/app/src/main.ts:5:2');
    expect(fetched()).toEqual([]);
  });

  describe('through the Vite dev server', () => {
    const page = (base: string | null, chosen: EditorPrefs | null = null, root = '', overrides: Partial<LinkHandlerDeps> = {}) => setup({
      prefs: mock(() => chosen ?? { root, preset: 'jetbrains' as const, template: '' }),
      hasChoice: mock(() => !!chosen),
      viteBase: mock(async () => base),
      ...overrides,
    });
    const URL_A = { url: 'http://localhost:4173/app/src/a.ts' };

    it('asks it while nothing is chosen, without a project folder', async () => {
      const { deps, handle } = page('http://localhost:4173/app/');
      const request = 'http://localhost:4173/app/__open-in-editor?file=src%2Fa.ts%3A3%3A2';
      expect(await handle(URL_A, 3, 2)).toEqual({ opened: 'editor', url: request });
      expect(fetched()).toEqual([request]);
      expect(deps.openResource).not.toHaveBeenCalled();
    });

    it('gets the same request from Editor in the panel', async () => {
      const base = 'http://localhost:4173/app/';
      const located: Located = { file: { relative: 'app/src/counter.ts' }, line: 3, column: 1 };
      for (const root of ['', ROOT]) {
        const { deps, handle } = page(base, null, root, { locate: async () => located });
        await handle({ url: 'http://localhost:4173/app/src/counter.ts' }, 9, 9);
        await openLocated(located, { root, preset: 'vite', template: '' }, deps.openExternal, base);
      }
      const asked = (file: string) => `${base}__open-in-editor?file=${encodeURIComponent(file)}`;
      expect(fetched()).toEqual([...Array(2).fill(asked('src/counter.ts:3:1')), ...Array(2).fill(asked(`${ROOT}/src/counter.ts:3:1`))]);
    });

    it('sends nothing on an address that the extension may not ask', async () => {
      const { handle } = page('https://app.example.com/', { ...JETBRAINS, preset: 'vite' }, '', { inspectedOrigin: async () => 'https://app.example.com' });
      expect(await handle({ url: 'https://app.example.com/src/a.ts' })).toEqual({ opened: 'sources', reason: 'no-editor' });
      expect(fetched()).toEqual([]);
    });

    it('leaves a chosen editor alone and does not read the page for it', async () => {
      const { deps, handle } = page('http://localhost:4173/', { ...JETBRAINS, preset: 'vscode' });
      expect(await handle(URL_A, 3, 2)).toEqual({ opened: 'editor', url: 'vscode://file/C:/dev/app/app/src/a.ts:3:2' });
      expect(deps.viteBase).not.toHaveBeenCalled();
      expect(fetched()).toEqual([]);
    });

    it('stays with JetBrains on a page without Vite, and opens Sources when Vite was chosen there', async () => {
      expect(await page(null, null, ROOT).handle(URL_A)).toMatchObject({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/app/src/a.ts:1:1' });
      expect(await page(null, { ...JETBRAINS, preset: 'vite' }).handle(URL_A)).toEqual({ opened: 'sources', reason: 'no-editor' });
    });

    it('opens Sources when the server does not take the file', async () => {
      fetchSpy.mockResolvedValue(new Response('', { status: 404 }));
      const { deps, handle } = page('http://localhost:4173/');
      expect(await handle(URL_A)).toEqual({ opened: 'sources', reason: 'not-found' });
      expect(deps.openResource).toHaveBeenCalledTimes(1);
    });
  });

  it('logs nothing to the console on a fallback', async () => {
    const log = spyOn(console, 'log');
    const warn = spyOn(console, 'warn');
    const { handle } = setup();
    await handle({ url: 'https://cdn.example.com/lib.css' }, 2);
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    log.mockRestore();
    warn.mockRestore();
  });
});
