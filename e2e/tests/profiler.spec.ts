import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

// The cost while not recording, activities, caps and the DevTools-closed stop are unit tests: tests/hook-profiler.spec.ts.
// Open in Sources on a waterfall hook row in real DevTools: tests/router-devtools.spec.ts. The Aurelia 1 Profiler in real DevTools: tests/aurelia1-devtools.spec.ts.

const profilerTab = (panel: Page) => panel.locator('#panel-profiler');
const waterfall = (panel: Page) => profilerTab(panel).getByRole('tree', { name: 'Waterfall' });
/** Presses an entry of the Profiler's More actions menu */
const pressFile = async (tab: Locator, name: string) => {
  await tab.getByRole('button', { name: 'More actions' }).click();
  await tab.getByRole('menuitem', { name }).click();
};
/** Waits until the page's recording holds the activity the test just caused */
const activityRecorded = (app: Page) => expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
/** Event Timing reports a click after its next paint: waits until the page has the entry, which the recording takes on Stop */
const clickTimed = (app: Page) =>
  app.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const observer = new PerformanceObserver((list) => resolve(list.getEntries().some((entry) => entry.name === 'click')));
        observer.observe({ type: 'event', buffered: true, durationThreshold: 104 } as PerformanceObserverInit);
        setTimeout(() => resolve(false), 100);
      }),
  );

test.describe('Profiler tab', () => {
  test('lists a Slow click under Slow interactions with its phases', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.bringToFront();
    const slow = app.locator('.slow-click-btn');
    await slow.scrollIntoViewIfNeeded();
    // trusted input: Event Timing ignores element.click()
    await slow.click();
    await expect.poll(() => clickTimed(app)).toBe(true);
    await panel.bringToFront();
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'false');

    const option = tab.getByRole('listbox', { name: 'Activities' }).getByRole('option', { name: 'Slow interactions (1)' });
    await option.click();
    const rows = tab.getByRole('tree', { name: 'Slow interactions' }).getByRole('treeitem');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toHaveAttribute('aria-label', /^click on button "Slow click", [\d,]+ ms$/);
    await expect(tab.locator('.detail-name')).toHaveText('click on button "Slow click" in app');
    await expect(tab.locator('.profiler-detail-text').first()).toHaveText(/^[\d,]+ ms: input delay [\d,]+ ms, processing [\d,]+ ms, presentation [\d,]+ ms$/);
    await tab.getByRole('button', { name: 'Show activity' }).click();
    await expect(tab.getByRole('listbox', { name: 'Activities' }).locator('[aria-selected="true"]')).toHaveAttribute('aria-label', /^click → slowClick\(\)/);
    await app.close();
    await panel.close();
  });

  test('links a recorded click both ways between the Profiler and the Timeline', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'timeline' });
    const timeline = panel.locator('#panel-timeline');
    const timelineRecord = timeline.locator('button.record-btn');
    await timelineRecord.click();
    await expect(timelineRecord).toHaveAttribute('aria-pressed', 'true');
    await panel.locator('#tab-profiler').click();
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter button.increment');
    await activityRecorded(app);
    await record.click();

    const activity = tab.getByRole('listbox', { name: 'Activities' }).locator('[aria-selected="true"]');
    await expect(activity).toHaveAttribute('aria-label', /^click → increment\(\), /);
    await panel.locator('#tab-timeline').click();
    await expect(timeline.getByRole('option', { name: /, DOM events, click → increment\(\), counter, <?[\d.,]+ ms$/ })).toHaveCount(1);
    await panel.locator('#tab-profiler').click();
    await tab.getByRole('button', { name: 'Show in Timeline: click → increment()' }).click();
    await expect(panel.locator('#tab-timeline')).toHaveAttribute('aria-selected', 'true');
    await expect(timeline.getByRole('listbox', { name: 'Timeline events' }).locator('[aria-selected="true"]')).toHaveAttribute('aria-label', /, DOM events, click → increment\(\), counter, <?[\d.,]+ ms$/);

    await timeline.getByRole('button', { name: 'Show in Profiler: click' }).click();
    await expect(panel.locator('#tab-profiler')).toHaveAttribute('aria-selected', 'true');
    await expect(activity).toHaveAttribute('aria-label', /^click → increment\(\), /);
    await expect(waterfall(panel).locator('[aria-selected="true"]')).toHaveAttribute('aria-label', /^(app|counter): \d+ updates?, /);
    await app.close();
    await panel.close();
  });

  test('records a click, draws the counter updates, ranks the counter and shows it in Components', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    await expect(tab).toContainText('Press Record, use the app, then press Stop to see where the time went.');

    const record = tab.locator('button.record-btn');
    await expect(tab.getByRole('button', { name: 'Clear' })).toBeDisabled();
    await expect(tab.getByRole('button', { name: 'Waterfall' })).toHaveCount(0);
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter button.increment');
    await expect(tab.getByRole('status')).toContainText(/Recording… \d+ s, \d+ activit(y|ies)/);
    await activityRecorded(app);
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'false');

    const activities = tab.getByRole('listbox', { name: 'Activities' }).getByRole('option');
    await expect(activities.first()).toBeVisible();
    await expect(tab.getByRole('listbox', { name: 'Activities' }).locator('[aria-selected="true"]')).toHaveAttribute('aria-label', /^click → increment\(\), <?[\d.,]+ ms$/);
    const counterRow = waterfall(panel).getByRole('treeitem', { name: /^counter: 3 updates, <?[\d.,]+ ms$/ });
    await expect(counterRow).toBeVisible();

    await tab.getByRole('button', { name: 'Ranked' }).click();
    await expect(tab.getByRole('listbox', { name: 'Ranked components' }).getByRole('option', { name: /^counter(, |$)/ })).toBeVisible();

    await tab.getByRole('button', { name: 'Waterfall' }).click();
    await counterRow.click();
    await expect(tab.locator('.detail-name')).toHaveText('counter');
    await expect(tab.locator('.detail-meta')).toHaveText(/^3 binding updates · <?[\d.,]+ ms$/);
    await tab.getByRole('button', { name: 'Select in Components' }).click();
    await expect(panel.locator('#tab-components')).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toHaveAttribute('aria-label', /^counter/);
    await app.close();
    await panel.close();
  });

  test('nests the user-detail request under loading() and shows its URL', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-name')).not.toBeEmpty();
    await activityRecorded(app);
    await record.click();

    await expect(tab.getByRole('listbox', { name: 'Activities' }).locator('[aria-selected="true"]')).toHaveAttribute('aria-label', /^Navigation to \/users\/1, <?[\d.,]+ ms$/);
    const loading = waterfall(panel).getByRole('treeitem', { name: /^user-detail loading\(\), / });
    const request = waterfall(panel).getByRole('treeitem', { name: /^GET \/users\/1\.json, / });
    const level = Number(await loading.getAttribute('aria-level'));
    await expect(request).toHaveAttribute('aria-level', String(level + 1));
    const ids = await waterfall(panel).getByRole('treeitem').evaluateAll((items) => items.map((i) => i.id));
    expect(ids.indexOf((await request.getAttribute('id'))!)).toBeGreaterThan(ids.indexOf((await loading.getAttribute('id'))!));

    await request.click();
    const lines = tab.locator('.profiler-detail-text');
    const heading = tab.locator('.detail-name');
    const meta = tab.locator('.detail-meta');
    await expect(heading).toHaveText('GET /users/1.json');
    await expect(meta).toHaveText(/^200 · <?[\d.,]+ ms · started in user-detail loading\(\) · read <?[\d.,]+ ms$/);
    await expect(lines.nth(0)).toHaveText('http://localhost:4192/users/1.json');
    await expect(tab.getByRole('button', { name: 'Copy URL' })).toBeVisible();

    await loading.click();
    await expect(heading).toHaveText('user-detail');
    await expect(meta).toHaveText(/^loading\(\) · <?[\d.,]+ ms( · own <?[\d.,]+ ms)?( · updates inside <?[\d.,]+ ms)?( · waiting <?[\d.,]+ ms)?$/);
    await expect(lines.first()).toHaveText(/^waits for GET \/users\/1\.json /);
    await expect(tab.getByRole('button', { name: 'Open user-detail.loading() in Sources' })).toBeVisible();

    await tab.getByRole('toolbar', { name: 'Row types' }).getByRole('button', { name: 'Requests' }).click();
    await expect(request).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('saves a profile, clears it and loads the saved file back', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-name')).not.toBeEmpty();
    await activityRecorded(app);
    await record.click();

    const names = tab.getByRole('listbox', { name: 'Activities' }).locator('.profiler-activity-text');
    await expect(names.first()).toBeVisible();
    const recorded = await names.allTextContents();
    expect(recorded).toContain('Navigation to /users/1');
    const [download] = await Promise.all([panel.waitForEvent('download'), pressFile(tab, 'Save')]);
    const name = download.suggestedFilename();
    expect(name).toMatch(/^aurelia-profile-localhost-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);

    await tab.getByRole('button', { name: 'Clear' }).click();
    await expect(names).toHaveCount(0);
    const [chooser] = await Promise.all([panel.waitForEvent('filechooser'), pressFile(tab, 'Load…')]);
    await chooser.setFiles({ name, mimeType: 'application/json', buffer: readFileSync(await download.path()) });
    await expect(names).toHaveText(recorded);
    const line = (await tab.locator('.profiler-loaded [role="status"]').textContent())!;
    expect(line.startsWith(`Loaded from ${name} (saved `)).toBe(true);
    expect(line).toMatch(/\(saved \d{4}-\d{2}-\d{2} \d{2}:\d{2} from http:\/\/localhost:4192\/\)\.$/);
    await waterfall(panel).getByRole('treeitem', { name: /^user-detail loading\(\), / }).click();
    await expect(tab.getByRole('button', { name: 'Select in Components' })).toHaveAttribute('title', 'Not available for a loaded profile');
    await tab.getByRole('button', { name: 'Close' }).click();
    await expect(tab.locator('.profiler-loaded')).toHaveCount(0);
    await expect(names).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('compares a second recording with the saved first one', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    const names = tab.getByRole('listbox', { name: 'Activities' }).locator('.profiler-activity-text');
    const recordUser1 = async () => {
      await record.click();
      await expect(record).toHaveAttribute('aria-pressed', 'true');
      await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
      await expect(app.locator('p.user-name')).not.toBeEmpty();
      await activityRecorded(app);
      await record.click();
      await expect(names.first()).toBeVisible();
    };
    await recordUser1();
    const [download] = await Promise.all([panel.waitForEvent('download'), pressFile(tab, 'Save')]);
    const name = download.suggestedFilename();
    const buffer = readFileSync(await download.path());

    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('about'));
    await expect(app.locator('p.about-page')).toBeVisible();
    await recordUser1();
    await tab.getByRole('listbox', { name: 'Activities' }).getByRole('option', { name: /^Navigation to \/users\/1/ }).click();
    const [chooser] = await Promise.all([panel.waitForEvent('filechooser'), pressFile(tab, 'Compare…')]);
    await chooser.setFiles({ name, mimeType: 'application/json', buffer });

    const line = tab.locator('.profiler-comparing [role="status"]');
    await expect(line).toContainText(`Comparing with ${name} (saved `);
    await expect(line).toContainText(' from http://localhost:4192/).');
    const compared = tab.locator('select.profiler-compared-with');
    expect(await compared.evaluate((s: HTMLSelectElement) => s.options[s.selectedIndex].text)).toMatch(/^Navigation to \/users\/1/);
    await expect(waterfall(panel)).toHaveCount(0);
    const table = tab.getByRole('table', { name: 'Differences' });
    const row = table
      .getByRole('row')
      .filter({ has: panel.getByRole('rowheader', { name: 'user-detail', exact: true }) })
      .filter({ has: panel.getByRole('cell', { name: 'activate', exact: true }) });
    // an activate that took the same time in both runs folds into "<n> unchanged"
    await expect(row.or(table.locator('.profiler-compare-unchanged')).first()).toBeVisible();
    if (await row.count()) {
      await expect(row.getByRole('cell').nth(1)).toHaveText(/^(<0\.1|\d+(\.\d)?) ms$/);
      await expect(row.getByRole('cell').nth(2)).toHaveText(/^(<0\.1|\d+(\.\d)?) ms$/);
    }
    await expect(table.getByRole('cell', { name: 'Slow interactions' })).toHaveCount(0);

    await tab.getByRole('button', { name: 'Close comparison' }).click();
    await expect(table).toHaveCount(0);
    await expect(waterfall(panel)).toBeVisible();
    await app.close();
    await panel.close();
  });

  test('Chip underline and narrow keys in Chrome: a pressed chip is underlined in its type colour and the keys hide below 420 px', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', width: 760 });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-name')).not.toBeEmpty();
    await activityRecorded(app);
    await record.click();

    const legend = tab.getByRole('toolbar', { name: 'Row types' });
    const chip = legend.getByRole('button', { name: 'Requests' });
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(chip.locator('.wf-swatch')).toHaveCount(0);
    const colours = await chip.evaluate((el) => {
      const style = getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.color = style.getPropertyValue('--wf-color');
      el.append(probe);
      const type = getComputedStyle(probe).color;
      probe.remove();
      return { underline: style.borderBottomColor, type };
    });
    expect(colours.underline).toBe(colours.type);
    const key = legend.locator('.wf-key').first();
    await expect(key).toBeVisible();
    expect(await key.evaluate((el) => getComputedStyle(el).borderLeftStyle)).toBe('solid');

    await panel.setViewportSize({ width: 400, height: 720 });
    await expect(legend.locator('.wf-key:visible')).toHaveCount(0);
    const zoom = tab.getByRole('group', { name: 'Zoom' });
    await expect(zoom.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(zoom.getByRole('button', { name: 'Zoom in' })).toHaveText('');
    await expect(zoom.getByRole('button', { name: /^(Zoom out|Fit)$/ })).toHaveCount(0);
    await zoom.getByRole('button', { name: 'Zoom in' }).click();
    await expect(zoom.getByRole('button', { name: 'Zoom out' })).toBeVisible();
    await expect(zoom.getByRole('button', { name: 'Fit' })).toBeVisible();
    await app.close();
    await panel.close();
  });

  test('draws the time a hook waited as a hatched part', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', url: '/?slow' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await clickInPage(app, '.toggle-panel-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, '.toggle-panel-btn');
    // controller state 2 is activated: attaching's 60 ms are over
    await expect.poll(() => app.evaluate(() => (document.querySelector('toggled-panel') as any)?.$au?.['au:resource:custom-element']?.state)).toBe(2);
    await record.click();

    const row = waterfall(panel).getByRole('treeitem', { name: /^toggled-panel activate, <?[\d.,]+ ms, waiting (\d{2,}|[6-9]\.\d) ms$/ });
    await expect(row.locator('.wf-wait')).toHaveCount(1);
    await row.click();
    await expect(tab.locator('.detail-name')).toHaveText('toggled-panel');
    await expect(tab.locator('.detail-meta')).toHaveText(/^activate · <?[\d.,]+ ms( · own <?[\d.,]+ ms)?( · Aurelia <?[\d.,]+ ms)?( · updates inside <?[\d.,]+ ms)? · waiting <?[\d.,]+ ms( · parent \S+)?$/);

    await tab.getByRole('button', { name: 'Ranked' }).click();
    await expect(tab.getByRole('button', { name: 'By component' })).toHaveAttribute('aria-pressed', 'true');
    await expect(tab.getByRole('button', { name: 'By instance' })).toHaveAttribute('aria-pressed', 'false');
    await expect(tab.locator('.ranked-head .ranked-sort:visible')).toHaveText(['Component', 'Instances', 'Updates', 'Time', 'Own time', 'Waiting', 'Requests']);
    const option = tab.getByRole('listbox', { name: 'Ranked components' }).getByRole('option', { name: /^toggled-panel,/ });
    await expect(option).toHaveAttribute('aria-label', /, waiting (\d{2,}|[6-9]\.\d) ms/);
    await app.close();
    await panel.close();
  });

  test('shows the Ranked own time of a row as a key number, apart from the activation own time', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('about'));
    await expect(app.locator('about-page')).toHaveCount(1);
    await activityRecorded(app);
    await record.click();

    await tab.getByRole('button', { name: 'Ranked' }).click();
    await tab.getByRole('button', { name: 'By instance' }).click();
    const option = tab.getByRole('listbox', { name: 'Ranked components' }).getByRole('option', { name: /^about-page,/ });
    const own = (await option.locator('.ranked-own').textContent())!.trim();
    await option.click();
    const region = tab.getByRole('region', { name: 'Selected row' });
    await expect(region.getByRole('heading', { level: 3 })).toHaveText('about-page');
    await expect(region.locator('.profiler-numbers > div').filter({ hasText: 'Own time' }).locator('dd')).toHaveText(own);
    await expect(region.locator('.profiler-share')).toHaveText(/^(<1|\d+) % of all component time in this activity$/);
    await expect(region).not.toContainText('Selected row');
    await expect(region.locator('.profiler-detail-text').filter({ hasText: ' · activate · ' })).toHaveText(/^about-page · activate · <?[\d.,]+ ms · own <?[\d.,]+ ms/);
    await app.close();
    await panel.close();
  });

  for (const fixture of [{ version: 2, url: '/' }, { version: 1, url: 'http://localhost:4175/' }]) {
    test(`Aurelia ${fixture.version}: All activities adds up the recording, sorts by a header and keeps Component and Time at 280 px`, async ({ context, extensionId }) => {
      const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', url: fixture.url, version: fixture.version, width: 1280 });
      const tab = profilerTab(panel);
      const record = tab.locator('button.record-btn');
      await record.click();
      await expect(record).toHaveAttribute('aria-pressed', 'true');
      const recorded = () => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number);
      for (let i = 1; i <= 2; i++) {
        // a single update can take less than the clock's 0.1 ms, and a recording without time has no share
        for (let n = 0; n < 15; n++) await clickInPage(app, 'counter button.increment');
        await expect.poll(recorded).toBeGreaterThanOrEqual(i);
        // an activity ends 100 ms after its last work; a click before that would join it
        await app.waitForTimeout(400);
      }
      await record.click();

      const activities = tab.getByRole('listbox', { name: 'Activities' });
      await activities.getByRole('option', { name: 'All activities' }).click();
      await expect(activities.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
      await expect(tab.getByRole('button', { name: 'Waterfall' })).toHaveAttribute('aria-disabled', 'true');
      const rows = tab.getByRole('listbox', { name: 'Ranked components' }).getByRole('option');
      const counter = rows.filter({ has: panel.locator('.ranked-name', { hasText: /^counter$/ }) });
      const updates = async () => Number(await counter.locator('.ranked-updates').textContent());
      const total = await updates();

      const head = tab.locator('.ranked-head');
      await expect(head.getByRole('button', { name: 'Time, sorted descending' })).toBeVisible();
      await head.getByRole('button', { name: 'Updates' }).click();
      const column = async () => (await rows.locator('.ranked-updates').allTextContents()).map((t) => Number(t) || 0);
      expect(await column()).toEqual([...(await column())].sort((a, b) => b - a));
      await head.getByRole('button', { name: 'Updates, sorted descending' }).press('Enter');
      await expect(head.getByRole('button', { name: 'Updates, sorted ascending' })).toBeFocused();
      expect(await column()).toEqual([...(await column())].sort((a, b) => a - b));

      await counter.click();
      await expect(tab.locator('.profiler-share')).toHaveText(/ % of all component time in this recording$/);
      await panel.setViewportSize({ width: 280, height: 600 });
      await expect(head.locator('.ranked-sort:visible')).toHaveText(['Component', 'Time']);
      expect(await tab.locator('.profiler-ranked-view').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

      await activities.getByRole('option', { name: /increment/ }).first().click();
      await tab.getByRole('button', { name: 'Ranked' }).click();
      expect(await updates()).toBeLessThan(total);
      await app.close();
      await panel.close();
    });
  }

  test('stacks the activities above the waterfall at 360 px without a horizontal scroll', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', width: 360 });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter button.increment');
    await activityRecorded(app);
    await record.click();
    const list = await tab.getByRole('listbox', { name: 'Activities' }).boundingBox();
    const tree = await waterfall(panel).boundingBox();
    expect(list!.y + list!.height).toBeLessThanOrEqual(tree!.y + 1);
    await tab.getByRole('button', { name: 'Zoom in' }).click();
    expect(await tab.locator('.profiler-tab').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await app.close();
    await panel.close();
  });

  test('Narrow list height: at 360 px the Activities list is at most 3 rows high and the waterfall gets the rest', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', width: 360 });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter button.increment');
    await activityRecorded(app);
    await record.click();
    const listbox = tab.getByRole('listbox', { name: 'Activities' });
    const row = await listbox.getByRole('option').first().boundingBox();
    const list = await listbox.boundingBox();
    const tree = await tab.locator('.profiler-main .split > .split-end').boundingBox();
    expect(list!.height).toBeLessThanOrEqual(row!.height * 3 + 1);
    expect(tree!.height).toBeGreaterThan(list!.height);
    await app.close();
    await panel.close();
  });

  test('Narrow list grows: at 360 px ArrowDown on the separator makes the Activities list taller', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', width: 360 });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter button.increment');
    await activityRecorded(app);
    await record.click();
    const listbox = tab.getByRole('listbox', { name: 'Activities' });
    const separator = tab.getByRole('separator', { name: 'Resize activity list' });
    const before = (await listbox.boundingBox())!.height;
    await separator.focus();
    for (let i = 0; i < 3; i++) await separator.press('ArrowDown');
    await expect.poll(async () => Math.round((await listbox.boundingBox())!.height - before)).toBe(48);
    const main = (await tab.locator('.profiler-main .split').boundingBox())!.height;
    const shown = (await listbox.boundingBox())!.height;
    expect(Math.abs(Number(await separator.getAttribute('aria-valuenow')) - (shown / main) * 100)).toBeLessThanOrEqual(1);
    await app.close();
    await panel.close();
  });

  test('wraps the Selected row lines of a request at 360 px instead of cutting them', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', width: 360 });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-name')).not.toBeEmpty();
    await activityRecorded(app);
    await record.click();
    await waterfall(panel).getByRole('treeitem', { name: /^GET \/users\/1\.json, / }).click();
    const region = tab.getByRole('region', { name: 'Selected row' });
    await expect(region.locator('.profiler-detail-text').first()).toHaveText('http://localhost:4192/users/1.json');
    expect(await region.evaluate((el) => ({
      cut: [el, ...el.querySelectorAll('*')].filter((e) => getComputedStyle(e).textOverflow === 'ellipsis' && getComputedStyle(e).whiteSpace === 'nowrap').length,
      fits: el.scrollWidth <= el.clientWidth,
    }))).toEqual({ cut: 0, fits: true });
    await app.close();
    await panel.close();
  });

  test('shows the selected row at once under the waterfall and zooms with Ctrl+wheel at 800 × 600', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    await panel.setViewportSize({ width: 800, height: 600 });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter button.increment');
    await activityRecorded(app);
    await record.click();

    const region = tab.getByRole('region', { name: 'Selected row' });
    await expect(region).toBeInViewport({ ratio: 1 });
    await expect(region.getByRole('button', { name: 'Select in Components' })).toBeVisible();
    const legend = await tab.getByRole('toolbar', { name: 'Row types' }).boundingBox();
    const tree = await waterfall(panel).boundingBox();
    expect(legend!.y + legend!.height).toBeLessThanOrEqual(tree!.y + 1);
    await expect(tab.getByRole('button', { name: 'Zoom in' })).toHaveAttribute('title', 'Zoom in (+, or Ctrl+wheel)');

    const ticks = tab.locator('.wf-tick');
    await expect(ticks.first()).toHaveText('0 ms');
    expect(await tab.locator('.wf-ms').allTextContents()).not.toContain('0 ms');
    const before = await ticks.count();
    const track = tab.locator('.wf-ruler .wf-track');
    const box = (await waterfall(panel).boundingBox())!;
    const x = box.x + box.width * 0.75;
    const at = async () => {
      const t = (await track.boundingBox())!;
      return (x - t.x) / t.width;
    };
    const share = await at();
    await panel.mouse.move(x, box.y + 10);
    await panel.keyboard.down('Control');
    await panel.mouse.wheel(0, -400);
    await panel.keyboard.up('Control');
    await expect.poll(() => ticks.count()).toBeGreaterThan(before);
    const width = (await track.boundingBox())!.width;
    expect(Math.abs((await at()) - share) * width).toBeLessThan(2);
    await expect(tab.getByRole('button', { name: 'Fit' })).toBeEnabled();
    await app.close();
    await panel.close();
  });

  test('Ctrl+E records only while the Profiler tab is shown', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const record = profilerTab(panel).locator('button.record-btn');
    // the key presses the shown button, and a tab that was just chosen has none until it is rendered
    await expect(record).toBeVisible();
    await panel.keyboard.press('Control+e');
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await panel.keyboard.press('Control+e');
    await expect(record).toHaveAttribute('aria-pressed', 'false');
    await expect(profilerTab(panel)).toContainText('Nothing was recorded. Use the app while recording.');

    await panel.evaluate(() => ((window as any).__vm.activeTab = 'timeline'));
    await expect(panel.locator('#panel-timeline').getByRole('button', { name: 'Record', exact: true })).toBeVisible();
    await panel.keyboard.press('Control+e');
    await expect(panel.locator('#panel-timeline').getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().recording)).toBe(false);
    await app.close();
    await panel.close();
  });
});
