import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// Track updates alone names the click without a link to a row. With the Timeline recording too, a publish names the click that caused it, Caused by,
// Updates, Messaging and Store link back to that click row, and two clicks in one task are two causes. Messaging and Store name the click also when nothing records

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TIMELINE = `${VM}.timelineTab`;
const INSPECTOR = '#panel-components inspector-view';
const COUNTER_ID = `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter')?.id.slice(5)`;
const UPDATES_HEADER = `document.querySelector('${INSPECTOR} [data-section="updates"]')`;
const INSPECTOR_VM = `document.querySelector('${INSPECTOR}').$au['au:resource:custom-element'].viewModel`;
const CAUSE_LINK =
 `document.querySelector('${INSPECTOR} .recent-update-head .cause-words button')`;

type Row = { id: string; layer: string; title: string; cause?: { rowId: string; label: string } };
const hookRows = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().rows as Row[]);
/** Caused by selects the row in the Timeline list, so the panel must have read that row first */
const listed = (panel: Cdp, id: string) => panel.eval<boolean>(`${TIMELINE}.shownItems.some((item) => item.row.id === ${JSON.stringify(id)})`);
const isRecording = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording as boolean);

async function selectCounter(panel: Cdp): Promise<void> {
  await panel.eval(`(${VM}.activeTab = 'components', true)`);
  await expect.poll(() => panel.eval<string>(COUNTER_ID), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COUNTER_ID);
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('counter');
  await expect.poll(() => panel.eval<boolean>(`!!${UPDATES_HEADER}`)).toBe(true);
  if ((await panel.eval<string>(`${UPDATES_HEADER}.getAttribute('aria-expanded')`)) === 'false') await panel.eval(`(${UPDATES_HEADER}.click(), true)`);
}

test.describe('Update causes in real DevTools', () => {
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
    test(`Caused by and Recent updates link to the click row on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getTimeline']);

      await selectCounter(panel);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .recent-updates')?.textContent ?? ''`)).toContain('Track updates is off');
      await panel.eval(`(document.querySelector('${INSPECTOR} .recent-updates button[aria-label="Turn on Track updates"]').click(), true)`);
      // the first click may land before the page turned tracking on
      await expect.poll(async () => {
        await app.locator('counter .increment').first().click();
        return panel.eval<string>(`document.querySelector('${INSPECTOR} .recent-update-head .recent-update-cause')?.textContent.trim() ?? ''`);
      }, { timeout: 10000 }).toBe('click → increment()');
      expect(await panel.eval<string>(`document.querySelector('${INSPECTOR} .recent-update-head .recent-update-cause').title`)).toMatch(/^click button\.increment/);
      expect(await panel.eval<boolean>(`!!${CAUSE_LINK}`)).toBe(false);
      expect(await panel.eval<string>(`document.querySelector('${INSPECTOR} .recent-updates').textContent`)).not.toContain('Record the Timeline');
      expect(await isRecording(app)).toBe(false);
      expect((await hookRows(app)).filter((row) => row.layer !== 'navigation')).toEqual([]);

      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => isRecording(app)).toBe(true);

      // decrement does not publish; increment does, in the same task
      await app.evaluate(() => {
        const counter = document.querySelector('counter')!;
        (counter.querySelector('.decrement') as HTMLButtonElement).click();
        (counter.querySelector('.increment') as HTMLButtonElement).click();
      });
      await expect.poll(async () => (await hookRows(app)).some((row) => row.layer === 'event-bus' && row.title === 'counter:changed'), { timeout: 10000 }).toBe(true);
      const rows = await hookRows(app);
      const clicks = rows.filter((row) => row.layer === 'events' && row.title === 'click');
      const [dec, inc] = clicks.slice(-2);
      const publish = rows.find((row) => row.layer === 'event-bus' && row.title === 'counter:changed')!;
      expect(dec.cause).toBeUndefined();
      expect(inc.cause).toBeUndefined();
      expect(publish.cause).toEqual({ rowId: inc.id, label: expect.stringMatching(/^click button\.increment/) });

      await expect.poll(() => panel.eval<boolean>(`${TIMELINE}.items.some((item) => item.row.id === ${js(publish.id)})`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${TIMELINE}.select(${TIMELINE}.items.find((item) => item.row.id === ${js(publish.id)})), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .cause-line')?.textContent.trim() ?? ''`)).toBe('Caused by click → counter.increment()');
      expect(await panel.eval<string>(`document.querySelector('#panel-timeline .timeline-cause-link').title`)).toBe(`${publish.cause!.label}\nSelect the event that caused this one`);
      await panel.eval(`(document.querySelector('#panel-timeline .timeline-cause-link').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${TIMELINE}.selected?.row.id`)).toBe(inc.id);

      await selectCounter(panel);
      await app.locator('counter .increment').first().click();
      const newestClick = (await hookRows(app)).filter((row) => row.layer === 'events' && row.title === 'click').at(-1)!;
      expect(newestClick.id).not.toBe(inc.id);
      await expect.poll(() => panel.eval<string>(`${INSPECTOR_VM}.recentUpdates[0]?.cause?.rowId ?? ''`), { timeout: 10000 }).toBe(newestClick.id);
      expect(await panel.eval<string>(`${CAUSE_LINK}.textContent.trim()`)).toBe('click → increment()');
      expect(await panel.eval<string>(`${CAUSE_LINK}.title`)).toBe(`${publish.cause!.label}\nShow this event in the Timeline`);
      await panel.eval(`(${CAUSE_LINK}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('timeline');
      await expect.poll(() => panel.eval<string>(`${TIMELINE}.selected?.row.id`)).toBe(newestClick.id);

      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => isRecording(app)).toBe(false);
      panel.close();
    });

    test(`Updates list one click under one head line, with the old and the new value, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getTimeline']);
      await selectCounter(panel);
      await panel.eval(`(document.querySelector('${INSPECTOR} .recent-updates button[aria-label="Turn on Track updates"]').click(), true)`);
      const increment = app.locator('counter .increment').first();
      const rows = `[...(document.querySelector('${INSPECTOR} .recent-update-group')?.querySelectorAll('.recent-update') ?? [])].map((row) => [row.textContent.replace(/\\s+/g, ' ').trim(), row.title])`;
      const valueRow = `${rows}.find(([text]) => text.startsWith('value in text: ')) ?? []`;
      // the first click may land before the page turned tracking on, so it only waits for a recorded write
      await expect.poll(async () => (await increment.click(), panel.eval<string[]>(valueRow)), { timeout: 10000 }).toHaveLength(2);
      // it is the first since tracking started, so its old value comes from the page
      expect((await panel.eval<string[]>(valueRow))[0]).toMatch(/^value in text: \d+ → \d+$/);
      await increment.click();
      const count = Number(await app.locator('counter .counter-value').first().textContent());
      await expect.poll(() => panel.eval<string[]>(valueRow), { timeout: 10000 }).toEqual([`value in text: ${count - 1} → ${count}`, `value in text: ${count - 1} → ${count}`]);
      expect(await panel.eval<string[][]>(rows)).toContainEqual(Array(2).fill(`value in counter-badge.count: ${count - 1} → ${count}`));
      const title = version === 2 ? `doubled in span.title: "Doubled: ${(count - 1) * 2}" → "Doubled: ${count * 2}"` : `doubled in span.title: ${(count - 1) * 2} → ${count * 2}`;
      if (version === 2) expect(await panel.eval<string[][]>(rows)).toContainEqual([title, `Doubled: \${doubled}\n${title}`]);
      else expect(await panel.eval<string[][]>(rows)).toContainEqual([title, title]);

      await panel.eval(`(${UPDATES_HEADER}.click(), true)`);
      // the closed heading and the tree row show one number, 0 here while they differ
      const numbers = `(() => {
        const badge = document.getElementById('tree-' + ${COUNTER_ID}).querySelector('.node-kind.count')?.textContent.trim().split(' ')[0] ?? '';
        const heading = ${UPDATES_HEADER}.querySelector('.section-count')?.textContent.trim() ?? '';
        return heading === badge ? Number(heading) : 0;
      })()`;
      await expect.poll(() => panel.eval<number>(numbers), { timeout: 10000 }).toBeGreaterThan(0);
      const before = await panel.eval<number>(numbers);
      await increment.click();
      await expect.poll(() => panel.eval<number>(numbers), { timeout: 10000 }).toBeGreaterThan(before);
      panel.close();
    });

    test(`Updates name the component of another handler, which the name selects, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getTimeline']);
      await selectCounter(panel);
      await panel.eval(`(document.querySelector('${INSPECTOR} .recent-updates button[aria-label="Turn on Track updates"]').click(), true)`);
      const cause = `document.querySelector('${INSPECTOR} .recent-update-head .recent-update-cause')`;
      // the first click may land before the page turned tracking on
      await expect.poll(async () => {
        await app.locator('.increment-btn').first().click();
        return panel.eval<string>(`${cause}?.textContent.trim() ?? ''`);
      }, { timeout: 10000 }).toBe('click → app.increment()');
      expect(await panel.eval<string[]>(`[...${cause}.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent)`)).toEqual(['app', 'Open increment() of app in Sources', 'Open increment() of app in editor']);
      await panel.eval(`(${cause}.querySelector('.link-btn').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('app');
      panel.close();
    });

    test(`Messaging and Store name the click and its component while nothing records on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getTimeline']);
      const [storeButton, storeWords, owner] = version === 1 ? ['button.add-todo-btn', 'click → app.addTodo()', 'app'] : ['button.store-add-btn', 'click → dispatch addItem in store-panel', 'store-panel'];
      const MESSAGING = `${VM}.messagingTab`;
      const STORE = `${VM}.storeTab`;
      const lineOf = (tab: string) => panel.eval<string>(`document.querySelector('#panel-${tab} .cause-line')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`);

      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording as boolean), { timeout: 10000 }).toBe(true);
      await app.locator('counter .increment').first().click();
      await expect.poll(() => panel.eval<number>(`${MESSAGING}.messages.find((m) => m.name === 'counter:changed')?.seq ?? 0`), { timeout: 10000 }).toBeGreaterThan(0);
      await panel.eval(`(${MESSAGING}.selectMessage(((m) => m.page + '-' + m.seq)(${MESSAGING}.messages.find((m) => m.name === 'counter:changed'))), true)`);
      await expect.poll(() => lineOf('messaging')).toBe('click → counter.increment()');

      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<number>(`${STORE}?.records.length ?? 0`), { timeout: 10000 }).toBeGreaterThan(0);
      await app.locator(storeButton).click();
      await expect.poll(() => panel.eval<boolean>(`${STORE}.records.some((r) => r.cause)`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${STORE}.select(${STORE}.records.find((r) => r.cause).index), true)`);
      await expect.poll(() => lineOf('store')).toBe(storeWords);
      expect(await isRecording(app)).toBe(false);
      expect((await hookRows(app)).filter((row) => row.layer !== 'navigation')).toEqual([]);
      await panel.eval(`(document.querySelector('#panel-store .cause-line .link-btn').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
      await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe(owner);
      panel.close();
    });

    test(`a dispatching button has one name in Timeline, Profiler and Store on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getTimeline', 'getProfilingStatus']);
      const [storeButton, action, owner] = version === 1 ? ['button.add-todo-btn', 'addTodo', 'app'] : ['button.store-increment-btn', 'increment', 'store-panel'];
      // no template of the Aurelia 1 fixture dispatches an action object, so its button reads as one
      if (version === 1)
        await app.evaluate(() => {
          const button = document.querySelector('.add-todo-btn')!;
          const { view } = (button.closest('[aurelia-app]') as any).aurelia.root;
          const binding = view.bindings.find((b: any) => b.target === button && b.sourceExpression);
          const text = "dispatch({product:'notebook',amount:1,note:'for the office',type:'addTodo'})";
          binding.sourceExpression = Object.assign(Object.create(binding.sourceExpression), { toString: () => text });
        });
      const STORE = `${VM}.storeTab`;
      const name = `click → dispatch ${action}`;

      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<number>(`${STORE}?.records.length ?? 0`), { timeout: 10000 }).toBeGreaterThan(0);
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => isRecording(app)).toBe(true);
      const profilerRecord = `document.querySelector('#panel-profiler .record-btn')`;
      await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${profilerRecord}`)).toBe(true);
      await panel.eval(`(${profilerRecord}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${profilerRecord}.getAttribute('aria-pressed')`)).toBe('true');
      await app.locator(storeButton).click();
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
      await panel.eval(`(${profilerRecord}.click(), true)`);

      const activities = `[...document.querySelectorAll('#panel-profiler [role=listbox][aria-label=Activities] [role=option]')].map((o) => o.getAttribute('aria-label').replace(/, [^,]* ms$/, ''))`;
      await expect.poll(() => panel.eval<string[]>(activities), { timeout: 10000 }).toContain(name);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline .timeline-title')].map((el) => el.textContent.trim())`), { timeout: 10000 }).toContain(name);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<boolean>(`${STORE}.records.some((r) => r.cause)`), { timeout: 10000 }).toBe(true);
      expect(await panel.eval<string>(`${STORE}.records.find((r) => r.cause).cause.event`)).toBe(name);
      await panel.eval(`(${STORE}.select(${STORE}.records.find((r) => r.cause).index), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store .cause-line')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`)).toBe(`${name} in ${owner}`);
      panel.close();
    });

    test(`Messaging and Store link the click to its Timeline row on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getTimeline']);
      const storeButton = version === 1 ? 'button.add-todo-btn' : 'button.store-add-btn';
      const MESSAGING = `${VM}.messagingTab`;
      const STORE = `${VM}.storeTab`;

      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGING}`)).toBe(true);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<number>(`${STORE}?.records.length ?? 0`), { timeout: 10000 }).toBeGreaterThan(0);
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => isRecording(app)).toBe(true);

      await app.locator('counter .increment').first().click();
      await app.locator(storeButton).click();
      await expect.poll(async () => (await hookRows(app)).filter((row) => row.layer === 'events' && row.title === 'click').length, { timeout: 10000 }).toBeGreaterThanOrEqual(2);
      const [incClick, storeClick] = (await hookRows(app)).filter((row) => row.layer === 'events' && row.title === 'click').slice(-2);

      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => panel.eval<number>(`${MESSAGING}.messages.find((m) => m.name === 'counter:changed' && m.cause)?.seq ?? 0`), { timeout: 10000 }).toBeGreaterThan(0);
      await panel.eval(`(${MESSAGING}.selectMessage(((m) => m.page + '-' + m.seq)(${MESSAGING}.messages.find((m) => m.name === 'counter:changed' && m.cause))), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-messaging .cause-line')?.textContent.trim() ?? ''`)).toBe('click → counter.increment()');
      await expect.poll(() => listed(panel, incClick.id), { timeout: 10000 }).toBe(true);
      await panel.eval(`(document.querySelector('#panel-messaging .cause-line button').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('timeline');
      await expect.poll(() => panel.eval<string>(`${TIMELINE}.selected?.row.id`)).toBe(incClick.id);

      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<boolean>(`${STORE}.records.some((r) => r.cause)`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${STORE}.select(${STORE}.records.find((r) => r.cause).index), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store .cause-line')?.textContent.trim() ?? ''`)).toBe(version === 1 ? 'click → app.addTodo()' : 'click → dispatch addItem in store-panel');
      await expect.poll(() => listed(panel, storeClick.id), { timeout: 10000 }).toBe(true);
      await panel.eval(`(document.querySelector('#panel-store .cause-line button').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('timeline');
      await expect.poll(() => panel.eval<string>(`${TIMELINE}.selected?.row.id`)).toBe(storeClick.id);
      panel.close();
    });
  }
});
