import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import { chooseRowAction, connectSidebar, expectConsoleOpensWriter, inspectInElements, WRITERS, launchWithDevTools, showPanel, waitForHook, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';

// Open in editor against the v2 fixture on a Vite dev server (one module per file, inline source maps),
// which the built-bundle fixtures never exercise. Port 4193 is started and stopped here.

const DEV_PORT = 4193;
const DEV_URL = `http://localhost:${DEV_PORT}/`;
const FIXTURE_V2 = path.join(__dirname, '..', 'fixtures', 'aurelia-app');
const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const MENU_ITEM = (text: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].find((el) => el.textContent.trim() === ${js(text)})`;
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;

let dev: ChildProcess;
let editor: http.Server;
let opened: URL[] = [];
let template = '';

async function waitForDevServer() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(DEV_URL, { signal: AbortSignal.timeout(1000) })).ok) return;
    } catch { /* not up yet */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Vite dev server on ${DEV_PORT} did not start`);
}

test.beforeAll(async () => {
  test.setTimeout(90000);
  dev = spawn('bun', ['x', 'vite', '--port', String(DEV_PORT), '--strictPort'], { cwd: FIXTURE_V2, stdio: 'ignore' });
  editor = http.createServer((request, response) => {
    opened.push(new URL(request.url ?? '/', 'http://editor.test'));
    response.end('ok');
  });
  await new Promise<void>((resolve) => editor.listen(0, '127.0.0.1', resolve));
  template = `http://127.0.0.1:${(editor.address() as AddressInfo).port}/open?file={relativePath}&line={line}`;
  await waitForDevServer();
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => editor.close(() => resolve()));
  if (dev.pid) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(dev.pid), '/T', '/F'], { stdio: 'ignore' });
    else dev.kill();
  }
});

async function openPanel(context: BrowserContext, port: string): Promise<{ panel: Cdp; app: Page }> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(DEV_URL);
  await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await countTreeChanges(panel);
  await panel.eval(`(${VM}.applySetting('editor', { root: ${js(FIXTURE_V2)}, preset: 'custom', template: ${js(template)} }), true)`);
  return { panel, app };
}

async function openClass(panel: Cdp, name: string) {
  await waitForRow(panel, name, 15000);
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Open in editor')}`)).toBe(true);
  opened = [];
  await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
}

async function expectOpened(panel: Cdp, file: string) {
  await expect.poll(async () => opened[0]?.searchParams.get('file') ?? await panel.eval<string>(LIVE), { timeout: 15000 }).toBe(file);
  expect(Number(opened[0].searchParams.get('line'))).toBeGreaterThan(0);
}

test.describe('Open in editor on a Vite dev server in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    opened = [];
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('user-card and app open their class files, also after a reload', async () => {
    const { panel, app } = await openPanel(context, port);
    await openClass(panel, 'user-card');
    await expectOpened(panel, 'src/components/user-card.ts');
    await openClass(panel, 'app');
    await expectOpened(panel, 'src/app.ts');

    await app.reload();
    await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
    await openClass(panel, 'user-card');
    await expectOpened(panel, 'src/components/user-card.ts');
    await openClass(panel, 'app');
    await expectOpened(panel, 'src/app.ts');
    panel.close();
  });

  for (const [writer, button] of [['counter', 'counter .increment'], ['app', '.increment-btn']] as const) test(`Log changes names the line of ${writer}.ts that wrote the value, not the line of the transformed module`, async () => {
    const { panel, app } = await openPanel(context, port);
    await waitForRow(panel, 'counter', 15000);
    const id = await panel.eval<string>(COMPONENT_ID('counter'));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    const valueRow = `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name').textContent === 'value')`;
    await expect.poll(() => panel.eval<boolean>(`!!(${valueRow})`)).toBe(true);
    await panel.eval(chooseRowAction(valueRow, 'Log changes to console'));
    await expect.poll(() => panel.eval<string>(`${valueRow}.querySelector('.watch-badge')?.textContent.trim()`)).toBe('logs changes');
    await app.locator(button).first().click();
    await expectConsoleOpensWriter(port, WRITERS[writer]);
    panel.close();
  });

  // in a bundle Aurelia and the app share one file, so only separate files tell them apart
  test('a store dispatch from a template says so in words, with its frames behind it, and the Timeline finds its event', async () => {
    const { panel, app } = await openPanel(context, port);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-store .store-label').length`)).toBe(1);
    await app.locator('.store-increment-btn').click();
    const region = `document.querySelector('#panel-store [role="region"][aria-label="Dispatched from"]')`;
    await expect.poll(() => panel.eval<string[]>(`[...(${region}?.querySelectorAll('ol.stack-trace li') ?? [])].map((row) => row.textContent.trim())`), { timeout: 10000 }).toEqual(['a template binding or other framework code', 'Record the Timeline and repeat to see the event.']);
    await panel.eval(`(${region}.querySelector('.stack-fold-btn').click(), true)`);
    await expect.poll(() => panel.eval<number>(`${region}.querySelectorAll('.stack-fn').length`)).toBeGreaterThan(0);

    await panel.eval(`(${region}.querySelector('.stack-record button').click(), true)`);
    await expect.poll(() => panel.eval<[boolean, boolean, string]>(`[${VM}.timelineTab.recording, !!${region}.querySelector('.stack-record'), ${VM}.activeTab]`)).toEqual([true, false, 'store']);
    expect(await panel.eval<boolean>(`document.activeElement === ${region}.querySelector('.section-header')`)).toBe(true);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store .store-cause')?.textContent.trim() ?? ''`), { timeout: 10000 }).toMatch(/^Caused by click button\.store-increment-btn/);
    panel.close();
  });

  test('the Elements pane opens user-card after a reload', async () => {
    const { panel, app } = await openPanel(context, port);
    panel.close();
    await app.reload();
    await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
    const devtools = await inspectInElements(port, 'user-card');
    const pane = await connectSidebar(port);
    const inspector = `document.querySelector('sidebar-app inspector-view')`;
    await expect.poll(() => pane.eval<string>(`${inspector}?.querySelector('.component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
    opened = [];
    await pane.eval(`(${inspector}.$au['au:resource:custom-element'].viewModel.openInEditor(), true)`);
    await expectOpened(pane, 'src/components/user-card.ts');
    pane.close();
    devtools.close();
  });

  test('aurelia_issues gives an agent the installed Aurelia version, without the Aurelia panel and also after a reload', async () => {
    const { version } = JSON.parse(readFileSync(path.join(FIXTURE_V2, 'node_modules', '@aurelia', 'runtime-html', 'package.json'), 'utf8'));
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(DEV_URL);
    const answer = () => app.evaluate(async () => {
      let group: any;
      window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
      return (await group.tools.find((tool: any) => tool.name === 'aurelia_issues').execute({})).aurelia;
    });
    for (const reload of [false, true]) {
      if (reload) await app.reload();
      await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
      await waitForHook(app, ['provideAgents']);
      await expect.poll(answer, { timeout: 15000 }).toEqual({ major: 2, version });
    }
  });

  test('aurelia_read definition gives an agent the class file and line, without the Aurelia panel and also after a reload', async () => {
    const line = readFileSync(path.join(FIXTURE_V2, 'src', 'components', 'user-card.ts'), 'utf8').split('\n').findIndex((text) => text.includes('class UserCard')) + 1;
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(DEV_URL);
    const answer = () => app.evaluate(async () => {
      let group: any;
      window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
      const run = (name: string, args: object) => group.tools.find((tool: any) => tool.name === name).execute(args);
      const { file, line } = await run('aurelia_read', { area: 'definition', id: (await run('aurelia_component_tree', { name: 'user-card' })).matches?.[0]?.id });
      return { file, line };
    });
    for (const reload of [false, true]) {
      if (reload) await app.reload();
      await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
      await waitForHook(app, ['provideAnswer']);
      await expect.poll(answer, { timeout: 20000 }).toEqual({ file: 'src/components/user-card.ts', line });
    }
  });

  test('measure the locator steps after a reload', async () => {
    test.skip(!process.env.MEASURE, 'measurement only');
    const { panel, app } = await openPanel(context, port);
    const probe = () => panel.eval<unknown>(`new Promise((done) => chrome.devtools.inspectedWindow.eval("document.querySelector('user-card').$au['au:resource:custom-element'].viewModel.constructor.toString()", (text) => {
      chrome.devtools.inspectedWindow.getResources((resources) => {
        const hits = resources.filter((r) => /user-card|app[.]ts/.test(r.url));
        Promise.all(hits.map((r) => new Promise((ok) => r.getContent((c, enc) => ok({ url: r.url, type: r.type, length: c?.length ?? null, enc, has: !!c && c.includes(text.slice(0, 400)) }))))).then((rows) => done({ total: resources.length, start: text.slice(0, 80), rows }));
      });
    }))`);
    console.log('BEFORE', JSON.stringify(await probe(), null, 1));
    await app.reload();
    await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    console.log('AFTER', JSON.stringify(await probe(), null, 1));
    panel.close();
  });
});
