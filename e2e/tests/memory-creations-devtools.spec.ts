import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { frontend, launchWithDevTools, pressArrow, pressSpace, showPanel, SOURCES_SELECTION, type Cdp } from '../helpers/devtools-cdp';
import { misplaced, sectionIndents, type SectionIndent } from '../helpers/indent';

// Record creations samples where Aurelia creates components, views, bindings and subscriptions (round 51 item 8)

const js = JSON.stringify;
const TAB = '#panel-memory';
const RECORD = `document.querySelector('${TAB} .memory-record-btn')`;
const SECTION = `document.querySelector('${TAB} .memory-creations')`;
const TOTALS = `document.querySelector('footer[aria-label="Status"] .status-item')?.textContent.trim() ?? ''`;
const CELLS = `[...document.querySelectorAll('${TAB} creation-flame [role=treeitem]')]`;
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);

const FRAMEWORK = `document.querySelector('${TAB} .flame-framework-chip')`;

// Aurelia 2 renders the new row inside addUser; Aurelia 1 repeats it from a microtask, so its stacks hold only framework frames, shown once the chip Framework is on
const FIXTURES = [
  ['Aurelia 2', 'http://localhost:4192/', /addUser$/, /\/src\/app\.ts .*(this\.users\.push|addUser)/, true],
  ['Aurelia 1', 'http://localhost:4175/', /^Repeat\.insertView$/, /aurelia-templating-resources\.js .*viewFactory\.create/, false],
] as const;

test.describe('Memory tab Record creations in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openMemory(url: string): Promise<{ app: Page; panel: Cdp }> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && [...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === 'Memory')`), { timeout: 15000 }).toBe(true);
    await showTab(panel, 'Memory');
    await expect.poll(() => panel.eval<boolean>(`!!${RECORD}`)).toBe(true);
    expect(await panel.eval<boolean>(`!!${SECTION}`)).toBe(false);
    return { app, panel };
  }

  async function record(panel: Cdp, act: () => Promise<void>): Promise<string> {
    await panel.eval(`(${RECORD}.click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('true');
    expect(await panel.eval<string[]>(`[${RECORD}.textContent.trim(), ${RECORD}.title]`)).toEqual(['Stop', 'Stop recording creations (Ctrl+E)']);
    const leak = `document.querySelector('${TAB} .memory-leak-btn')`;
    expect(await panel.eval(`(${leak}.focus(), ${leak}.click(), [document.activeElement === ${leak}, ${leak}.getAttribute('aria-disabled'), ${leak}.title, !!document.querySelector('${TAB} leak-check')])`)).toEqual([true, 'true', 'Stop recording creations first', false]);
    await act();
    await expect.poll(() => panel.eval<string>(TOTALS)).toMatch(/^Recording… /);
    await panel.eval(`(${RECORD}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${TAB} creation-flame')`)).toBe(true);
    expect(await panel.eval<string>(`${RECORD}.textContent.trim()`)).toBe('Record creations');
    return panel.eval<string>(TOTALS);
  }

  const recordAddUser = (app: Page, panel: Cdp) => record(panel, async () => {
    for (let i = 0; i < 3; i++) await app.click('.add-user-btn');
  });

  for (const [name, url, frame, opened, appFrame] of FIXTURES) {
    test(`${name}: Record and stop shows totals for every kind and a flame graph`, async () => {
      const { app, panel } = await openMemory(url);
      const totals = await recordAddUser(app, panel);
      const [components, views, bindings] = [/([\d,]+) components?/, /([\d,]+) views?/, /([\d,]+) bindings?/].map((re) => Number(re.exec(totals)?.[1].replace(/,/g, '') ?? 0));
      expect(components).toBeGreaterThan(0);
      expect(views).toBeGreaterThan(0);
      expect(bindings).toBeGreaterThan(0);
      expect(await panel.eval<number>(`${CELLS}.length`)).toBeGreaterThan(0);
      expect(await panel.eval<string[]>(`[...document.querySelectorAll('${TAB} .flame-kinds button[aria-disabled="true"]')].map((b) => b.textContent.trim())`)).toEqual([]);
      expect(await panel.eval<number>(`Math.round(${SECTION}.getBoundingClientRect().top - document.querySelector('${TAB} .memory-toolbar').getBoundingClientRect().bottom)`)).toBe(0);
      expect(misplaced(await panel.eval<SectionIndent[]>(sectionIndents(TAB)))).toEqual([]);
      const kinds = `[...document.querySelectorAll('${TAB} .flame-kinds .layer-chip')]`;
      await panel.eval(`(${kinds}[2].click(), true)`);
      await expect.poll(() => panel.eval<string[]>(`${kinds}.map((chip) => chip.getAttribute('aria-pressed'))`)).toEqual(['false', 'false', 'true', 'false', 'false']);
      const clear = `document.querySelector('${TAB} .memory-clear')`;
      expect(await panel.eval<string>(`${clear}.title`)).toBe('Clear snapshots and creations (Ctrl+L)');
      await panel.eval(`(${clear}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${clear}.title`)).toBe('Nothing to clear (Ctrl+L)');
      await expect.poll(() => panel.eval<boolean>(`!!${SECTION}`)).toBe(false);
      panel.close();
    });

    test(`${name}: a reload ends the recording, and Record creations works in the new page`, async () => {
      const { app, panel } = await openMemory(url);
      await panel.eval(`(${RECORD}.click(), true)`);
      await expect.poll(() => panel.eval<string | null>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('true');
      await app.reload();
      await expect.poll(() => panel.eval<string>(`document.querySelector('${TAB} .memory-creations-message')?.textContent.trim() ?? ''`), { timeout: 15000 }).toBe('Recording stopped: page reloaded');
      expect(await panel.eval<string>(`${SECTION}.querySelector('.section-body').textContent.trim()`)).toBe('Recording stopped: page reloaded');
      await expect(app.locator('user-card').first()).toBeVisible();
      expect(await recordAddUser(app, panel)).toMatch(/[1-9][\d,]* components?/);
      panel.close();
    });

    test(`${name}: a selected frame opens in Sources at its line`, async () => {
      const { app, panel } = await openMemory(url);
      await recordAddUser(app, panel);
      if (!appFrame) await panel.eval(`(${FRAMEWORK}.click(), true)`);
      const cell = `${CELLS}.find((c) => ${frame}.test(c.dataset.name))`;
      await expect.poll(() => panel.eval<boolean>(`!!${cell}`), { message: await panel.eval<string>(`${CELLS}.map((c) => c.dataset.name).join(', ')`) }).toBe(true);
      await panel.eval(`(${cell}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${TAB} .flame-detail .nav-sources')`)).toBe(true);
      expect(await panel.eval<boolean>(`!!document.querySelector('${TAB} .flame-detail .nav-editor')`)).toBe(appFrame);
      await panel.eval(`(document.querySelector('${TAB} .flame-detail .nav-sources').click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(opened);
      devtools.close();
      panel.close();
    });

    test(`${name}: Space and the arrows do not scroll the tab around the graph`, async () => {
      const { app, panel } = await openMemory(url);
      await recordAddUser(app, panel);
      const body = `document.querySelector('${TAB} .memory-body')`;
      const state = `({ top: ${body}.scrollTop, focused: ${CELLS}.indexOf(document.activeElement) })`;
      await panel.eval(`(${CELLS}[0].click(), ${body}.querySelector('.flame-graph').style.marginBottom = '2000px', true)`);
      await expect.poll(() => panel.eval<boolean>(`${body}.scrollHeight > ${body}.clientHeight`)).toBe(true);
      await panel.eval(`(${CELLS}[0].focus(), ${body}.scrollTop = 20, true)`);
      await pressSpace(panel);
      expect(await panel.eval(state)).toEqual({ top: 20, focused: 0 });
      await pressArrow(panel, 'ArrowUp');
      expect(await panel.eval(state)).toEqual({ top: 20, focused: 0 });
      panel.close();
    });

    test(`${name}: with the chip Framework off, every cell is an app frame or a Framework cell`, async () => {
      const { app, panel } = await openMemory(`${url}?profile`);
      await record(panel, async () => {
        await app.click('.add-user-btn');
        await app.locator('.profile-card-btn').scrollIntoViewIfNeeded();
        await app.click('.profile-card-btn');
      });
      expect(await panel.eval<string[]>(`[${FRAMEWORK}.textContent.trim(), ${FRAMEWORK}.getAttribute('aria-pressed')]`)).toEqual(['Framework', 'false']);
      const cells = await panel.eval<Array<{ name: string; framework: boolean }>>(`${CELLS}.map((c) => ({ name: c.dataset.name, framework: c.classList.contains('flame-framework') }))`);
      const frameworkCells = cells.filter((c) => c.framework).map((c) => c.name);
      expect(frameworkCells.length).toBeGreaterThan(0);
      expect(frameworkCells.every((n) => /^Framework( \((router|templating|binding|DI)\))?$/.test(n))).toBe(true);
      expect(cells.some((c) => /Controller|astEvaluate|_Batch|Repeat\.|ViewFactory|insertView/.test(c.name))).toBe(false);
      if (appFrame) expect(cells.some((c) => !c.framework && /addUser$/.test(c.name))).toBe(true);
      else expect(cells.every((c) => c.framework || c.name === '…')).toBe(true);
      await panel.eval(`(${CELLS}.find((c) => c.dataset.name.startsWith('Framework')).click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${TAB} .flame-detail-creator')?.textContent.trim() ?? ''`)).toMatch(/^created by the framework/);
      expect(await panel.eval<boolean>(`!!document.querySelector('${TAB} .flame-detail .open-actions')`)).toBe(false);
      panel.close();
    });
  }
});
