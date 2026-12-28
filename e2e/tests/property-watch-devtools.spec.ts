import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { lineIn } from '../helpers/fixture-line';
import { connect, expectAppSource, expectConsoleOpensWriter, WRITERS, launchWithDevTools, realKey, SELECTED_PANEL, frontend, showPanel, targets, slowRate, type Cdp } from '../helpers/devtools-cdp';

// Real DevTools path on the production fixture build: the page console and the debugger pause are read
// from the inspected page target over CDP, the row menu and keys are driven in the real Aurelia panel.

const PROD_URL = 'http://localhost:4174/';
const PREFIX_STYLE = 'color:#c8017f;font-weight:600';
// the page sends the writer's frame as an Error, whose description CDP gives
const PLACE = expect.stringMatching(/^ \n {4}at \S*increment \(http:\/\/localhost:4174\/assets\/\S+:\d+:\d+\)$/);
const HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const C = '#panel-components';

const js = JSON.stringify;
const ROW_ID = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const row = (name: string) =>
  `[...document.querySelectorAll(${js(`${C} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const moreButton = (name: string) => `${row(name)}?.querySelector(${js(`button[aria-label="More actions for ${name}"]`)})`;
const menuItem = (label: string) => `[...document.querySelectorAll(${js(`${C} [role=menu] [role^=menuitem]`)})].find((i) => i.textContent.trim() === ${js(label)})`;
// after a change whose line is known, "set from <file>:<line>" stands in place of "logs changes"
const BADGE: Record<string, RegExp> = { 'Log changes to console': /^(logs changes|set from)/, 'Pause when it changes': /pauses on change/ };
const WRITTEN_AT = lineIn('aurelia-app/src/components/counter.ts', 'this.value++');

async function pageTarget(port: string, url: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.type === 'page' && t.url.startsWith(url)))).toBeTruthy();
  const page = await connect(target!.webSocketDebuggerUrl);
  await page.send('Runtime.enable');
  return page;
}

function watchLines(page: Cdp) {
  const lines: unknown[][] = [];
  page.on('Runtime.consoleAPICalled', (event) => {
    const args = event.args.map((a: any) => ('value' in a ? a.value : a.description));
    if (event.type === 'log' && String(args[0]).includes('counter.value:')) lines.push(args);
  });
  return lines;
}

async function openCounter(context: BrowserContext, port: string, url = PROD_URL) {
  const app: Page = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('counter').first()).toBeVisible();
  const page = await pageTarget(port, url);
  const lines = watchLines(page);
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<string>(ROW_ID('counter')), { timeout: 10000 }).toBeTruthy();
  const counterId = await panel.eval<string>(ROW_ID('counter'));
  await panel.eval(`(document.getElementById('tree-${counterId}').querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${moreButton('value')}`), { timeout: 10000 }).toBe(true);
  const badge = () => panel.eval<string>(`${row('value')}?.querySelector('.watch-badge')?.textContent.trim() ?? ''`);
  const pressed = async (label: string) => String(BADGE[label].test(await badge()));
  const choose = async (label: string) => {
    await panel.eval(`(${moreButton('value')}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${menuItem(label)}`)).toBe(true);
    await panel.eval(`(${menuItem(label)}.click(), true)`);
  };
  const shown = () => panel.eval<string>(`${row('value')}.querySelector('.property-value')?.textContent.trim()`);
  return { app, page, lines, panel, badge, pressed, shown, choose };
}

const KEYS = { Tab: 9, Enter: 13, ArrowDown: 40 } as const;
async function pressKey(cdp: Cdp, key: keyof typeof KEYS) {
  const base = { code: key, key, windowsVirtualKeyCode: KEYS[key] };
  await cdp.send('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...base, ...(key === 'Enter' ? { text: '\r' } : {}) });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}
// Records each panel eval that answered an error or threw, so a failing notice check names the call behind it
const RECORD_EVAL_ERRORS = `(() => {
  const errors = (window.__evalErrors = []);
  const iw = chrome.devtools.inspectedWindow;
  const original = iw.eval.bind(iw);
  iw.eval = (expression, ...rest) => {
    const i = rest.findIndex((a) => typeof a === 'function');
    if (i < 0) return original(expression, ...rest);
    const done = rest[i];
    rest[i] = (result, exception) => {
      if (exception || (result && typeof result === 'object' && 'error' in result)) errors.push({ call: String(expression).slice(0, 200), error: exception ?? result.error });
      done(result, exception);
    };
    return original(expression, ...rest);
  };
  return true;
})()`;

const focusedLabel = `(document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent.trim())`;

test.describe('Watch and Break in real DevTools (production build)', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('W on the focused value row watches it: one console line per change, none after W again', async () => {
    const { app, lines, panel, pressed } = await openCounter(context, port);

    await panel.eval(`(${row('value')}.focus(), true)`);
    await realKey(panel, 'KeyW', 'w', 0);
    await expect.poll(() => pressed('Log changes to console')).toBe('true');
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();

    await app.locator('counter').first().locator('.increment').click();
    await expect.poll(() => lines.length).toBe(1);
    expect(lines[0]).toEqual(['%c[Aurelia DevTools]%c counter.value:', PREFIX_STYLE, '', 0, '→', 1, PLACE]);

    await panel.eval(`(${row('value')}.focus(), true)`);
    await realKey(panel, 'KeyW', 'w', 0);
    await expect.poll(() => pressed('Log changes to console')).toBe('false');
    await app.locator('counter').first().locator('.increment').click();
    // a check that nothing is logged once logging is off: give a late log time to show
    await app.waitForTimeout(500);
    expect(lines).toHaveLength(1);
  });

  test('the logged line names the line that wrote the value, and its link opens it', async () => {
    const { app, lines, pressed, choose } = await openCounter(context, port);
    await choose('Log changes to console');
    await expect.poll(() => pressed('Log changes to console')).toBe('true');
    await app.locator('counter').first().locator('.increment').click();
    await expect.poll(() => lines.length).toBe(1);
    await expectConsoleOpensWriter(port);
  });

  test('the row names the last writer and opens its line; an edit in the panel has none', async () => {
    const { app, panel, badge, choose } = await openCounter(context, port);
    await choose('Log changes to console');
    await expect.poll(badge).toBe('logs changes');
    await app.locator('counter').first().locator('.increment').click();
    await expect.poll(badge, { timeout: 10000 }).toBe(`set from counter.ts:${WRITTEN_AT}`);
    const link = `${row('value')}.querySelector('.watch-badge button')`;
    expect(await panel.eval<string>(`${link}.title`)).toMatch(/^0 → 1, \S*increment\. Also in the Console\.$/);
    // the name and the value keep their room beside the longer badge
    expect(await panel.eval<boolean>(`['.property-name', '.property-value'].every((s) => { const e = ${row('value')}.querySelector(s); return e.scrollWidth <= e.clientWidth; })`)).toBe(true);

    await panel.eval(`(${row('value')}.querySelector('.property-value').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('Edit value');
    await panel.eval(`(document.activeElement.value = '7', document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })), true)`);
    await expect.poll(badge, { timeout: 10000 }).toBe('logs changes');

    await app.locator('counter').first().locator('.increment').click();
    await expect.poll(badge, { timeout: 10000 }).toBe(`set from counter.ts:${WRITTEN_AT}`);
    await panel.eval(`(${link}.click(), true)`);
    const devtools = await frontend(port);
    await expectAppSource(devtools, WRITERS.counter.source);
    devtools.close();
  });

  test('in a narrow pane the link to the last writer stays in sight, with Log alone and with Pause alone', async () => {
    const { app, panel, badge, choose } = await openCounter(context, port);
    const writer = `set from counter.ts:${WRITTEN_AT}`;
    const narrow = (width: number) => panel.eval<{ inside: boolean; width: number; ellipsis: string; nameCut: boolean; onTheLine: boolean }>(`(() => {
      const r = ${row('value')};
      r.style.width = '${width}px';
      const link = r.querySelector('.watch-badge button');
      const [l, b, all] = [link, link.parentElement, r].map((e) => e.getBoundingClientRect());
      const value = r.querySelector('.property-value').getBoundingClientRect();
      const name = r.querySelector('.property-name');
      const nameCut = name.getBoundingClientRect().width < name.scrollWidth - 1;
      r.style.width = '';
      return { inside: l.left >= b.left - 0.5 && l.right <= b.right + 0.5 && b.right <= all.right, width: l.width, ellipsis: getComputedStyle(link).textOverflow, nameCut, onTheLine: Math.abs(l.top + l.height / 2 - value.top - value.height / 2) < 3 };
    })()`);
    const checkNarrow = async () => {
      for (const [width, room] of [[212, 35], [230, 35], [280, 80], [360, 100]]) {
        const link = await narrow(width);
        expect(link, `${width}px`).toMatchObject({ inside: true, ellipsis: 'ellipsis', nameCut: false, onTheLine: true });
        expect(link.width, `${width}px`).toBeGreaterThanOrEqual(room);
      }
    };
    await choose('Log changes to console');
    await expect.poll(badge).toBe('logs changes');
    await app.locator('counter').first().locator('.increment').click();
    await expect.poll(badge, { timeout: 10000 }).toBe(writer);
    await checkNarrow();

    await choose('Pause when it changes');
    await expect.poll(badge).toBe(`${writer}, pauses on change`);
    await choose('Log changes to console');
    await expect.poll(badge).toBe(`pauses on change, ${writer}`);
    await checkNarrow();
  });

  test('the row still reads "logs changes" after a change on Aurelia 1, where no writer is known', async () => {
    const { app, lines, panel, badge, shown, choose } = await openCounter(context, port, 'http://localhost:4175/');
    await choose('Log changes to console');
    await expect.poll(badge).toBe('logs changes');
    await app.locator('counter').first().locator('.increment').click();
    await expect.poll(() => lines.length).toBe(1);
    await expect.poll(shown).toBe('1');
    // the values are read once a second
    await panel.eval('new Promise((done) => setTimeout(() => done(true), 1500))');
    expect(await badge()).toBe('logs changes');
  });

  test('a value that came through a binding says so and names the line of the parent', async () => {
    const { app, lines, panel, pressed, choose } = await openCounter(context, port);
    await choose('Log changes to console');
    await expect.poll(() => pressed('Log changes to console')).toBe('true');
    await app.locator('.increment-btn').click();
    await expect.poll(() => lines.length).toBe(1);
    expect(lines[0]).toEqual(['%c[Aurelia DevTools]%c counter.value:', PREFIX_STYLE, '', 0, '→', 1, 'through a binding', PLACE]);
    await expect.poll(() => panel.eval<string>(`${row('value')}.querySelector('.watch-badge button')?.title ?? ''`), { timeout: 10000 }).toMatch(/^0 → 1, \S*increment, through a binding\. Also in the Console\.$/);
    await expectConsoleOpensWriter(port, WRITERS.app);
  });

  test('the row menu works by keyboard alone: Tab, Enter, ArrowDown, Enter runs Log to console', async () => {
    const { lines, panel } = await openCounter(context, port);
    await panel.eval(`(${row('value')}.focus(), true)`);
    await pressKey(panel, 'Tab');
    expect(await panel.eval<string>(focusedLabel)).toBe('Copy value');
    await pressKey(panel, 'Tab');
    expect(await panel.eval<string>(focusedLabel)).toBe('More actions for value');
    await pressKey(panel, 'Enter');
    await expect.poll(() => panel.eval<string>(focusedLabel)).toBe('Edit value');
    await pressKey(panel, 'ArrowDown');
    expect(await panel.eval<string>(focusedLabel)).toBe('Log to console');
    await pressKey(panel, 'Enter');
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent.trim()`)).toBe('Logged value to console');
    expect(await panel.eval<boolean>(`!!document.querySelector('${C} [role=menu]')`)).toBe(false);
    expect(lines).toHaveLength(0);
  });

  test('B on the focused row sets Break inside real DevTools; Ctrl+B and Alt+W change nothing', async () => {
    const { panel, pressed } = await openCounter(context, port);
    await panel.eval(`(${row('value')}.focus(), true)`);
    await realKey(panel, 'KeyB', 'b', 2);
    await realKey(panel, 'KeyW', 'w', 1);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(await pressed('Pause when it changes')).toBe('false');
    expect(await pressed('Log changes to console')).toBe('false');

    await panel.eval(`(${row('value')}.focus(), true)`);
    await realKey(panel, 'KeyB', 'b', 0);
    await expect.poll(() => pressed('Pause when it changes')).toBe('true');
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
  });

  test('with Watch and Break both on, one line is logged before the pause', async () => {
    const { page, lines, pressed, choose } = await openCounter(context, port);
    await page.send('Debugger.enable');
    const paused = new Promise((resolve) => page.on('Debugger.paused', resolve));
    await choose('Log changes to console');
    await expect.poll(() => pressed('Log changes to console')).toBe('true');
    await choose('Pause when it changes');
    await expect.poll(() => pressed('Pause when it changes')).toBe('true');

    // not awaited: the evaluation only answers once the page resumes
    void page.send('Runtime.evaluate', { expression: `document.querySelector('counter .increment').click()` });
    await paused;
    expect(lines).toEqual([['%c[Aurelia DevTools]%c counter.value:', PREFIX_STYLE, '', 0, '→', 1, PLACE, HINT]]);
    await page.send('Debugger.resume');
  });

  test('Break pauses the page on the write, and the panel catches up after resume', async () => {
    const { page, lines, panel, pressed, shown, choose } = await openCounter(context, port);
    await page.send('Debugger.enable');
    const paused = new Promise((resolve) => page.on('Debugger.paused', resolve));
    await panel.eval(RECORD_EVAL_ERRORS);

    await choose('Pause when it changes');
    await expect.poll(() => pressed('Pause when it changes')).toBe('true');

    // not awaited: the evaluation only answers once the page resumes
    void page.send('Runtime.evaluate', { expression: `document.querySelector('counter .increment').click()` });
    await paused;
    expect(lines).toEqual([['%c[Aurelia DevTools]%c counter.value:', PREFIX_STYLE, '', 0, '→', 1, PLACE, HINT]]);

    await new Promise((resolve) => setTimeout(resolve, 3000));
    await page.send('Debugger.resume');
    // DevTools switches to Sources on the pause, so the user comes back to the Aurelia panel
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    devtools.close();
    (await showPanel(port, 'Aurelia', '/panel.html')).close();
    await expect.poll(shown, { timeout: 3000 }).toBe('1');
    // the notice texts and the failed calls, so a failure names the tab, the message and its cause
    const notices = await panel.eval<string[]>(`[...document.querySelectorAll('.notice-error')].map((n) => (n.closest('[role=tabpanel]')?.id ?? '') + ': ' + n.textContent.trim())`);
    expect(notices, JSON.stringify(await panel.eval('window.__evalErrors'))).toEqual([]);
  });

  test('an inspector edit with Break on logs the change and never pauses', async () => {
    const { page, lines, panel, pressed, shown, choose } = await openCounter(context, port);
    await page.send('Debugger.enable');
    let pauses = 0;
    page.on('Debugger.paused', () => {
      pauses++;
      void page.send('Debugger.resume');
    });

    await choose('Pause when it changes');
    await expect.poll(() => pressed('Pause when it changes')).toBe('true');

    await panel.eval(`(() => {
      const r = ${row('value')};
      r.focus();
      r.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      return true;
    })()`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${C} .property-editor')`)).toBe(true);
    await panel.eval(`(() => {
      const editor = document.querySelector('${C} .property-editor');
      editor.value = '5';
      editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      return true;
    })()`);

    await expect.poll(() => lines.length).toBe(1);
    expect(lines[0]).toEqual(['%c[Aurelia DevTools]%c counter.value:', PREFIX_STYLE, '', 0, '→', 5]);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(pauses).toBe(0);
    await expect.poll(shown).toBe('5');
  });
});

test.describe('Watches after a reload', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [version, url] of [
    [2, PROD_URL],
    [1, 'http://localhost:4175/'],
  ] as const) {
    test(`Log and pause come back on counter.value after a reload on Aurelia ${version}`, async () => {
      const { app, page, lines, panel, pressed, choose } = await openCounter(context, port, url);
      await choose('Log changes to console');
      await expect.poll(() => pressed('Log changes to console')).toBe('true');
      await choose('Pause when it changes');
      await expect.poll(() => pressed('Pause when it changes')).toBe('true');

      // The devtools page still reads where the watched row stands; a reload before that ends the watch
      await new Promise((resolve) => setTimeout(resolve, 500 * (slowRate() || 1)));
      await app.reload();
      await expect(app.locator('counter').first()).toBeVisible();
      await expect.poll(() => panel.eval<string>(`${row('value')}?.querySelector('.watch-badge')?.textContent.trim() ?? ''`), { timeout: 10000 }).toBe('logs changes, pauses on change');
      expect(await panel.eval<boolean>(`[...document.querySelectorAll('${C} .watched-count')].some((c) => c.title === '1 watched')`)).toBe(true);
      expect(await panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent`)).not.toContain('Stopped');

      await page.send('Debugger.enable');
      const paused = new Promise((resolve) => page.on('Debugger.paused', resolve));
      // not awaited: the evaluation only answers once the page resumes
      void page.send('Runtime.evaluate', { expression: `document.querySelector('counter .increment').click()` });
      await paused;
      expect(lines).toEqual([['%c[Aurelia DevTools]%c counter.value:', PREFIX_STYLE, '', 0, '→', 1, ...(version === 2 ? [PLACE] : []), HINT]]);
      await page.send('Debugger.resume');
    });
  }

  test('no watch comes back after DevTools was closed and opened again', async () => {
    const { app, page, lines, panel, pressed, choose } = await openCounter(context, port);
    await choose('Pause when it changes');
    await expect.poll(() => pressed('Pause when it changes')).toBe('true');
    panel.close();

    const pageId = ((await targets(port)).find((t) => t.type === 'page' && t.url.startsWith(PROD_URL)) as unknown as { id: string }).id;
    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(async () => (await targets(port)).some((t) => t.url.startsWith('devtools://'))).toBe(false);
    const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const browser = await connect(webSocketDebuggerUrl);
    const opened = await browser.send('Target.openDevTools', { targetId: pageId });
    test.skip(!!opened.error, 'this Chrome cannot open DevTools over CDP; checked by hand (docs/team/release-checks.md)');

    const again = await showPanel(port, 'Aurelia', '/panel.html');
    await app.reload();
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => again.eval<string>(ROW_ID('counter')), { timeout: 10000 }).toBeTruthy();
    await again.eval(`([...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter').querySelector('.node-name').click(), true)`);
    await expect.poll(() => again.eval<boolean>(`!!${moreButton('value')}`), { timeout: 10000 }).toBe(true);
    // a check that nothing comes back: the restore looks for 5 seconds
    await app.waitForTimeout(5500);
    expect(await again.eval<boolean>(`!!document.querySelector('${C} .watch-badge')`)).toBe(false);
    let pauses = 0;
    await page.send('Debugger.enable');
    page.on('Debugger.paused', () => {
      pauses++;
      void page.send('Debugger.resume');
    });
    await app.locator('counter').first().locator('.increment').click();
    await expect(app.locator('counter .counter-value').first()).toHaveText('1');
    expect(pauses).toBe(0);
    expect(lines).toHaveLength(0);
  });
});
