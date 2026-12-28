import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, expectAppSource, frontend, launchWithDevTools, pressArrow, pressSpace, realKey, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Profiler inside real DevTools: Open in Sources goes through the page's scripts and a source map, and Ctrl+wheel
// arrives as trusted input in the extension panel, where DevTools must not zoom itself instead.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const RECORD = `document.querySelector('#panel-profiler .record-btn')`;
const ROWS = '#panel-profiler [role=tree][aria-label=Waterfall] [role=treeitem]';
const button = (name: string) => `[...document.querySelectorAll('#panel-profiler button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent.trim()) === ${JSON.stringify(name)})`;
/** Event Timing and the long animation frame report a click after its next paint: waits until the page has both entries, which the recording takes on Stop */
const clickTimed = (app: Page) =>
  app.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const seen = new Set<string>();
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (entry.name === 'click' || (entry as any).scripts?.some((s: any) => s.duration >= 250)) seen.add(entry.entryType);
          if (seen.size === 2) resolve(true);
        });
        observer.observe({ type: 'event', buffered: true, durationThreshold: 104 } as PerformanceObserverInit);
        observer.observe({ type: 'long-animation-frame', buffered: true });
        setTimeout(() => resolve(false), 100);
      }),
  );

test.describe('Profiler tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function record(url: string, act: (app: Page, panel: Cdp) => Promise<void>): Promise<{ app: Page; panel: Cdp }> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${RECORD}`)).toBe(true);
    await panel.eval(`(${RECORD}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('true');
    await act(app, panel);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
    await panel.eval(`(${RECORD}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('false');
    return { app, panel };
  }

  test('Open in Sources on a slow interaction opens the app.ts line of its longest script', async ({ baseURL }) => {
    const { panel } = await record(`${baseURL}/?slowscript`, async (app) => {
      const slow = app.locator('.slow-script-btn');
      await slow.scrollIntoViewIfNeeded();
      // trusted input: Event Timing ignores element.click()
      await slow.click();
      await expect.poll(() => clickTimed(app)).toBe(true);
    });
    const option = `[...document.querySelectorAll('#panel-profiler [role=listbox][aria-label=Activities] [role=option]')].find((o) => o.getAttribute('aria-label') === 'Slow interactions (1)')`;
    await expect.poll(() => panel.eval<boolean>(`!!${option}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${option}.click(), true)`);
    const row = `document.querySelector('#panel-profiler [role=tree][aria-label="Slow interactions"] [role=treeitem]')`;
    await expect.poll(() => panel.eval<string | null>(`${row}?.getAttribute('aria-label') ?? null`)).toMatch(/^click on button "Slow script click", [\d,]+ ms$/);
    await panel.eval(`(${row}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .profiler-detail').innerText`)).toMatch(/\nLongest script: .+ \([\d,]+ ms\)\n/);
    const open = `document.querySelector('#panel-profiler .profiler-detail .open-actions button')`;
    await expect.poll(() => panel.eval<string | null>(`${open}?.title ?? null`)).toMatch(/^Open .+ in Sources \([^/()]+\.(ts|js)\) \(Alt\+O\)$/);
    expect(await panel.eval<string>(`${open}.nextElementSibling?.getAttribute('aria-label')`)).toMatch(/^Open .+ in editor$/);
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
    await expectAppSource(devtools, /\/src\/app\.ts function busyScript\(\) \{$/);
    devtools.close();
    panel.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    const options = `[...document.querySelectorAll('#panel-profiler [role=listbox][aria-label=Activities] [role=option]')]`;
    const detail = `document.querySelector('#panel-profiler .profiler-detail').innerText`;
    const rowLabels = `[...document.querySelectorAll('${ROWS}')].map((r) => r.getAttribute('aria-label')).join('\\n')`;
    const select = (panel: Cdp, label: string) => panel.eval(`(${options}.find((o) => o.getAttribute('aria-label').startsWith(${JSON.stringify(label)})).click(), true)`);
    const labels = (panel: Cdp) => panel.eval<string>(`${options}.map((o) => o.getAttribute('aria-label')).join('\\n')`);

    test(`shows the long frame of a single slow click first and names its handler on ${name}`, async () => {
      const { panel } = await record(url, async (app) => {
        const slow = app.locator('.slow-click-btn');
        await slow.scrollIntoViewIfNeeded();
        await slow.click();
        await expect.poll(() => clickTimed(app)).toBe(true);
      });
      await expect.poll(() => labels(panel)).toMatch(/^click → slowClick\(\), .*\n(.*\n)*Slow interactions \(1\)$/m);
      const selected = /^Long frame · click → slowClick\(\), [\d,]+ ms$/;
      const longestRow = `(() => {
        const rows = [...document.querySelectorAll('${ROWS}')];
        const box = (e) => e.getBoundingClientRect();
        const bars = rows.map((r) => box(r.querySelector('.wf-bar')));
        const view = box(document.querySelector('#panel-profiler .wf-scroll'));
        return { selected: rows.filter((r) => r.getAttribute('aria-selected') === 'true').map((r) => r.getAttribute('aria-label')).join(), first: rows[0]?.getAttribute('aria-label') ?? '', widest: bars.length > 0 && bars.every((b) => b.width <= bars[0].width), inView: bars.length > 0 && bars[0].left >= view.left - 1 && bars[0].right <= view.right + 1 && bars[0].top >= view.top && bars[0].bottom <= view.bottom };
      })()`;
      type LongestRow = { selected: string; first: string; widest: boolean; inView: boolean };
      await expect.poll(() => panel.eval<LongestRow>(longestRow)).toEqual({ selected: expect.stringMatching(selected), first: expect.stringMatching(selected), widest: true, inView: true });
      expect(await panel.eval<string>(detail)).toMatch(/^Longest script: click → slowClick\(\) \([\d,]+ ms\)$/m);
      const devtools = await frontend(port);
      await devtools.send('Emulation.setDeviceMetricsOverride', { width: 480, height: 900, deviceScaleFactor: 1, mobile: false });
      await expect.poll(() => panel.eval<number>('innerWidth')).toBeLessThanOrEqual(480);
      await expect.poll(() => panel.eval<LongestRow>(longestRow)).toEqual({ selected: expect.stringMatching(selected), first: expect.stringMatching(selected), widest: true, inView: true });
      devtools.close();
      await select(panel, 'Slow interactions');
      await expect.poll(() => panel.eval<string>(detail)).toMatch(/^Longest script: click → slowClick\(\) \([\d,]+ ms\)$/m);
      panel.close();
    });

    test(`keeps the name of a marked row readable over the bars of a scrolled Waterfall on ${name}`, async () => {
      const { panel } = await record(url, async (app) => {
        const slow = app.locator('.slow-click-btn');
        await slow.scrollIntoViewIfNeeded();
        await slow.click();
        await expect.poll(() => clickTimed(app)).toBe(true);
      });
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('${ROWS}[aria-selected="true"]').length`), { timeout: 10000 }).toBe(1);
      for (let i = 0; i < 3; i++) await panel.eval(`(${button('Zoom in')}.click(), true)`);
      const scroller = `document.querySelector('#panel-profiler .wf-scroll')`;
      await expect.poll(() => panel.eval<boolean>(`${scroller}.scrollWidth > ${scroller}.clientWidth * 2`)).toBe(true);
      await panel.eval(`(${scroller}.scrollLeft = ${scroller}.clientWidth, true)`);
      await expect.poll(() => panel.eval<number>(`${scroller}.scrollLeft`)).toBeGreaterThan(0);
      const nameStyle = `(() => {
        const el = document.querySelector('${ROWS}[aria-selected="true"] .wf-name');
        const { backgroundColor, boxShadow, outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(el);
        const at = el.getBoundingClientRect();
        const top = document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2);
        return { opaque: /^rgb\\(/.test(backgroundColor), tinted: boxShadow !== 'none', onTop: el.contains(top), outline: [outlineStyle, outlineWidth, outlineOffset].join(' ') };
      })()`;
      expect(await panel.eval(nameStyle)).toMatchObject({ opaque: true, tinted: true, onTop: true });
      await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
      await expect.poll(() => panel.eval(nameStyle)).toEqual({ opaque: true, tinted: false, onTop: true, outline: expect.stringMatching(/^solid ([\d.]+)px -\1px$/) });
      panel.close();
    });

    test(`Space and the arrows move the Waterfall row without scrolling its pane on ${name}`, async () => {
      const { panel } = await record(url, async (app) => app.locator('.add-user-btn').click());
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('${ROWS}').length`), { timeout: 10000 }).toBeGreaterThan(1);
      const scroller = `document.querySelector('#panel-profiler .wf-scroll')`;
      const rows = `[...document.querySelectorAll('${ROWS}')]`;
      const state = `({ top: ${scroller}.scrollTop, focused: ${rows}.indexOf(document.activeElement), selected: ${rows}.findIndex((r) => r.getAttribute('aria-selected') === 'true') })`;
      await panel.eval(`(${scroller}.querySelector('.wf-grid').style.paddingBottom = '2000px', ${rows}[0].click(), ${rows}[0].focus(), ${scroller}.scrollTop = 0, true)`);
      expect(await panel.eval<boolean>(`${scroller}.scrollHeight > ${scroller}.clientHeight`)).toBe(true);
      await pressArrow(panel, 'ArrowDown');
      expect(await panel.eval(state)).toEqual({ top: 0, focused: 1, selected: 0 });
      await pressSpace(panel);
      expect(await panel.eval(state)).toEqual({ top: 0, focused: 1, selected: 1 });
      panel.close();
    });

    test(`leads from a slow click to slowClick and names it above Ranked on ${name}`, async () => {
      const { panel } = await record(url, async (app) => {
        const slow = app.locator('.slow-click-btn');
        await slow.scrollIntoViewIfNeeded();
        await slow.click();
        await expect.poll(() => clickTimed(app)).toBe(true);
      });
      const time = `${options}.find((o) => o.getAttribute('aria-label').startsWith('click → slowClick()'))?.querySelector('.profiler-activity-ms')?.title ?? ''`;
      await expect.poll(() => panel.eval<string>(time), { timeout: 10000 }).toMatch(/^[\d.,]+ ms from the first event to the end of the last row\. The rows on the right show each part\. [\d,]+ ms frame\.$/);
      const titles = `[...document.querySelectorAll('#panel-profiler .profiler-detail .open-actions button')].map((b) => b.title)`;
      const toMethod = ['Open slowClick() of app in Sources (Alt+O)', expect.any(String)];
      await expect.poll(() => panel.eval<string[]>(titles)).toEqual(toMethod);

      await panel.eval(`(${button('Ranked')}.click(), true)`);
      const line = `document.querySelector('#panel-profiler .profiler-unranked')`;
      await expect.poll(() => panel.eval<string>(`${line}?.innerText ?? ''`)).toMatch(/^Not ranked: click → slowClick\(\) [\d,]+ ms$/);
      await panel.eval(`(${line}.querySelector('button').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${ROWS}[aria-selected=true]')?.getAttribute('aria-label') ?? ''`)).toMatch(/^Long frame · click → slowClick\(\), /);

      await select(panel, 'Slow interactions');
      await expect.poll(() => panel.eval<boolean[]>(`[!!${button('Waterfall')}, !!${button('Ranked')}]`)).toEqual([false, false]);
      await expect.poll(() => panel.eval<string[]>(titles)).toEqual(toMethod);
      await panel.eval(`(document.querySelector('#panel-profiler .profiler-detail .open-actions button').click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
      await expectAppSource(devtools, /\/src\/app\.(ts|js)\s+slowClick\(\) \{$/);
      devtools.close();
      panel.close();
    });

    for (const gap of [30, 60, 90]) {
      test(`names the handler of a slow click ${gap} ms after another one on ${name}`, async () => {
        const { panel } = await record(url, async (app) => {
          // The profiler closes an activity after 100 ms of quiet. Chrome dispatches mouseup and click in one task, so holding that task
          // for the gap keeps both clicks in one activity on any machine; the slow click is still trusted input.
          const slow = app.locator('.slow-click-btn');
          await slow.scrollIntoViewIfNeeded();
          await slow.evaluate((button, gap) => {
            const hold = () => {
              const until = performance.now() + gap;
              document.querySelector<HTMLElement>('.increment-btn')!.click();
              while (performance.now() < until);
            };
            button.addEventListener('mouseup', hold, { once: true });
          }, gap);
          await slow.click();
          await expect.poll(() => clickTimed(app)).toBe(true);
        });
        await expect.poll(() => labels(panel)).toMatch(/^click → increment\(\) and more, /m);
        await select(panel, 'click → increment() and more');
        await expect.poll(() => panel.eval<string>(rowLabels)).toMatch(/^Long frame · click → slowClick\(\), [\d,]+ ms$/m);
        expect(await panel.eval<string>(rowLabels)).not.toMatch(/Long frame · click → increment/);
        await panel.eval(`(document.querySelector('${ROWS}').click(), true)`);
        await expect.poll(() => panel.eval<string>(detail)).toMatch(/^Longest script: click → slowClick\(\) \([\d,]+ ms\)$/m);
        await select(panel, 'Slow interactions');
        await expect.poll(() => panel.eval<string>(detail)).toContain('click on button "Slow click"');
        expect(await panel.eval<string>(detail)).toMatch(/^Longest script: click → slowClick\(\) \([\d,]+ ms\)$/m);
        expect(await panel.eval<string>(detail)).not.toMatch(/increment/);
        panel.close();
      });
    }
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/?profile'], ['Aurelia 1', 'http://localhost:4175/?profile']]) {
    test(`says how long updates ran inside profile-card's activation on ${name}`, async () => {
      const { panel } = await record(url, async (app) => {
        const show = app.locator('.profile-card-btn');
        await show.scrollIntoViewIfNeeded();
        await show.click();
        await expect(app.locator('ul.profile-card li')).toHaveCount(1000);
      });
      const tab = `document.querySelector('#panel-profiler profiler-tab').$au['au:resource:custom-element'].viewModel`;
      const activity = `${tab}.profile?.activities.findIndex((a) => a.spans.some((s) => s.kind === 'activate' && s.name === 'profile-card')) ?? -1`;
      await expect.poll(() => panel.eval<number>(activity), { timeout: 10000 }).toBeGreaterThanOrEqual(0);
      await panel.eval(`(${tab}.selectActivity(${activity}), true)`);
      const word = name === 'Aurelia 1' ? 'attach' : 'activate';
      const row = `[...document.querySelectorAll('#panel-profiler [role=tree][aria-label=Waterfall] [role=treeitem]')].find((r) => r.getAttribute('aria-label').startsWith('profile-card ${word}'))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`)).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .profiler-detail').innerText`)).toMatch(new RegExp(`^profile-card\\n[\\s\\S]*^${word} ·.+ · updates inside \\d+(\\.\\d)? ms`, 'm'));
      panel.close();
    });
  }

  for (const [name, base, method, source] of [
    ['Aurelia 2', 'http://localhost:4192/', 'binding', /\/src\/components\/profile-card\.ts\s+binding\(\)/],
    ['Aurelia 1', 'http://localhost:4175/', 'bind', /\/src\/components\/profile-card\.js\s+bind\(\)/],
  ] as const) {
    test(`leads from a long frame to the slow component and its slow method on ${name}`, async () => {
      const { panel } = await record(`${base}?profile=slow`, async (app) => {
        // from a timer: on Linux a real click gives the window focus to the page, and the panel cannot take it back for Alt+C
        await app.locator('.profile-card-btn').evaluate((button: HTMLButtonElement) => void setTimeout(() => button.click()));
        await expect(app.locator('ul.profile-card li')).toHaveCount(1000);
        await app.evaluate(() => new Promise<void>((resolve) => new PerformanceObserver((list, observer) => list.getEntries().some((entry: any) => entry.scripts?.some((s: any) => s.duration >= 180)) && (observer.disconnect(), resolve())).observe({ type: 'long-animation-frame', buffered: true })));
      });
      const detail = `document.querySelector('#panel-profiler .profiler-detail')`;
      const line = `${detail}?.querySelector('.profiler-most-time')`;
      await expect.poll(() => panel.eval<string>(`${line}?.innerText ?? ''`), { timeout: 10000 }).toMatch(new RegExp(`^Most time in: profile-card, \\d{3,} ms in 1 instance, \\d{3,} ms of it in ${method}\\(\\)$`));
      expect(await panel.eval<boolean>(`!!${detail}.querySelector('[aria-label^="Show in Timeline"]')`)).toBe(false);
      const count = `document.querySelectorAll('${ROWS}').length`;
      const all = await panel.eval<number>(count);
      const type = (text: string) => panel.eval(`((field) => (field.value = ${JSON.stringify(text)}, field.dispatchEvent(new Event('input', { bubbles: true })), true))(document.querySelector('#panel-profiler input[aria-label="Filter components"]'))`);
      await type('>100');
      await expect.poll(() => panel.eval<number>(count)).toBeLessThan(all);
      const leaves = await panel.eval<string[]>(`[...document.querySelectorAll('${ROWS}')].filter((r) => !r.getAttribute('aria-expanded')).map((r) => r.getAttribute('aria-label'))`);
      expect(leaves.some((name) => name.startsWith(`profile-card ${method}(), `))).toBe(true);
      for (const name of leaves) expect(name).toMatch(/, [\d,]{3,} ms/);
      await type('');
      await expect.poll(() => panel.eval<number>(count)).toBe(all);
      await panel.eval(`(${line}.querySelector('button').click(), true)`);
      const row = `document.querySelector('#panel-profiler [aria-label="Ranked components"] [aria-selected=true]')`;
      await expect.poll(() => panel.eval<string>(`${row}?.getAttribute('aria-label') ?? ''`)).toMatch(/^profile-card, 1 instance, time /);
      const select = `${detail}.querySelector('[aria-keyshortcuts="Alt+C"]')`;
      await expect.poll(() => panel.eval<string>(`${select}?.textContent.trim() ?? ''`)).toBe('Select in Components');
      expect(await panel.eval<boolean>(`!!${button('Show instances')}`)).toBe(false);
      const inComponents = () => panel.eval<boolean>(`document.querySelector('#panel-components [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label').startsWith('profile-card') ?? false`);
      await realKey(panel, 'KeyC', 'c', 1, { target: row, effect: inComponents });
      await expect.poll(inComponents).toBe(true);
      await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
      await expect.poll(() => panel.eval<string>(`${detail}.innerText`)).toMatch(new RegExp(`^Slowest step: ${method}\\(\\), \\d{3,} ms in 1 call$`, 'm'));
      const open = `${detail}.querySelector('.open-actions button')`;
      expect(await panel.eval<string>(`${open}.title`)).toBe(`Open profile-card.${method}() in Sources (Alt+O)`);
      await panel.eval(`(${open}.click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
      await expectAppSource(devtools, source);
      devtools.close();
      panel.close();
    });
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`lists the counter binding in its update detail and dots the tab while recording on ${name}`, async () => {
      const dot = `document.querySelector('#tab-profiler .recording-dot')?.title ?? null`;
      const { panel } = await record(url, async (app, live) => {
        await expect.poll(() => live.eval<string | null>(dot)).toBe('Profiler is recording');
        const increment = app.locator('counter .increment').first();
        await increment.scrollIntoViewIfNeeded();
        await increment.click();
      });
      await expect.poll(() => panel.eval<string | null>(dot)).toBeNull();
      const row = `[...document.querySelectorAll('#panel-profiler [role=tree][aria-label=Waterfall] [role=treeitem]')].find((r) => r.getAttribute('aria-label').startsWith('counter: '))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .profiler-detail').innerText`)).toMatch(/^value in text · 1 time · (<0\.1|\d+(\.\d)?) ms$/m);
      panel.close();
    });
  }

  for (const [name, base, path] of [['Aurelia 2', 'http://localhost:4192/', '/users/1.json'], ['Aurelia 1', 'http://localhost:4175/', '/api/users/1']]) {
    test(`draws the body read of the user request on ${name}`, async () => {
      const { panel } = await record(base, async (app) => {
        const link = app.locator('a.nav-user');
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await expect(app.locator('p.user-detail')).toHaveText('User 1');
      });
      const tab = `document.querySelector('#panel-profiler profiler-tab').$au['au:resource:custom-element'].viewModel`;
      const activity = `${tab}.profile?.activities.findIndex((a) => a.spans.some((s) => s.kind === 'request' && s.label === 'GET ${path}')) ?? -1`;
      await expect.poll(() => panel.eval<number>(activity), { timeout: 10000 }).toBeGreaterThanOrEqual(0);
      await panel.eval(`(${tab}.selectActivity(${activity}), true)`);
      const row = `[...document.querySelectorAll('#panel-profiler [role=tree][aria-label=Waterfall] [role=treeitem]')].find((r) => r.getAttribute('aria-label').startsWith('GET ${path},'))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}?.querySelector('.wf-read')`)).toBe(true);
      const bar = await panel.eval<{ barEnd: number; readEnd: number; readStart: number }>(`(() => {
        const bar = ${row}.querySelector('.wf-bar').getBoundingClientRect();
        const read = ${row}.querySelector('.wf-read').getBoundingClientRect();
        return { barEnd: bar.right, readEnd: read.right, readStart: read.left };
      })()`);
      expect(Math.abs(bar.readEnd - bar.barEnd)).toBeLessThan(1);
      expect(bar.readStart).toBeLessThanOrEqual(bar.readEnd);
      const span = await panel.eval<{ end: number; read: { start: number; end: number } }>(
        `(() => { const s = ${tab}.profile.activities[${activity}].spans.find((s) => s.label === 'GET ${path}'); return { end: s.end, read: s.request.read }; })()`,
      );
      expect(span.end).toBeGreaterThanOrEqual(span.read.end);
      await panel.eval(`(${row}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .profiler-detail').innerText`)).toMatch(new RegExp(`^GET ${path}\\n[\\s\\S]*^200 · .+ · read \\d+(\\.\\d)? ms`, 'm'));
      panel.close();
    });
  }

  for (const [name, base, hook, path] of [['Aurelia 2', 'http://localhost:4192/', 'loading', '/users/1.json'], ['Aurelia 1', 'http://localhost:4175/', 'activate', '/api/users/1']]) {
    test(`selects the slow click after Stop, not the navigation that waited longer, on ${name}`, async () => {
      const { panel } = await record(base, async (app) => {
        await app.route(`**${path}`, async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 900));
          await route.continue();
        });
        const link = app.locator('a.nav-user');
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await expect(app.locator('p.user-detail')).toHaveText('User 1');
        // an activity closes after 100 ms of quiet, so the click opens one of its own
        await app.waitForTimeout(400);
        const slow = app.locator('.slow-click-btn');
        await slow.scrollIntoViewIfNeeded();
        await slow.click();
        await expect.poll(() => clickTimed(app)).toBe(true);
      });
      const activities = '#panel-profiler [role=listbox][aria-label=Activities] [role=option]';
      const chosen = (rows: string) => panel.eval<string>(`document.querySelector('${rows}[aria-selected=true]')?.getAttribute('aria-label') ?? ''`);
      await expect.poll(() => chosen(activities), { timeout: 10000 }).toMatch(/^click → slowClick\(\), /);
      await expect.poll(() => chosen(ROWS)).toMatch(/^Long frame · click → slowClick\(\), /);
      const tab = `document.querySelector('#panel-profiler profiler-tab').$au['au:resource:custom-element'].viewModel`;
      const times = await panel.eval<Array<{ name: string; ms: number; rows: number }>>(
        `${tab}.profile.activities.map((a) => ({ name: a.trigger.text, ms: a.end - a.start, rows: Math.max(...a.spans.map((s) => s.end)) - a.start }))`,
      );
      expect(times.find((a) => a.name === 'Navigation to /users/1')!.ms).toBeGreaterThan(800);
      for (const { ms, rows } of times) expect(ms).toBeGreaterThanOrEqual(rows);
      panel.close();
    });

    test(`says that user-detail ${hook}() and its request still waited at Stop on ${name}`, async () => {
      const { panel } = await record(base, async (app) => {
        const asked = app.waitForRequest(`**${path}`);
        // never answered
        await app.route(`**${path}`, () => {});
        const link = app.locator('a.nav-user');
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await asked;
      });
      const titles = `[...document.querySelectorAll('${ROWS} .wf-name')].map((n) => n.title)`;
      await expect.poll(() => panel.eval<string[]>(titles), { timeout: 10000 }).toEqual(expect.arrayContaining(['Navigation to /users/1', `user-detail ${hook}()`, `GET ${path}`].map((row) => `${row} · still waiting at Stop`)));
      const row = `[...document.querySelectorAll('${ROWS}')].find((r) => r.getAttribute('aria-label').startsWith('user-detail ${hook}(), '))`;
      await panel.eval(`(${row}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .profiler-detail').innerText`)).toMatch(/ · still waiting at Stop$/m);
      panel.close();
    });

    test(`says user-detail ${hook}() waits for the user request on ${name}`, async () => {
      const { panel } = await record(base, async (app) => {
        const link = app.locator('a.nav-user');
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await expect(app.locator('p.user-detail')).toHaveText('User 1');
      });
      const tab = `document.querySelector('#panel-profiler profiler-tab').$au['au:resource:custom-element'].viewModel`;
      const activity = `${tab}.profile?.activities.findIndex((a) => a.spans.some((s) => s.kind === 'request' && s.label === 'GET ${path}')) ?? -1`;
      await expect.poll(() => panel.eval<number>(activity), { timeout: 10000 }).toBeGreaterThanOrEqual(0);
      await panel.eval(`(${tab}.selectActivity(${activity}), true)`);
      const row = (prefix: string) => `[...document.querySelectorAll('#panel-profiler [role=tree][aria-label=Waterfall] [role=treeitem]')].find((r) => r.getAttribute('aria-label').startsWith('${prefix}'))`;
      const detail = `document.querySelector('#panel-profiler .profiler-detail').innerText`;
      await expect.poll(() => panel.eval<boolean>(`!!${row(`user-detail ${hook}(), `)}`)).toBe(true);
      await panel.eval(`(${row(`user-detail ${hook}(), `)}.click(), true)`);
      await expect.poll(() => panel.eval<string>(detail)).toMatch(new RegExp(`^waits for GET ${path} \\(\\d+(\\.\\d)? ms\\)$`, 'm'));
      await panel.eval(`(${row(`user-detail ${name === 'Aurelia 1' ? 'attach' : 'activate'}, `)}.click(), true)`);
      await expect.poll(() => panel.eval<string>(detail)).toMatch(new RegExp(`^${hook}\\(\\) waits for GET ${path}$`, 'm'));
      panel.close();
    });
  }

  // the Aurelia 2 build minifies function names; the Aurelia 1 build keeps them
  for (const [name, base, file, fn] of [['Aurelia 2', 'http://localhost:4192/', 'app\\.ts', '\\S+'], ['Aurelia 1', 'http://localhost:4175/', 'app\\.js', 'busyScript']]) {
    test(`selects the long frame of Slow script click after Stop, names its listener and opens it in Sources on ${name}`, async () => {
      const { panel } = await record(`${base}?slowscript`, async (page) => {
        test.skip(!(await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'))), 'this Chrome has no long-animation-frame entries');
        const slow = page.locator('.slow-script-btn');
        await slow.scrollIntoViewIfNeeded();
        await slow.click();
        await expect.poll(() => clickTimed(page)).toBe(true);
      });
      await expect.poll(() => panel.eval<string>(`document.querySelector('${ROWS}[aria-selected=true]')?.getAttribute('aria-label') ?? ''`), { timeout: 10000 }).toMatch(/^Long frame, [\d,]+ ms$/);
      const frame = `document.querySelector('#panel-profiler .profiler-detail')`;
      expect(await panel.eval<string>(`${frame}.innerText`)).toMatch(new RegExp(`^Longest script: ${fn} \\([\\d,]+ ms\\)$`, 'm'));
      expect(await panel.eval<string>(`[...${frame}.querySelectorAll('.open-actions button')].map((b) => b.getAttribute('aria-label')).join()`)).toMatch(new RegExp(`^Open ${fn} in Sources,Open ${fn} in editor$`));
      await panel.eval(`(${frame}.querySelector('.open-actions button').click(), true)`);

      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
      await expectAppSource(devtools, new RegExp(`/src/${file} function busyScript\\(\\) \\{$`));
      devtools.close();
      panel.close();
    });
  }

  const GRID_ZOOM = `Number(getComputedStyle(document.querySelector('#panel-profiler .wf-grid')).getPropertyValue('--wf-zoom'))`;
  const RULER = `document.querySelector('#panel-profiler .wf-ruler .wf-track')`;

  async function recordClick(url: string, click: string): Promise<Cdp> {
    const { panel } = await record(url, async (app) => {
      const target = app.locator(click).first();
      await target.scrollIntoViewIfNeeded();
      await target.click();
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
    });
    await expect.poll(() => panel.eval<boolean>(`!!${RULER} && ${button('Fit')}?.disabled === true`), { timeout: 10000 }).toBe(true);
    await expect.poll(() => panel.eval<boolean>(`(() => { const s = document.querySelector('#panel-profiler .profiler-main .split'); return !!s && s.classList.contains(s.parentElement.getBoundingClientRect().width < 720 ? 'horizontal' : 'vertical'); })()`)).toBe(true);
    return panel;
  }

  for (const [name, url, click] of [['Aurelia 2', 'http://localhost:4192/', 'counter button.increment'], ['Aurelia 1', 'http://localhost:4175/', 'button.increment-btn']]) {
    test(`dragging over a quarter of the ruler zooms to that range on ${name}`, async () => {
      const panel = await recordClick(url, click);
      await panel.eval(`(${RULER}.scrollIntoView({ block: 'nearest' }), true)`);
      const r = await panel.eval<{ x: number; y: number; width: number }>(`(() => { const r = ${RULER}.getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, width: r.width }; })()`);
      const mouse = (type: string, x: number) => panel.send('Input.dispatchMouseEvent', { type, x, y: r.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
      await mouse('mouseMoved', r.x + r.width * 0.25);
      await mouse('mousePressed', r.x + r.width * 0.25);
      for (const at of [0.3, 0.4, 0.5]) await mouse('mouseMoved', r.x + r.width * at);
      await expect.poll(() => panel.eval<boolean>(`getComputedStyle(document.querySelector('#panel-profiler .wf-band')).display !== 'none'`)).toBe(true);
      await mouse('mouseReleased', r.x + r.width * 0.5);
      await expect.poll(() => panel.eval<boolean>(`${button('Zoom out')}.disabled`)).toBe(false);
      expect(await panel.eval<number>(GRID_ZOOM)).toBeCloseTo(4, 1);
      expect(await panel.eval<boolean>(`getComputedStyle(document.querySelector('#panel-profiler .wf-band')).display === 'none'`)).toBe(true);
      const leftEdge = await panel.eval<number>(`(() => { const s = document.querySelector('#panel-profiler .wf-scroll'); return s.scrollLeft / ${RULER}.getBoundingClientRect().width; })()`);
      expect(Math.abs(leftEdge - 0.25)).toBeLessThan(0.01);
      panel.close();
    });
  }

  test("a panel resize keeps each bar's share of the track", async ({ baseURL }) => {
    const panel = await recordClick(`${baseURL}/`, 'counter button.increment');
    const shares = `[...document.querySelectorAll('#panel-profiler .wf-row')].map((row) => { const t = row.querySelector('.wf-track').getBoundingClientRect(); const b = row.querySelector('.wf-bar').getBoundingClientRect(); return [(b.left - t.left) / t.width, b.width / t.width]; })`;
    const before = await panel.eval<number[][]>(shares);
    const trackBefore = await panel.eval<number>(`${RULER}.getBoundingClientRect().width`);
    expect(before.length).toBeGreaterThan(0);
    const devtools = await frontend(port);
    await devtools.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 900, deviceScaleFactor: 1, mobile: false });
    await expect.poll(() => panel.eval<number>(`${RULER}.getBoundingClientRect().width`)).not.toBeCloseTo(trackBefore, 0);
    const after = await panel.eval<number[][]>(shares);
    expect(after.length).toBe(before.length);
    after.forEach(([left, width], i) => {
      expect(left).toBeCloseTo(before[i][0], 2);
      if (before[i][1] * trackBefore > 2) expect(width).toBeCloseTo(before[i][1], 2);
    });
    devtools.close();
    panel.close();
  });

  test('Ctrl+wheel over the waterfall zooms the waterfall, not DevTools', async ({ baseURL }) => {
    const { panel } = await record(`${baseURL}/`, async (app) => {
      await app.locator('counter button.increment').first().click();
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
    });
    const scroller = `document.querySelector('#panel-profiler .wf-scroll')`;
    await expect.poll(() => panel.eval<boolean>(`!!${scroller} && ${button('Fit')}?.disabled === true`), { timeout: 10000 }).toBe(true);
    const devtools = await frontend(port);
    const zoomBefore = await devtools.eval<number>('window.devicePixelRatio');
    const at = await panel.eval<{ x: number; y: number }>(`(() => { const r = ${scroller}.getBoundingClientRect(); return { x: r.x + r.width * 0.75, y: r.y + 10 }; })()`);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: 0, deltaY: -400, modifiers: 2 });
    await expect.poll(() => panel.eval<boolean>(`${button('Fit')}.disabled`)).toBe(false);
    expect(await panel.eval<number>(`Number(getComputedStyle(document.querySelector('#panel-profiler .wf-grid')).getPropertyValue('--wf-zoom'))`)).toBeGreaterThan(1);
    expect(await devtools.eval<number>('window.devicePixelRatio')).toBe(zoomBefore);
    devtools.close();
    panel.close();
  });

  test('Ctrl+E records and stops and Ctrl+F focuses Filter components, before the DevTools keyboard forwarder', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${RECORD}`)).toBe(true);
    await realKey(panel, 'KeyE', 'e', 2, { target: RECORD });
    await expect.poll(() => panel.eval<string>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('true');
    // a real click would move window focus to the app page, and the panel could not take it back for the next Ctrl+E
    await app.evaluate(() => (document.querySelector('counter button.increment') as HTMLElement).click());
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
    await realKey(panel, 'KeyE', 'e', 2, { target: RECORD });
    await expect.poll(() => panel.eval<string>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('false');
    const filter = `document.querySelector('#panel-profiler input[aria-label="Filter components"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${filter}`), { timeout: 10000 }).toBe(true);
    const filterFocused = () => panel.eval<boolean>(`document.activeElement === ${filter}`);
    await realKey(panel, 'KeyF', 'f', 2, { target: RECORD, effect: filterFocused });
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Filter components');
    panel.close();
  });
});
