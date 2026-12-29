import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, openPanelReady } from '../helpers/devtools-cdp';
import { stable } from '../helpers/stable';

// Record clicks, Save the Timeline (the panel's blob link is caught), Load the file through the file input:
// the loaded rows match, Caused by selects a loaded row, and Close shows the live rows again

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TIMELINE = `${VM}.timelineTab`;
const TOOLBAR_BUTTON = (text: string) => `[...document.querySelectorAll('#panel-timeline .timeline-toolbar button')].find((b) => b.textContent.trim() === ${js(text)})`;
const MORE = `document.querySelector('#panel-timeline .timeline-toolbar button[aria-label="More actions"]')`;
const FILES = `[...document.querySelectorAll('#panel-timeline .timeline-toolbar [role=menuitem]')].map((item) => item.textContent.trim())`;

const CATCH_DOWNLOAD = `(() => {
  window.__saved = null;
  HTMLAnchorElement.prototype.click = function () {
    const name = this.download;
    fetch(this.href).then((r) => r.text()).then((text) => (window.__saved = { name, text }));
  };
  return true;
})()`;

const LOAD_SAVED = `(() => {
  const input = document.querySelector('#panel-timeline input[type=file]');
  const data = new DataTransfer();
  data.items.add(new File([window.__saved.text], window.__saved.name, { type: 'application/json' }));
  input.files = data.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`;

const isRecording = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording as boolean);

test.describe('Timeline save and load in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`saves and loads the Timeline on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline']);

      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${MORE}`)).toBe(true);
      await panel.eval(`(${MORE}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(FILES)).toEqual(['Load…']);
      await panel.eval(`(${MORE}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(FILES)).toEqual([]);
      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => isRecording(app)).toBe(true);
      await app.locator('counter .increment').first().click();
      await app.locator('counter .decrement').first().click();
      // a password field inside a handled element: its click carries the typed text and the key, as a key event does
      await app.locator('counter .increment').first().evaluate((button) => {
        const field = Object.assign(document.createElement('input'), { type: 'password', value: 'typed-secret' });
        button.append(field);
        field.dispatchEvent(new KeyboardEvent('click', { key: 'typed-key', code: 'typed-code', bubbles: true }));
        field.remove();
        (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.publishMessage(0, 'token:changed', '"sent-secret"');
      });
      expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().rows.filter((row: any) => row.payload?.['target.value'] === '[hidden]').map((row: any) => [row.payload.key, row.payload.code]))).toEqual([['[hidden]', '[hidden]']]);
      expect(await app.evaluate(() => JSON.stringify((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline()))).not.toContain('typed-');
      await expect.poll(() => panel.eval<boolean>(`${TIMELINE}.items.some((item) => item.row.title === 'token:changed')`)).toBe(true);
      await expect
        .poll(() => panel.eval<boolean>(`${TIMELINE}.items.some((item) => item.row.layer === 'event-bus' && item.row.cause)`), { timeout: 10000 })
        .toBe(true);
      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => isRecording(app)).toBe(false);

      // Rows recorded just before Stop still reach the panel in the next batch, so let the list settle before saving and clearing
      const liveIds = await stable(() => panel.eval<string[]>(`${TIMELINE}.items.map((item) => item.row.id)`), { settle: 1000, timeout: 10000 });
      await panel.eval(CATCH_DOWNLOAD);
      await panel.eval(`(${MORE}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(FILES)).toEqual(['Save', 'Load…']);
      await panel.eval(`(${TOOLBAR_BUTTON('Save')}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>('!!window.__saved'), { timeout: 10000 }).toBe(true);
      const saved = await panel.eval<{ name: string; text: string }>('window.__saved');
      expect(saved.name).toMatch(/^aurelia-timeline-localhost-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
      const file = JSON.parse(saved.text);
      expect(saved.text).not.toMatch(/typed-|sent-secret/);
      expect([file.format, file.version, file.page.aureliaVersion]).toEqual(['aurelia-devtools-timeline', 1, version]);
      expect(file.rows.map((row: { id: string }) => row.id)).toEqual(liveIds);

      await panel.eval(`(${TIMELINE}.clear(), true)`);
      await expect.poll(() => panel.eval<number>(`${TIMELINE}.items.length`)).toBe(0);
      await panel.eval(LOAD_SAVED);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .timeline-loaded [role=status]')?.textContent.trim() ?? ''`)).toMatch(
        new RegExp(`^Loaded from ${saved.name.replaceAll('.', '\\.')}, saved .+ from ${url.replaceAll('.', '\\.')}`)
      );
      expect(await panel.eval<string[]>(`${TIMELINE}.shownItems.map((item) => item.row.id)`)).toEqual(liveIds);
      expect(await panel.eval<boolean>(`!${MORE} && !!${TOOLBAR_BUTTON('Load…')} && !${TOOLBAR_BUTTON('Clear')} && !document.querySelector('#panel-timeline .record-btn')`)).toBe(true);

      const publish = file.rows.find((row: { layer: string; cause?: unknown }) => row.layer === 'event-bus' && row.cause);
      await panel.eval(`(${TIMELINE}.select(${TIMELINE}.shownItems.find((item) => item.row.id === ${js(publish.id)})), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .cause-line')?.textContent.trim() ?? ''`)).toBe('Caused by click → counter.increment()');
      await panel.eval(`(document.querySelector('#panel-timeline .timeline-cause-link').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${TIMELINE}.selected?.row.id`)).toBe(publish.cause.rowId);

      await panel.eval(`(document.querySelector('#panel-timeline .timeline-loaded button').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .timeline-loaded')`)).toBe(false);
      expect(await panel.eval<number>(`${TIMELINE}.items.length`)).toBe(0);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn')`)).toBe(true);
      panel.close();
    });
  }
});
