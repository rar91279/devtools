import { test, expect, type BrowserContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { chooseRowAction, expectAppSource, frontend, launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Log changes on the counter's value, then record: each + click adds a Change row with the old and new value next to its click row

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const COUNTER_ID = `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter')?.id.slice(5)`;
const VALUE_ROW = `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name').textContent === 'value')`;
const CHANGE_ROWS = `[...document.querySelectorAll('#panel-timeline [role=option]')].filter((r) => r.querySelector('.timeline-tag').textContent.trim() === 'Change').map((r) => r.querySelector('.timeline-title').textContent.trim()).reverse()`;

const WRITTEN_AT = readFileSync(path.join(__dirname, '../fixtures/aurelia-app/src/components/counter.ts'), 'utf8').split('\n').findIndex((line) => line.includes('this.value++')) + 1;

test.describe('Watched changes in the Timeline in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url, clicks } of [
    { version: 2, url: 'http://localhost:4192/', clicks: 2 },
    { version: 1, url: 'http://localhost:4175/', clicks: 3 },
  ]) {
    test(`each + click on a logged counter adds a Change row on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string>(COUNTER_ID), { timeout: 10000 }).toBeTruthy();
      const id = await panel.eval<string>(COUNTER_ID);
      await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!(${VALUE_ROW})`)).toBe(true);
      await panel.eval(chooseRowAction(VALUE_ROW, 'Log changes to console'));
      await expect.poll(() => panel.eval<string>(`${VALUE_ROW}.querySelector('.watch-badge')?.textContent.trim()`)).toBe('logs changes');

      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      const start = await app.evaluate(() => Number(document.querySelector('counter .counter-value')!.textContent));

      for (let i = 0; i < clicks; i++) await app.locator('counter .increment').first().click();
      const expected = Array.from({ length: clicks }, (_, i) => `counter.value: ${start + i} → ${start + i + 1}`);
      await expect.poll(() => panel.eval<string[]>(CHANGE_ROWS), { timeout: 10000 }).toEqual(expected);

      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(false);
      await app.locator('counter .increment').first().click();
      // a check that a stopped Timeline adds no row: give a late row time to show
      await app.waitForTimeout(300);
      expect(await panel.eval<string[]>(CHANGE_ROWS)).toEqual(expected);
      panel.close();
    });

    test(`Restore in Chrome writes the old count back on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string>(COUNTER_ID), { timeout: 10000 }).toBeTruthy();
      const id = await panel.eval<string>(COUNTER_ID);
      await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!(${VALUE_ROW})`)).toBe(true);
      await panel.eval(chooseRowAction(VALUE_ROW, 'Log changes to console'));
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      const start = await app.evaluate(() => Number(document.querySelector('counter .counter-value')!.textContent));

      await app.locator('counter .increment').first().click();
      await expect.poll(() => panel.eval<string[]>(CHANGE_ROWS), { timeout: 10000 }).toEqual([`counter.value: ${start} → ${start + 1}`]);
      await panel.eval(`([...document.querySelectorAll('#panel-timeline [role=option]')].find((r) => r.querySelector('.timeline-tag').textContent.trim() === 'Change').click(), true)`);
      const setFrom = `document.querySelector('#panel-timeline .timeline-set-from')?.textContent ?? ''`;
      if (version === 2) {
        await expect.poll(() => panel.eval<string>(setFrom), { timeout: 10000 }).toBe(`Set from counter.ts:${WRITTEN_AT}`);
        const button = (target: string) => `document.querySelector('#panel-timeline button[aria-label="Open counter.ts:${WRITTEN_AT} in ${target}"]')`;
        expect(await panel.eval<boolean[]>(`[!!${button('Sources')}, !!${button('editor')}]`)).toEqual([true, true]);
        await panel.eval(`(${button('Sources')}.click(), true)`);
        const devtools = await frontend(port);
        await expectAppSource(devtools, /counter\.ts +this\.value\+\+;/);
        devtools.close();
        (await showPanel(port, 'Aurelia', '/panel.html')).close();
      } else {
        // a check that nothing shows: give a late place time to show
        await app.waitForTimeout(500);
        expect(await panel.eval<string>(setFrom)).toBe('');
      }
      await panel.eval(`(document.querySelector('#panel-timeline .timeline-actions more-menu button[aria-haspopup="menu"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .timeline-restore')`)).toBe(true);
      expect(await panel.eval<string>(`document.querySelector('#panel-timeline .timeline-restore').title`)).toBe(`Set value back to ${start}`);
      await panel.eval(`(document.querySelector('#panel-timeline .timeline-restore').click(), true)`);

      await expect.poll(() => app.evaluate(() => Number(document.querySelector('counter .counter-value')!.textContent))).toBe(start);
      await expect.poll(() => panel.eval<string[]>(CHANGE_ROWS), { timeout: 10000 }).toEqual([`counter.value: ${start} → ${start + 1}`, `counter.value: ${start + 1} → ${start}`]);
      panel.close();
    });
  }
});
