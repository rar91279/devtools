import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { lineIn } from '../helpers/fixture-line';
import { SELECTED_PANEL, SOURCES_SELECTION, expectAppSource, frontend, launchWithDevTools, openPanelReady, realKey, type Cdp } from '../helpers/devtools-cdp';

// Real chrome.devtools path: snapshots go through inspectedWindow.eval, Open in Sources runs inspect(),
// and router events reach the panel through the content-script relay.

const PROD_URL = 'http://localhost:4174';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROW = (name: string) => `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${JSON.stringify(name + ',')}))`;
const FIRST_LISTENER = `document.querySelector('#panel-messaging .messaging-listeners [role="option"]')`;
const OPEN = `document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-actions button[aria-keyshortcuts="Alt+O"]')`;

async function openApp(context: BrowserContext, path: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(`${PROD_URL}${path}`);
  await expect(app.locator(path === '/about' ? 'p.about-page' : 'p.home-page')).toBeVisible();
  return app;
}

async function openMessaging(port: string, app: Page, waitFor = 'counter:changed'): Promise<Cdp> {
  const panel = await openPanelReady(port, app, ['getMessageLog']);
  // the app page opened after DevTools can hold window focus on the CI runner; the key tests need a focused panel
  await panel.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${ROW(waitFor)}`), { timeout: 10000 }).toBe(true);
  return panel;
}

async function selectFirstSubscriber(panel: Cdp, name: string): Promise<void> {
  await panel.eval(`(${ROW(name)}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${FIRST_LISTENER}`)).toBe(true);
  await panel.eval(`(${FIRST_LISTENER}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${OPEN} && ${OPEN}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
}

const TAB = `document.querySelector('#tab-messaging')`;
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;
const FILTER = `document.querySelector('#panel-messaging input[aria-label="Filter channels and signals"]')`;
const settle = () => new Promise((resolve) => setTimeout(resolve, 500));

const COUNTER_MESSAGES = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].filter((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed').length`;
const clickIncrement = (app: Page) => app.evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
/** The Messages view turns recording on with a page eval of its own; a click before that lands is not logged */
const messageLogRecording = (app: Page) => expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording as boolean), { timeout: 10000 }).toBe(true);

const countOf = (panel: Cdp, name: string) => panel.eval<string>(`${ROW(name)}?.getAttribute('aria-label') ?? ''`);

test.describe('Messaging tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Open in Sources on the counter:changed subscriber switches DevTools to Sources', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await selectFirstSubscriber(panel, 'counter:changed');
    await panel.eval(`(${OPEN}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /about-page\.ts .*onCounterChanged/);
    devtools.close();
    panel.close();
  });

  test('the subscriber actions are the Components inspector Sources and Editor buttons', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await selectFirstSubscriber(panel, 'counter:changed');
    const look = `[...document.querySelectorAll('#panel-messaging .messaging-subscriber-detail .detail-actions .open-actions button')].map((b) => [b.className, b.textContent.trim(), getComputedStyle(b).borderTopWidth, b.getAttribute('aria-label')])`;
    expect(await panel.eval<string[][]>(look)).toEqual([
      ['icon-btn nav-action nav-sources', 'Sources', '0px', expect.stringMatching(/^Open .+ in Sources$/)],
      ['icon-btn nav-action nav-editor', 'Editor', '0px', expect.stringMatching(/^Open .+ in editor$/)],
    ]);
    const gap = `(() => { const bar = document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-bar'); return Math.round(bar.getBoundingClientRect().right - bar.querySelector('.detail-actions').getBoundingClientRect().right); })()`;
    expect(await panel.eval<number>(gap)).toBeLessThanOrEqual(12);
    panel.close();
  });

  test('Alt+O opens the selected subscriber in Sources', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await selectFirstSubscriber(panel, 'counter:changed');
    const devtools = await frontend(port);
    await realKey(panel, 'KeyO', 'o', 1, { target: TAB, effect: async () => (await devtools.eval<string>(SELECTED_PANEL)) === 'sources' });
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /about-page\.ts .*onCounterChanged/);
    devtools.close();
    panel.close();
  });

  test('a Timeline event bus row opens Messaging filtered to its channel', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    await app.evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
    const busRow = `[...document.querySelectorAll('#panel-timeline [role="option"]')].find((el) => /Messages, counter:changed/.test(el.getAttribute('aria-label')))`;
    await expect.poll(() => panel.eval<boolean>(`!!${busRow}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${busRow}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`[...document.querySelectorAll('#panel-timeline .timeline-show-listeners')].some((b) => b.textContent.trim() === 'Show in Messaging')`)).toBe(true);
    await panel.eval(`(document.querySelector('#panel-timeline .timeline-show-listeners').click(), true)`);

    await expect.poll(() => panel.eval<string>(`document.querySelector('#tab-messaging').getAttribute('aria-selected')`)).toBe('true');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-messaging input[aria-label="Filter channels and signals"]').value`)).toBe('counter:changed');
    await expect.poll(() => panel.eval<string>(`${ROW('counter:changed')}?.getAttribute('aria-selected')`)).toBe('true');
    await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${ROW('counter:changed')}`)).toBe(true);
    panel.close();
  });

  test('navigating in the page refreshes the visible tab without Refresh', async () => {
    const app = await openApp(context, '/');
    const panel = await openMessaging(port, app, 'refresh');
    for (let round = 0; round < 2; round++) {
      await app.evaluate(() => (document.querySelector('a.nav-about') as HTMLElement).click());
      await expect(app.locator('p.about-page')).toBeVisible();
      await expect.poll(() => countOf(panel, 'counter:changed'), { timeout: 5000 }).toMatch(/^counter:changed, 1 subscriber(,|$)/);
      await app.evaluate(() => (document.querySelector('a.nav-user') as HTMLElement).click());
      await expect(app.locator('p.user-detail')).toBeVisible();
      await expect.poll(() => countOf(panel, 'counter:changed'), { timeout: 5000 }).toBe('counter:changed, 0 subscribers, disposed');
    }
    panel.close();
  });

  test('a full page reload refreshes the visible tab without Refresh', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await expect.poll(() => countOf(panel, 'counter:changed')).toMatch(/^counter:changed, 1 subscriber(,|$)/);
    await app.goto(`${PROD_URL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    await expect.poll(() => countOf(panel, 'counter:changed'), { timeout: 10000 }).not.toMatch(/^counter:changed, 1 subscriber/);
    await app.goto(`${PROD_URL}/about`);
    await expect(app.locator('p.about-page')).toBeVisible();
    await expect.poll(() => countOf(panel, 'counter:changed'), { timeout: 10000 }).toMatch(/^counter:changed, 1 subscriber(,|$)/);
    panel.close();
  });

  test('Ctrl+F focuses the filter and DevTools does not take focus for its own Find bar', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await realKey(panel, 'KeyF', 'f', 2, { target: TAB, effect: () => panel.eval<boolean>(`document.activeElement === ${FILTER}`) });
    await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${FILTER}`)).toBe(true);
    await settle();
    expect(await panel.eval<boolean>(`document.hasFocus() && document.activeElement === ${FILTER}`)).toBe(true);
    panel.close();
  });

  test('Alt+L logs the selected subscriber function to the page console', async () => {
    const app = await openApp(context, '/about');
    const logs: ConsoleMessage[] = [];
    app.on('console', (message) => {
      if (message.text().includes('[Aurelia DevTools]')) logs.push(message);
    });
    const panel = await openMessaging(port, app);
    await selectFirstSubscriber(panel, 'counter:changed');
    await realKey(panel, 'KeyL', 'l', 1, { target: TAB, effect: async () => logs.length > 0 });
    await expect.poll(() => logs.length, { timeout: 5000 }).toBeGreaterThan(0);
    expect(logs[0].text()).toContain('counter:changed');
    const args = logs[0].args();
    expect(await args[args.length - 1].evaluate((value) => typeof value)).toBe('function');
    await expect.poll(() => panel.eval<string>(LIVE)).toMatch(/^Logged .+ to console$/);
    panel.close();
  });

  test('Dispatch updates the page and Alt+C from the tab bar selects the owner', async () => {
    const app = await openApp(context, '/');
    const panel = await openMessaging(port, app, 'refresh');
    await panel.eval(`(${ROW('refresh')}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${FIRST_LISTENER}`)).toBe(true);
    const before = await app.locator('.signal-tick').textContent();
    await panel.eval(`([...document.querySelectorAll('#panel-messaging button')].find((b) => b.getAttribute('aria-label') === 'Dispatch signal refresh').click(), true)`);
    await expect.poll(() => panel.eval<string>(LIVE)).toBe('Dispatched refresh');
    await expect.poll(() => app.locator('.signal-tick').textContent()).not.toBe(before);

    await expect.poll(() => panel.eval<string>(`(${FIRST_LISTENER}.click(), ${FIRST_LISTENER}.getAttribute('aria-selected'))`)).toBe('true');
    await realKey(panel, 'KeyC', 'c', 1, { target: TAB, effect: async () => (await panel.eval<string>(`document.querySelector('#tab-components').getAttribute('aria-selected')`)) === 'true' });
    await expect.poll(() => panel.eval<string>(`document.querySelector('#tab-components').getAttribute('aria-selected')`)).toBe('true');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label') ?? ''`)).toMatch(/^home-page/);
    panel.close();
  });

  test('Open in Sources on a subscribeOnce subscriber reveals the app callback, not @aurelia/kernel', async () => {
    const app = await openApp(context, '/');
    const panel = await openMessaging(port, app, 'refresh');
    await app.evaluate(() => (document.querySelector('a.nav-about') as HTMLElement).click());
    await expect(app.locator('p.about-page')).toBeVisible();
    await panel.eval(`(${VM}.messagingTab.refresh(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('about:ready')}`), { timeout: 10000 }).toBe(true);
    await selectFirstSubscriber(panel, 'about:ready');
    await expect.poll(() => panel.eval<string>(`${FIRST_LISTENER}.getAttribute('aria-label')`)).toMatch(new RegExp(`^about-page\\.ts:${lineIn('aurelia-app/src/pages/about-page.ts', "subscribeOnce('about:ready'")}, once(, about-page)?$`));
    await panel.eval(`(${OPEN}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(/about-page\.ts|\.changes/);
    devtools.close();
    panel.close();
  });

  // The pre-hook records subscribeOnce from page start, before the panel's hook is injected
  test('Open in Sources on the startup subscribeOnce lands on the fixture app file', async () => {
    const app = await openApp(context, '/');
    const panel = await openMessaging(port, app, 'wizard:step');
    await selectFirstSubscriber(panel, 'wizard:step');
    await expect.poll(() => panel.eval<string>(`${FIRST_LISTENER}.getAttribute('aria-label')`)).toBe(`app.ts:${lineIn('aurelia-app/src/app.ts', "subscribeOnce('wizard:step'")}, once`);
    await panel.eval(`(${OPEN}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /app\.ts .*wizard:step/);
    devtools.close();
    panel.close();
  });

  test('Subscribers counts publishes while recording, without Refresh', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    expect(await countOf(panel, 'counter:changed')).not.toContain('published');
    for (let i = 0; i < 3; i++) await app.evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
    await expect.poll(() => countOf(panel, 'counter:changed'), { timeout: 10000 }).toContain('3 published');
    await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
    await panel.eval(`(document.querySelector('#panel-messaging button[aria-label="Clear the message log"]').click(), true)`);
    await panel.eval(`(${VM}.messagingTab.subTab = 'subscribers', true)`);
    await expect.poll(() => countOf(panel, 'counter:changed'), { timeout: 10000 }).not.toContain('published');
    panel.close();
  });

  test('Messages records a counter publish with the named subscriber while the panel is open', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
    await messageLogRecording(app);
    await clickIncrement(app);
    const message = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
    await expect.poll(() => panel.eval<boolean>(`!!${message}`), { timeout: 1000, intervals: [50] }).toBe(true);
    expect(await panel.eval<string>(`${message}.querySelector('.messaging-preview').textContent`)).toContain('value: ');
    await panel.eval(`(${message}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-messaging .messaging-delivered-row')?.textContent ?? ''`)).toContain('onCounterChanged');
    panel.close();
  });

  test('Messages keeps listing counter publishes after a full page reload, each within a second', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
    await messageLogRecording(app);
    await clickIncrement(app);
    await expect.poll(() => panel.eval<number>(COUNTER_MESSAGES), { timeout: 1000, intervals: [50] }).toBe(1);
    await app.reload();
    await expect(app.locator('p.about-page')).toBeVisible();
    await expect.poll(() => panel.eval<number>(COUNTER_MESSAGES), { timeout: 10000 }).toBe(0);
    await expect.poll(() => panel.eval<boolean>(`${VM}.messagingTab.snapshot?.apps.length > 0`), { timeout: 10000 }).toBe(true);
    await messageLogRecording(app);
    await clickIncrement(app);
    await expect.poll(() => panel.eval<number>(COUNTER_MESSAGES), { timeout: 1000, intervals: [50] }).toBe(1);
    await clickIncrement(app);
    await expect.poll(() => panel.eval<number>(COUNTER_MESSAGES), { timeout: 1000, intervals: [50] }).toBe(2);
    panel.close();
  });

  test('a message name is not cut at 1200 px; in a list dragged to about 316 px it is, with the whole name as title and the start of the preview', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
    await messageLogRecording(app);
    await clickIncrement(app);
    await expect.poll(() => panel.eval<number>(COUNTER_MESSAGES), { timeout: 10000 }).toBe(1);
    const at = async (width: number) => {
      await panel.eval(`(document.querySelector('panel-app').style.width = '${width}px', true)`);
      return panel.eval<{ cut: boolean; title: string; preview: number; aligned: boolean }>(`(() => {
        const row = document.querySelector('#panel-messaging .messaging-log [role="option"]');
        const name = row.querySelector('.messaging-message-name');
        const left = (within) => within.querySelector('.messaging-preview').getBoundingClientRect().left;
        return { cut: name.scrollWidth > name.clientWidth, title: name.title, preview: row.querySelector('.messaging-preview').clientWidth, aligned: Math.abs(left(row) - left(document.querySelector('#panel-messaging .messaging-message-columns'))) < 1 };
      })()`);
    };
    await expect.poll(() => at(1200)).toEqual({ cut: false, title: 'counter:changed', preview: expect.any(Number), aligned: true });
    await at(900);
    // Home makes the list 220 px wide, Shift+Right adds 64 px and Right 16 px
    await panel.eval(`(() => {
      const separator = document.querySelector('#panel-messaging .split-separator');
      for (const [key, shiftKey] of [['Home', false], ['ArrowRight', true], ['ArrowRight', false], ['ArrowRight', false]]) separator.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true }));
      return true;
    })()`);
    await expect.poll(() => at(900)).toEqual({ cut: true, title: 'counter:changed', preview: expect.any(Number), aligned: true });
    expect((await at(900)).preview).toBeGreaterThan(40);
    panel.close();
  });

  test('with nothing chosen in Settings, the counter message is published from counter.ts', async () => {
    const app = await openApp(context, '/about');
    const panel = await openMessaging(port, app);
    await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
    await messageLogRecording(app);
    await app.evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
    const message = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
    await expect.poll(() => panel.eval<boolean>(`!!${message}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${message}.click(), true)`);
    const first = `document.querySelector('#panel-messaging [role="region"][aria-label="Published from"] ol.stack-trace li')`;
    await expect.poll(() => panel.eval<string>(`${first}?.querySelector('.stack-fn').textContent ?? ''`), { timeout: 15000 }).toContain('increment');
    await expect.poll(() => panel.eval<string>(`${first}.querySelector('.link-btn').textContent`)).toBe(`counter.ts:${lineIn('aurelia-app/src/components/counter.ts', "publish('counter:changed'")}`);
    await panel.eval(`(${first}.querySelector('button').click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /counter\.ts /);
    devtools.close();
    panel.close();
  });
});
