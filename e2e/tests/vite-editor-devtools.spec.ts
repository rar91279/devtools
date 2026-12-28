import { test, expect, type BrowserContext } from '@playwright/test';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { launchWithDevTools, openPanelReady, PANEL_VM, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';

// "Dev server (Vite)" as the editor. A real /__open-in-editor starts a real editor, so a small server of this spec plays
// Vite: it serves the built fixture with Vite's client and keeps what its /__open-in-editor is asked. No program starts.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const ROW = `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'user-card')`;
const EDITOR_BUTTON = `document.querySelector('#panel-components .header-actions .nav-editor')`;
const EDITOR_FIELD = (label: string) => `[...document.querySelectorAll('#settings-page fieldset label')].find((l) => l.textContent.trim().startsWith(${js(label)}))?.querySelector('select')`;
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;

const FIXTURES = [
  { name: 'Aurelia 2', origin: 'http://localhost:4192', file: 'user-card.ts' },
  { name: 'Aurelia 1', origin: 'http://localhost:4175', file: 'user-card.js' },
];

async function viteLike(origin: string) {
  const asked: string[] = [];
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://vite.test');
    if (url.pathname === '/__open-in-editor') {
      asked.push(url.searchParams.get('file') ?? '');
      return response.end();
    }
    if (url.pathname === '/@vite/client') {
      response.setHeader('Content-Type', 'text/javascript');
      return response.end('export {};');
    }
    // No project folder from the server, so the path stays relative to where the server runs
    if (url.pathname.startsWith('/.well-known/')) {
      response.statusCode = 404;
      return response.end();
    }
    const answer = await fetch(origin + request.url);
    const type = answer.headers.get('Content-Type') ?? '';
    response.statusCode = answer.status;
    response.setHeader('Content-Type', type);
    if (!type.includes('text/html')) return response.end(Buffer.from(await answer.arrayBuffer()));
    response.end((await answer.text()).replace('</head>', '<script type="module" src="/@vite/client"></script></head>'));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
  return { url, asked, close: () => { server.closeAllConnections(); server.close(); } };
}

test.describe('Dev server (Vite) as the editor in real DevTools', () => {
  let context: BrowserContext;
  let port: string;
  let vite: Awaited<ReturnType<typeof viteLike>>;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
    vite?.close();
  });

  async function selectUserCard(origin: string): Promise<Cdp> {
    vite = await viteLike(origin);
    await fetch(`${vite.url}__open-in-editor?file=probe`);
    expect(vite.asked.splice(0)).toEqual(['probe']);
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(vite.url);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await openPanelReady(port, app);
    await countTreeChanges(panel);
    await waitForRow(panel, 'user-card', 10000);
    await panel.eval(`(${ROW}.querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe('user-card');
    return panel;
  }

  const openSettings = async (panel: Cdp) => {
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${EDITOR_FIELD('Open with')}`)).toBe(true);
  };

  for (const { name, origin, file } of FIXTURES) {
    test(`${name}: without a setting the Editor button sends file and line to the dev server`, async () => {
      const panel = await selectUserCard(origin);
      await expect.poll(() => panel.eval<string>(`${EDITOR_BUTTON}?.title ?? ''`), { timeout: 10000 }).toBe('Open the component class in your editor (Alt+Shift+O). Change it in Settings > Editor.');
      await panel.eval(`(${EDITOR_BUTTON}.click(), true)`);
      await expect.poll(() => vite.asked, { timeout: 10000 }).toEqual([expect.stringMatching(new RegExp(`^src/components/${file.replace('.', '\\.')}:\\d+:\\d+$`))]);
      await expect.poll(() => panel.eval<string>(LIVE)).toBe(`Sent ${file}:${vite.asked[0].split(':')[1]} to the dev server. Nothing opened? Settings > Editor`);
      expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.editor')`)).toBeNull();

      await openSettings(panel);
      expect(await panel.eval<string>(`${EDITOR_FIELD('Open with')}.selectedOptions[0].textContent.trim()`)).toBe('Dev server (Vite)');
      expect(await panel.eval<boolean>(`!!${EDITOR_FIELD('IDE')}`)).toBe(false);
      expect(await panel.eval<string>(`document.querySelector('#settings-page').textContent`)).not.toContain('unsigned requests');
      panel.close();
    });

    test(`${name}: a chosen editor counts on a page that Vite serves`, async () => {
      const panel = await selectUserCard(origin);
      await panel.eval(`(() => {
        window.__editorLinks = [];
        chrome.tabs.update = (_tabId, props) => { window.__editorLinks.push(props.url); return Promise.resolve({}); };
        return true;
      })()`);
      await openSettings(panel);
      await panel.eval(`(() => { const s = ${EDITOR_FIELD('Open with')}; s.value = 'vscode'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      await expect.poll(() => panel.eval<string>(`JSON.parse(localStorage.getItem('au-devtools.editor') ?? '{}').preset ?? ''`)).toBe('vscode');
      await panel.eval(`(${PANEL_VM}.applySetting('editor', { ...${PANEL_VM}.editor.prefs, root: 'C:/dev/fixture' }), true)`);
      await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${EDITOR_BUTTON}?.title ?? ''`)).toBe('Open the component class in VS Code (Alt+Shift+O)');
      await panel.eval(`(${EDITOR_BUTTON}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(`window.__editorLinks`), { timeout: 10000 }).toEqual([expect.stringMatching(/^vscode:\/\/file\/C:\/dev\/fixture\/src\/components\/user-card\.[jt]s:\d+:\d+$/)]);
      expect(vite.asked).toEqual([]);
      panel.close();
    });
  }
});
