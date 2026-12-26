import { test, expect, type BrowserContext, type Dialog, type Page } from '@playwright/test';
import { connect, devtoolsPage, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';

// A page with a "Leave site?" guard and Open in editor through a custom scheme, chrome.tabs.update NOT stubbed.
// Measured (round 48, first with the VS Code preset): Chrome runs the guard before it hands the link to the OS, normally,
// paused and for console links. The other ways crash headless Chrome or hide Chrome's own "Open ...?" prompt (design.md
// Results), so the handoff stays and this spec records the limit. The scheme has no handler on any machine, so even if
// a later Chrome skipped the guard no app could start; it takes the same tabs.update path as vscode:.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;
const ROW = (name: string) => `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const MENU_ITEM = (text: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].find((el) => el.textContent.trim() === ${js(text)})`;
const INCREMENT = `(() => {
  for (const el of document.querySelectorAll('*')) {
    const vm = el.$au?.['au:resource:custom-element']?.viewModel ?? el.au?.controller?.viewModel ?? el.aurelia?.root?.viewModel;
    if (vm && typeof vm.increment === 'function' && 'counter' in vm) return vm.increment;
  }
  return null;
})()`;
const SETTLE_MS = 2000;
const EDITOR = { root: 'C:/dev/fixture', preset: 'custom', template: 'aurelia-devtools-test://open?file={relativePath}&line={line}' };

type Probe = { dialogs: string[]; guardCalls: number; url: string; pages: number };

const FIXTURES = [
  { name: 'Aurelia 1', url: 'http://localhost:4175/', component: 'counter', original: '/src/components/message-log.js' },
  { name: 'Aurelia 2', url: 'http://localhost:4192/', component: 'user-card', original: '/src/components/user-card.ts' },
];

async function guardedApp(context: BrowserContext, url: string, dialogs: string[]): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('user-card').first()).toBeVisible();
  await app.evaluate(() => {
    const w = window as unknown as { __guardCalls: number };
    w.__guardCalls = 0;
    addEventListener('beforeunload', (event) => {
      w.__guardCalls++;
      event.preventDefault();
      event.returnValue = true;
    });
  });
  // Chrome only shows the guard after a user gesture on the page
  await app.mouse.click(2, 2);
  app.on('dialog', (dialog: Dialog) => {
    dialogs.push(dialog.type());
    void dialog.dismiss();
  });
  return app;
}

async function probe(context: BrowserContext, app: Page, dialogs: string[], pages: number): Promise<Probe> {
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  return {
    dialogs: [...dialogs],
    guardCalls: await app.evaluate(() => (window as unknown as { __guardCalls: number }).__guardCalls),
    url: app.url(),
    pages: context.pages().length - pages,
  };
}

async function openPanel(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await countTreeChanges(panel);
  await panel.eval(`(${VM}.applySetting('editor', ${js(EDITOR)}), true)`);
  return panel;
}

async function openInEditor(panel: Cdp, name: string) {
  await waitForRow(panel, name, 10000);
  await panel.eval(`(${ROW(name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Open in editor')}`)).toBe(true);
  await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
}

async function pageConnection(port: string, url: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url === url))).toBeTruthy();
  const page = await connect(target!.webSocketDebuggerUrl);
  await page.send('Debugger.enable');
  return page;
}

const expectGuardAsked = (result: Probe, url: string) => {
  expect(result.dialogs).toEqual(['beforeunload']);
  expect(result.guardCalls).toBe(1);
  expect(result.url).toBe(url);
  expect(result.pages).toBe(0);
};

test.describe('Page with a Leave site guard in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const fixture of FIXTURES) {
    test(`${fixture.name}: Open in editor through a custom scheme asks the page guard once and the page stays`, async () => {
      const dialogs: string[] = [];
      const app = await guardedApp(context, fixture.url, dialogs);
      const panel = await openPanel(port);
      const pages = context.pages().length;
      await openInEditor(panel, fixture.component);
      await expect.poll(() => panel.eval<string>(LIVE), { timeout: 10000 }).toMatch(new RegExp(`^Sent src/components/${fixture.component}\\.[jt]s:\\d+ to your editor\\.`));
      const result = await probe(context, app, dialogs, pages);
      expectGuardAsked(result, fixture.url);
      panel.close();
    });

    test(`${fixture.name}: Open in editor while paused at a breakpoint asks the page guard once and the page stays`, async () => {
      const dialogs: string[] = [];
      const app = await guardedApp(context, fixture.url, dialogs);
      const panel = await openPanel(port);
      const page = await pageConnection(port, fixture.url);
      const { result } = await page.send('Runtime.evaluate', { expression: INCREMENT });
      await page.send('Debugger.setBreakpointOnFunctionCall', { objectId: result.result.objectId });
      const paused = new Promise<void>((resolve) => page.on('Debugger.paused', () => resolve()));
      void page.send('Runtime.evaluate', { expression: `document.querySelector('.increment-btn').click()`, userGesture: true });
      await paused;
      const pages = context.pages().length;
      await openInEditor(panel, 'user-card');
      await expect.poll(() => panel.eval<string>(LIVE), { timeout: 10000 }).toMatch(/^Sent src\/components\/user-card\.[jt]s:\d+ to your editor\./);
      await page.send('Debugger.resume');
      expectGuardAsked(await probe(context, app, dialogs, pages), fixture.url);
      page.close();
      panel.close();
    });

    test(`${fixture.name}: a DevTools link opened through a custom scheme asks the page guard once and the page stays`, async () => {
      const dialogs: string[] = [];
      const app = await guardedApp(context, fixture.url, dialogs);
      const host = await devtoolsPage(port);
      const origin = await host.eval<string>('location.origin');
      await host.eval(`(localStorage.setItem('au-devtools.editor', ${js(JSON.stringify(EDITOR))}), true)`);
      const devtools = await frontend(port);
      const pages = context.pages().length;
      const run = await devtools.eval<{ skip?: string; first?: string } | null>(`(async () => {
        let L, W;
        try {
          L = (await import('./ui/legacy/components/utils/utils.js')).Linkifier.Linkifier;
          W = await import('./models/workspace/workspace.js');
        } catch (e) { return { skip: String(e) }; }
        if (typeof L.linkActions !== 'function' || typeof L.linkHandlerSetting !== 'function') return { skip: 'Linkifier.linkActions is missing' };
        for (let i = 0; i < 50; i++) {
          const code = W.Workspace.WorkspaceImpl.instance().uiSourceCodes().find((c) => c.url().endsWith(${js(fixture.original)}));
          if (code) {
            L.linkHandlerSetting().set(${js(origin)});
            const actions = L.linkActions({ uiLocation: code.uiLocation(0, 0) });
            actions[0].handler();
            return { first: actions[0].title };
          }
          await new Promise((r) => setTimeout(r, 300));
        }
        return null;
      })()`);
      test.skip(!!run?.skip, `DevTools internals changed: ${run?.skip}`);
      expect(run?.first).toBe('Open using AureliaDevTools');
      expectGuardAsked(await probe(context, app, dialogs, pages), fixture.url);
      devtools.close();
      host.close();
    });
  }
});
