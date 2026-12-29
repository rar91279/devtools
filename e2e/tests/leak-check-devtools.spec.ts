import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { SELECTED_PANEL, chooseRowAction, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// queryObjects runs the full garbage collection, and it exists only in real DevTools

const js = JSON.stringify;
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
const press = (panel: Cdp, name: string) =>
  panel.eval<boolean>(`(() => { const b = [...document.querySelectorAll('#panel-memory button')].find((b) => b.textContent.trim() === ${js(name)} && !b.disabled); if (!b) return false; b.click(); return true; })()`);
const text = (panel: Cdp, selector: string) => panel.eval<string | null>(`document.querySelector(${js(`#panel-memory ${selector}`)})?.textContent.trim() ?? null`);
const NO_LEAKS = 'No leaks found. Everything the second round trip removed was freed.';
const texts = (panel: Cdp, selector: string) => panel.eval<string[]>(`[...document.querySelectorAll(${js(`#panel-memory ${selector}`)})].map((n) => n.textContent.trim())`);

test.describe('Leak check in real DevTools', () => {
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
    // LEAK_THROTTLE=4 slows the page's CPU like a loaded full-suite run (test-only CDP)
    if (process.env.LEAK_THROTTLE) await (await context.newCDPSession(app)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.LEAK_THROTTLE) });
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && [...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === 'Memory')`), { timeout: 15000 }).toBe(true);
    await showTab(panel, 'Memory');
    return { app, panel };
  }

  const toggleProfiler = async (panel: Cdp) => {
    await showTab(panel, 'Profiler');
    await expect.poll(() => panel.eval<boolean>(`(() => { const b = document.querySelector('#panel-profiler .record-btn'); b?.click(); return !!b; })()`)).toBe(true);
    await showTab(panel, 'Memory');
  };
  const profiling = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().recording);
  // The report of a run then shows how often the first check named something that nothing holds
  const noteFalseReport = async (panel: Cdp) => {
    const rows = await texts(panel, '.leak-row-line');
    if (rows.length) test.info().annotations.push({ type: 'confirmed once', description: rows.join(', ') });
  };

  async function runCheck(panel: Cdp, firstTrip: () => Promise<void>, secondTrip = firstTrip, again = true) {
    if (again) await expect.poll(() => press(panel, 'Check for leaks')).toBe(true);
    await expect.poll(() => text(panel, '.leak-step-heading')).toBe('Step 1 of 3');
    expect(await press(panel, 'Start')).toBe(true);
    await expect.poll(() => text(panel, '.leak-step-heading')).toBe('Step 2 of 3');
    await firstTrip();
    expect(await press(panel, 'Next')).toBe(true);
    await expect.poll(() => text(panel, '.leak-step-heading')).toBe('Step 3 of 3');
    expect(await text(panel, '.leak-no-gc')).toBeNull();
    await secondTrip();
    expect(await press(panel, 'Check')).toBe(true);
    await expect.poll(() => text(panel, '.leak-result-heading'), { timeout: 10000 }).not.toBeNull();
    // As the guide advises: Chrome can keep a removed component past the check's collection without any holder (heap snapshot, round 33), so confirm once
    // A row with no visible reason next to a real leak is the same GC delay, so it also confirms once
    const reasons = await texts(panel, '.leak-reasons li');
    const unexplained = !reasons.length || reasons.some((reason) => reason.startsWith('No reason the extension can see'));
    if (again && (await text(panel, '.leak-result-heading')) !== NO_LEAKS && unexplained) {
      await noteFalseReport(panel);
      expect(await press(panel, 'Start again')).toBe(true);
      await runCheck(panel, firstTrip, secondTrip, false);
    }
  }

  /** Log to console in the menu of the first leak row */
  async function logsWeakly(app: Page, panel: Cdp, name: string) {
    const logs: ConsoleMessage[] = [];
    app.on('console', (message) => message.text().includes('[Aurelia DevTools]') && logs.push(message));
    const item = `document.querySelector('#panel-memory .leak-row [role=menuitem]')`;
    await panel.eval(`(document.querySelector('#panel-memory .leak-row button[aria-label="More actions for ${name}"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${item}?.textContent.trim() ?? ''`)).toBe('Log to console');
    await panel.eval(`(${item}.click(), true)`);
    await expect.poll(() => logs.length).toBeGreaterThan(0);
    const kinds = await Promise.all(logs[0].args().map((arg) => arg.evaluate((value) => value instanceof WeakRef || (Array.isArray(value) && value.some((entry) => entry instanceof WeakRef)))));
    expect(kinds).toContain(true);
  }

  test('finds the leaky panel with its resize listener after garbage collection', async ({ baseURL }) => {
    const { app, panel } = await openMemory(`${baseURL}/?leak`);
    await expect(app.locator('.leaky-panel')).toBeVisible();
    const toggleTwice = async () => {
      await app.click('.toggle-leaky');
      await expect(app.locator('.leaky-panel')).toHaveCount(0);
      await app.click('.toggle-leaky');
      await expect(app.locator('.leaky-panel')).toBeVisible();
    };
    const devtools = await frontend(port);
    await runCheck(panel, toggleTwice);
    expect(await text(panel, '.leak-result-heading')).toBe('1 removed component is still in memory');
    expect(await text(panel, '.leak-row-line')).toBe('leaky-panel');
    expect(await texts(panel, '.leak-reasons li')).toEqual([
      'Still listening on window for "resize" (added in attached())',
      'Message subscription to "leaky:ping" was not disposed (added in binding())',
    ]);
    expect((await texts(panel, '.leak-growth')).filter((line) => /^(Components|Message subscribers|Window and document listeners):/.test(line))).toEqual([]);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);

    await logsWeakly(app, panel, 'leaky-panel');
    expect(await panel.eval<boolean>(`(() => { const b = document.querySelector('#panel-memory .leak-row-actions .nav-sources'); if (!b) return false; b.click(); return true; })()`)).toBe(true);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toMatch(/sources$/i);
    expect(await app.evaluate(() => EventTarget.prototype.addEventListener.toString().includes('[native code]'))).toBe(true);
    devtools.close();
    panel.close();
  });

  test('finds the Aurelia 1 leaky panel with its listener and subscription', async () => {
    const { app, panel } = await openMemory('http://localhost:4175/?leak');
    await expect(app.locator('.leaky-panel')).toBeVisible();
    await runCheck(panel, async () => {
      await app.click('.toggle-leaky');
      await expect(app.locator('.leaky-panel')).toHaveCount(0);
      await app.click('.toggle-leaky');
      await expect(app.locator('.leaky-panel')).toBeVisible();
    });
    expect(await text(panel, '.leak-result-heading')).toBe('1 removed component is still in memory');
    expect(await text(panel, '.leak-row-line')).toBe('leaky-panel');
    expect(await texts(panel, '.leak-reasons li')).toEqual([
      'Still listening on window for "resize" (added in attached())',
      'Message subscription to "leaky:ping" was not disposed (added in bind())',
    ]);
    await logsWeakly(app, panel, 'leaky-panel');
    expect(await app.evaluate(() => EventTarget.prototype.addEventListener.toString().includes('[native code]'))).toBe(true);
    panel.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/?leak'], ['Aurelia 1', 'http://localhost:4175/?leak']]) {
    test(`finds the leaky panel right after a Profiler recording on ${name}`, async () => {
      const { app, panel } = await openMemory(url);
      await expect(app.locator('.leaky-panel')).toBeVisible();
      const toggleTwice = async () => {
        await app.click('.toggle-leaky');
        await expect(app.locator('.leaky-panel')).toHaveCount(0);
        await app.click('.toggle-leaky');
        await expect(app.locator('.leaky-panel')).toBeVisible();
      };
      await toggleProfiler(panel);
      await expect.poll(() => profiling(app)).toBe(true);
      await toggleTwice();
      await toggleProfiler(panel);
      await expect.poll(() => profiling(app)).toBe(false);
      await runCheck(panel, toggleTwice);
      expect(await text(panel, '.leak-row-line')).toBe('leaky-panel');
      expect(await texts(panel, '.leak-reasons li')).toContain('Still listening on window for "resize" (added in attached())');
      panel.close();
    });
  }

  test('names the Aurelia 1 route whose activate subscribed before its component existed', async () => {
    const { app, panel } = await openMemory('http://localhost:4175/?leak');
    await expect(app.locator('.nav-leaky')).toBeVisible();
    await runCheck(panel, async () => {
      await app.click('.nav-leaky');
      await expect(app.locator('.leaky-page')).toBeVisible();
      await app.click('.nav-home');
      await expect(app.locator('.home-page')).toBeVisible();
    });
    expect(await text(panel, '.leak-result-heading')).toBe('1 removed component is still in memory');
    expect(await text(panel, '.leak-row-line')).toBe('leaky-page');
    expect(await texts(panel, '.leak-reasons li')).toEqual(['Message subscription to "leaky:ping" was not disposed (added in activate())']);
    panel.close();
  });

  test('reports no leak for the Aurelia 1 toggled panel', async () => {
    const { app, panel } = await openMemory('http://localhost:4175/');
    await expect(app.locator('toggled-panel')).toBeVisible();
    await runCheck(panel, async () => {
      await app.click('.toggle-panel-btn');
      await expect(app.locator('toggled-panel')).toHaveCount(0);
      await app.click('.toggle-panel-btn');
      await expect(app.locator('toggled-panel')).toBeVisible();
    });
    expect(await text(panel, '.leak-result-heading')).toBe(NO_LEAKS);
    panel.close();
  });

  // Aurelia keeps the layouts with view-cache, and the pages in them, for the next use
  const cachedRoute = async (app: Page, route: string) => {
    await app.evaluate((to) => {
      const page = window as any;
      page.shownLayout = document.querySelector('.cached-layout');
      void (document.querySelector('[aurelia-app]') as any ?? document.body).aurelia.root.viewModel.router.navigate(to);
    }, route);
    // the text of the page before stays in a cached layout, so the change of the layout element shows the change of the page
    await expect.poll(() => app.evaluate((to) => {
      const layouts = [...document.querySelectorAll('.cached-layout')];
      return layouts.length === 1 && layouts[0] !== (window as any).shownLayout && !!layouts[0].querySelector(`:scope > .${to}`);
    }, route)).toBe(true);
    await app.evaluate(() => void delete (window as any).shownLayout);
  };

  test('reports no leak for Aurelia 1 routes whose layout has view-cache', async () => {
    const { app, panel } = await openMemory('http://localhost:4175/cached-list?cached');
    await expect(app.locator('.cached-list-heading')).toHaveCount(1);
    await runCheck(panel, async () => {
      await cachedRoute(app, 'cached-detail');
      await cachedRoute(app, 'cached-list');
    });
    // the left text of earlier pages makes DOM nodes grow, so the sentence can be the longer one
    expect(await text(panel, '.leak-result-heading')).toMatch(/^No leak/);
    expect(await texts(panel, '.leak-row-line')).toEqual([]);
    panel.close();
  });

  test('still finds the Aurelia 1 leaky page between routes whose layout has view-cache', async () => {
    const { app, panel } = await openMemory('http://localhost:4175/cached-list?cached&leak');
    await expect(app.locator('.cached-list-heading')).toHaveCount(1);
    await runCheck(panel, async () => {
      await app.click('.nav-leaky');
      await expect(app.locator('.leaky-page')).toBeVisible();
      await expect(app.locator('.cached-layout')).toHaveCount(0);
      await cachedRoute(app, 'cached-list');
    });
    expect(await texts(panel, '.leak-row-line')).toEqual(['leaky-page']);
    expect(await texts(panel, '.leak-reasons li')).toEqual(['Message subscription to "leaky:ping" was not disposed (added in activate())']);
    panel.close();
  });

  test('waits at Check for a Profiler recording that began during the check, and reports no leak after its Stop', async () => {
    const { app, panel } = await openMemory('http://localhost:4175/');
    const trip = async () => {
      await app.click('.nav-about');
      await expect(app.locator('.about-page')).toBeVisible();
      await app.click('.nav-home');
      await expect(app.locator('.home-page')).toBeVisible();
    };
    for (const [button, step] of [['Check for leaks', 1], ['Start', 2]]) {
      await expect.poll(() => press(panel, String(button))).toBe(true);
      await expect.poll(() => text(panel, '.leak-step-heading')).toBe(`Step ${step} of 3`);
    }
    await trip();
    await toggleProfiler(panel);
    await expect.poll(() => profiling(app)).toBe(true);
    expect(await press(panel, 'Next')).toBe(true);
    await expect.poll(() => text(panel, '.leak-step-heading')).toBe('Step 3 of 3');
    await trip();
    expect(await press(panel, 'Check')).toBe(true);
    await expect.poll(() => text(panel, '[role=alert]')).toContain('Stop recording in the Profiler first');
    await toggleProfiler(panel);
    await expect.poll(() => profiling(app)).toBe(false);
    await expect.poll(() => press(panel, 'Check')).toBe(true);
    await expect.poll(() => text(panel, '.leak-result-heading'), { timeout: 10000 }).not.toBeNull();
    // the same delay of Chrome as in runCheck: on Linux a heap snapshot right after such a report finds nothing that holds the components
    if ((await text(panel, '.leak-result-heading')) !== NO_LEAKS) {
      await noteFalseReport(panel);
      expect(await press(panel, 'Start again')).toBe(true);
      await runCheck(panel, trip, trip, false);
    }
    expect(await text(panel, '.leak-result-heading')).toBe(NO_LEAKS);
    panel.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`waits for the Profiler, and reports no leak while the Timeline records on ${name}`, async () => {
      const { app, panel } = await openMemory(url);
      const button = `[...document.querySelectorAll('#panel-memory button')].find((b) => b.textContent.trim() === 'Check for leaks')`;
      const record = async (tab: string) => {
        await showTab(panel, tab);
        await expect.poll(() => panel.eval<boolean>(`(() => { const b = document.querySelector('#panel-${tab.toLowerCase()} .record-btn'); b?.click(); return !!b; })()`)).toBe(true);
        await showTab(panel, 'Memory');
      };
      await record('Profiler');
      await expect.poll(() => panel.eval<string>(`${button}.title`)).toContain('Stop recording in the Profiler first');
      await record('Profiler');
      await expect.poll(() => panel.eval<string>(`${button}.title`)).toBe('');
      await record('Timeline');
      await runCheck(panel, async () => {
        await app.click('.nav-about');
        await expect(app.locator('.about-page')).toBeVisible();
        await app.click('.nav-home');
        await expect(app.locator('.home-page')).toBeVisible();
      });
      expect(await text(panel, '.leak-result-heading')).toBe(NO_LEAKS);
      panel.close();
    });

    test(`reports no leak for a route round trip on ${name}`, async () => {
      const { app, panel } = await openMemory(url);
      await expect(app.locator('.nav-about')).toBeVisible();
      await runCheck(panel, async () => {
        await app.click('.nav-about');
        await expect(app.locator('.about-page')).toBeVisible();
        await app.click('.nav-user');
        await expect(app.locator('.user-detail')).toBeVisible();
        await app.click('.nav-home');
        await expect(app.locator('.home-page')).toBeVisible();
      });
      expect(await text(panel, '.leak-result-heading')).toBe(NO_LEAKS);
      panel.close();
    });
  }

  test('names the window path that keeps a removed route component', async ({ baseURL }) => {
    const { app, panel } = await openMemory(`${baseURL}/`);
    await expect(app.locator('.nav-about')).toBeVisible();
    await runCheck(panel, async () => {
      await app.click('.nav-about');
      await expect(app.locator('.about-page')).toBeVisible();
      // An app-side page cache: the only thing that keeps the about page after it is removed
      await app.evaluate(() => ((window as any).pageCache = { pages: [(document.querySelector('about-page') as any).$au['au:resource:custom-element'].viewModel] }));
      await app.click('.nav-home');
      await expect(app.locator('.home-page')).toBeVisible();
    });
    expect(await text(panel, '.leak-result-heading')).toBe('1 removed component is still in memory');
    expect(await text(panel, '.leak-row-line')).toBe('about-page');
    expect(await texts(panel, '.leak-reasons li')).toEqual(['Still referenced from window.pageCache.pages[0]']);
    panel.close();
  });

  for (const [name, url, value] of [['Aurelia 2', 'http://localhost:4192/', 'http'], ['Aurelia 1', 'http://localhost:4175/', 'user']]) {
    test(`does not report a route component that was inspected and had a value expanded on ${name}`, async () => {
      const { app, panel } = await openMemory(url);
      await expect(app.locator('.nav-user')).toBeVisible();
      const ROWS = `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-detail')`;
      const VALUE_ROW = `[...document.querySelectorAll('#panel-components inspector-view .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(value)})`;
      const inspectUserDetail = async () => {
        await app.click('.nav-user');
        await expect(app.locator('.user-detail')).toBeVisible();
        await showTab(panel, 'Components');
        await expect.poll(() => panel.eval<number>(`${ROWS}.length`), { timeout: 15000 }).toBe(1);
        // The tree can still be re-rendering after the route change, so click until the inspector shows it
        await expect.poll(() => panel.eval<string>(`(${ROWS}[0]?.querySelector('.node-name').click(), document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim())`), { timeout: 10000 }).toBe('user-detail');
        await expect.poll(() => panel.eval<boolean>(`!!${VALUE_ROW}?.querySelector('button.disclosure')`), { timeout: 10000 }).toBe(true);
        // The inspector keeps a row expanded across selections and can draw it again on a slow page, so click each closed button once
        await expect.poll(() => panel.eval<string | null>(`(() => {
          const b = ${VALUE_ROW}?.querySelector('button.disclosure');
          const expanded = b?.getAttribute('aria-expanded') ?? null;
          if (expanded === 'false' && window.__clicked !== b) (window.__clicked = b).click();
          return expanded;
        })()`), { timeout: 15000 }).toBe('true');
      };
      // The fetch client keeps the container of the first user-detail that resolved it, so that one is made before the check
      await app.click('.nav-user');
      await expect(app.locator('.user-detail')).toBeVisible();
      await app.click('.nav-home');
      await expect(app.locator('.home-page')).toBeVisible();
      await runCheck(
        panel,
        async () => {
          await inspectUserDetail();
          await showTab(panel, 'Memory');
        },
        async () => {
          await app.click('.nav-home');
          await expect(app.locator('.home-page')).toBeVisible();
          await inspectUserDetail();
          // Removed while it stays selected with a value expanded: the inspector keeps asking for it during the second trip
          await app.click('.nav-home');
          await expect(app.locator('.home-page')).toBeVisible();
          await expect.poll(() => panel.eval<number>(`${ROWS}.length`), { timeout: 15000 }).toBe(0);
          await showTab(panel, 'Memory');
        },
      );
      // The second trip starts on user-detail and ends on home, so the counts differ
      expect(await text(panel, '.leak-result-heading')).toMatch(/^No leak/);
      panel.close();
    });
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`frees a page whose own service was watched, and the watch ends with it, on ${name}`, async () => {
      const { app, panel } = await openMemory(url);
      const logged: string[] = [];
      app.on('console', (message) => message.text().includes('.count:') && logged.push(message.text()));
      const visit = async () => {
        await app.click('.nav-about');
        await expect(app.locator('.about-page')).toBeVisible();
      };
      const leave = async () => {
        await app.click('.nav-home');
        await expect(app.locator('.home-page')).toBeVisible();
      };
      // Only the container of the page holds the service, so it can go with the page
      const giveService = () => app.evaluate(() => {
        const page = window as any;
        const own = (document.querySelector('about-page') as any)?.$au?.['au:resource:custom-element'].container;
        class PageCounter { count = 0; }
        const service = new PageCounter();
        if (own) {
          const Resolver = own.root.getResolver(own.root.constructor, true)?.constructor ?? [...own.root._resolvers.values()].find((r: any) => '_state' in r || '_strategy' in r).constructor;
          own.registerResolver(PageCounter, new Resolver(PageCounter, 0, service));
        } else (document.querySelector('[aurelia-app]') as any ?? document.body).aurelia.root.viewModel.router.viewPorts.default.view.container.registerInstance(PageCounter, service);
        const ref = new WeakRef(service);
        page.countUp = () => { const it = ref.deref(); if (it) it.count++; return !!it; };
      });
      const S = '#panel-services';
      const item = (role: string, label: string) => `[...document.querySelectorAll('${S} [role=${role}]')].find((t) => t.getAttribute('aria-label').startsWith(${js(`${label},`)}))`;
      const row = `[...document.querySelectorAll('${S} section[aria-label="State"] .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === 'count')`;
      const watch = async () => {
        await showTab(panel, 'Services');
        // The row of the page that went stays until the next read, and a click on it ends at the root container
        await expect(async () => {
          for (const target of [item('treeitem', 'about-page'), item('option', 'PageCounter')]) {
            await expect.poll(() => panel.eval<boolean>(`(${target}?.click(), !!${target})`), { timeout: 2000 }).toBe(true);
          }
          await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 2000 }).toBe(true);
        }).toPass({ timeout: 20000 });
        await panel.eval(chooseRowAction(row, 'Log changes to console'));
        await expect.poll(() => panel.eval<string>(`${row}?.querySelector('.watch-badge')?.textContent.trim() ?? ''`)).toBe('logs changes');
        const before = logged.length;
        await app.evaluate(() => (window as any).countUp());
        await expect.poll(() => logged.length).toBe(before + 1);
        await showTab(panel, 'Memory');
      };
      const trip = async () => {
        await visit();
        await giveService();
        await watch();
        await leave();
      };
      await runCheck(panel, trip);
      // home-page can be named when Chrome frees it late; this test is about the page that owns the service
      expect(await texts(panel, '.leak-row-line')).not.toContain('about-page');
      const before = logged.length;
      await app.evaluate(() => (window as any).countUp());
      // a line of the page itself is the sign that a line of the watch would have come
      await app.evaluate(() => console.log('end.count:'));
      await expect.poll(() => logged.at(-1)).toBe('end.count:');
      expect(logged).toHaveLength(before + 1);
      panel.close();
    });
  }

  test('reports no leak for the cached toggled panel', async ({ baseURL }) => {
    const { app, panel } = await openMemory(`${baseURL}/`);
    await expect(app.locator('toggled-panel')).toBeVisible();
    await runCheck(panel, async () => {
      await app.click('.toggle-panel-btn');
      await expect(app.locator('toggled-panel')).toHaveCount(0);
      await app.click('.toggle-panel-btn');
      await expect(app.locator('toggled-panel')).toBeVisible();
    });
    expect(await text(panel, '.leak-result-heading')).toBe(NO_LEAKS);
    expect(await press(panel, 'Close')).toBe(true);
    await expect.poll(() => text(panel, '.memory-empty')).not.toBeNull();
    panel.close();
  });
});
