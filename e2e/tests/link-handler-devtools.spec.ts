import { test, expect, type BrowserContext } from '@playwright/test';
import path from 'path';
import { SOURCES_SELECTION, devtoolsPage, frontend, launchWithDevTools, type Cdp } from '../helpers/devtools-cdp';

// DevTools link handling in real DevTools: the devtools page registers the handler, the test picks AureliaDevTools
// under Link handling and runs the first action of a link, as a click does. The JetBrains endpoint is intercepted
// in the devtools page with Fetch, so nothing reaches an IDE on port 63342.

const js = JSON.stringify;
const FIXTURE_V2 = path.join(__dirname, '..', 'fixtures', 'aurelia-app');
const FIXTURE_V1 = path.join(__dirname, '..', 'fixtures', 'aurelia1-app');
const slashes = (folder: string) => folder.replace(/\\/g, '/');

const MODULES = `
  let L, SDK, B, W;
  try {
    L = (await import('./ui/legacy/components/utils/utils.js')).Linkifier.Linkifier;
    SDK = await import('./core/sdk/sdk.js');
    B = await import('./models/bindings/bindings.js');
    W = await import('./models/workspace/workspace.js');
  } catch (e) {
    return { skip: String(e) };
  }
  if (typeof L.linkActions !== 'function' || typeof L.linkHandlerSetting !== 'function') return { skip: 'Linkifier.linkActions is missing' };`;

type LinkRun = { skip?: string; first?: string; url?: string; line?: number } | null;

/** Chooses the extension under Link handling and runs the first action of the link `info` builds, as a click does. */
async function runLink(devtools: Cdp, origin: string, info: string): Promise<LinkRun> {
  return devtools.eval<LinkRun>(`(async () => {${MODULES}
    const link = await (async () => { ${info} })();
    if (!link) return null;
    L.linkHandlerSetting().set(${js(origin)});
    const actions = L.linkActions(link);
    actions[0].handler();
    return { first: actions[0].title, url: link.uiLocation ? link.uiLocation.uiSourceCode.contentURL() : link.url, line: (link.uiLocation ? link.uiLocation.lineNumber : link.lineNumber) + 1 };
  })()`);
}

const CONSOLE_ERROR_LINK = `
  const message = SDK.ConsoleModel.ConsoleModel.allMessagesUnordered().find((m) => String(m.messageText).includes('fixture failure') && m.stackTrace?.callFrames?.length);
  if (!message) return null;
  const frame = message.stackTrace.callFrames[0];
  const raw = message.runtimeModel().debuggerModel().createRawLocationByScriptId(frame.scriptId, frame.lineNumber, frame.columnNumber);
  return { uiLocation: await B.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().rawLocationToUILocation(raw) };`;

const ORIGINAL_LINK = (suffix: string, line: number) => `
  const code = W.Workspace.WorkspaceImpl.instance().uiSourceCodes().find((c) => c.url().endsWith(${js(suffix)}));
  return code ? { uiLocation: code.uiLocation(${line - 1}, 0) } : null;`;

const URL_LINK = (url: string) => `
  return W.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(${js(url)}) ? { url: ${js(url)}, lineNumber: 0 } : null;`;

async function linkReady(devtools: Cdp, info: string): Promise<void> {
  await expect.poll(() => devtools.eval<unknown>(`(async () => {${MODULES}
    return !!(await (async () => { ${info} })());
  })()`), { timeout: 15000 }).toBe(true);
}

test.describe('DevTools links open in the editor', () => {
  let context: BrowserContext;
  let port: string;
  let page: Cdp;
  let origin: string;
  let editorRequests: string[];

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
    page = await devtoolsPage(port);
    origin = await page.eval<string>('location.origin');
    editorRequests = [];
    page.on('Fetch.requestPaused', ({ requestId, request }) => {
      if (new URL(request.url).pathname.startsWith('/api/file/')) editorRequests.push(request.url);
      void page.send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: '' });
    });
    await page.send('Fetch.enable', { patterns: [{ urlPattern: 'http://localhost:63342/*' }] });
  });

  test.afterEach(async () => {
    page.close();
    await context.close();
  });

  const useJetBrains = (root: string) => page.eval(`(localStorage.setItem('au-devtools.editor', ${js(JSON.stringify({ root, preset: 'jetbrains', template: '' }))}), true)`);

  async function run(devtools: Cdp, info: string): Promise<LinkRun> {
    await linkReady(devtools, info);
    const result = await runLink(devtools, origin, info);
    test.skip(!!result?.skip, `DevTools internals changed: ${result?.skip}`);
    expect(result?.first).toBe('Open using AureliaDevTools');
    return result;
  }

  test('a Console error link to broken-widget.ts opens it in the JetBrains IDE', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    await useJetBrains(slashes(FIXTURE_V2));
    await app.locator('.break-widget input').check();
    const devtools = await frontend(port);
    const link = await run(devtools, CONSOLE_ERROR_LINK);
    expect(link?.url).toBe('http://localhost:4192/src/components/broken-widget.ts');
    await expect.poll(() => editorRequests, { timeout: 10000 }).toHaveLength(1);
    expect(decodeURI(editorRequests[0])).toMatch(new RegExp(`^http://localhost:63342/api/file/${slashes(FIXTURE_V2).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/src/components/broken-widget\\.ts:${link?.line}:\\d+$`));
    devtools.close();
  });

  test('a link to a file of another origin opens in sources', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    await useJetBrains(slashes(FIXTURE_V2));
    const otherOrigin = 'http://localhost:4175/style.css';
    await app.addStyleTag({ url: otherOrigin });
    const devtools = await frontend(port);
    await run(devtools, URL_LINK(otherOrigin));
    await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(new RegExp(`^${otherOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} `));
    expect(editorRequests).toEqual([]);
    devtools.close();
  });

  test('Aurelia 1: a webpack original opens through the folder the dev server publishes', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('counter').first()).toBeVisible();
    await useJetBrains('');
    const devtools = await frontend(port);
    const link = await run(devtools, ORIGINAL_LINK('/src/components/message-log.js', 8));
    expect(link?.url).toMatch(/^webpack:\/\/[^/]*\/src\/components\/message-log\.js$/);
    await expect.poll(() => editorRequests, { timeout: 10000 }).toHaveLength(1);
    expect(decodeURI(editorRequests[0])).toBe(`http://localhost:63342/api/file/${slashes(FIXTURE_V1)}/src/components/message-log.js:8:1`);
    devtools.close();
  });
});
