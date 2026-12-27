import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, connectSidebar, expectAppSource, expectFindFocus, frontend, inspectInElements, launchWithDevTools, openInternals, realKey, showPanel, type Cdp } from '../helpers/devtools-cdp';
import { misplaced, sectionIndents, type SectionIndent } from '../helpers/indent';

// The Components inspector in real DevTools: selection goes through inspectedWindow.eval and getCustomElementInfo on the host.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
/** Clicks Internals and the section header until they read expanded; a click can land on a header that a re-render replaces right after */
const expandSection = (id: string) => `(() => {
  const internals = document.querySelector(${js(`${INSPECTOR} [data-section="internals"]`)});
  if (internals?.getAttribute('aria-expanded') === 'false') internals.click();
  const h = document.querySelector(${js(`${INSPECTOR} .section-header[data-section="${id}"]`)});
  if (h && h.getAttribute('aria-expanded') !== 'true') h.click();
  return h?.getAttribute('aria-expanded') ?? '';
})()`;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ATTRIBUTE_NAMES = `[...document.querySelectorAll(${js(`${INSPECTOR} .attribute-name`)})].map((n) => n.textContent.trim())`;
const HAS_ATTRIBUTES_SECTION = `[...document.querySelectorAll(${js(`${INSPECTOR} .section-title`)})].some((t) => t.textContent.trim() === 'Custom attributes')`;

async function select(panel: Cdp, name: string, row = name) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(row)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(row));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Components inspector in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('lists only real custom attributes, never the custom element itself', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('shadow-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'shadow-card');
    await expect.poll(() => panel.eval<boolean>(HAS_ATTRIBUTES_SECTION)).toBe(true);
    await panel.eval(`(() => { const h = [...document.querySelectorAll(${js(`${INSPECTOR} .section-header`)})].find((h) => h.textContent.includes('Custom attributes')); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => panel.eval<string[]>(ATTRIBUTE_NAMES)).toEqual(['highlight']);

    await select(panel, 'user-card');
    await panel.eval('new Promise((r) => setTimeout(r, 500))');
    expect(await panel.eval<boolean>(HAS_ATTRIBUTES_SECTION)).toBe(false);
    panel.close();
  });

  test('a custom attribute row names the tag it stands on, is found by its name alone and opens the attribute', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('shadow-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const rows = `[...document.querySelectorAll('#component-tree [role=treeitem]')].filter((r) => r.checkVisibility()).map((r) => r.querySelector('.node-name').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(rows), { timeout: 10000 }).toEqual(expect.arrayContaining(['shadow-card[highlight]', 'if']));
    expect((await panel.eval<string[]>(rows)).filter((name) => /\[(href|load)\]/.test(name))).toEqual([]);
    expect((await panel.eval<string[]>(rows)).filter((name) => /^(load|highlight)$|\[(if|repeat)\]/.test(name))).toEqual([]);

    const search = (text: string) => panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search input'); s.value = ${js(text)}; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await search('href');
    await expect.poll(() => panel.eval<string[]>(rows)).toContain('a[href]');
    await search('load');
    await expect.poll(() => panel.eval<string[]>(rows)).toContain('a[load]');
    await panel.eval(`(document.getElementById('tree-' + ${COMPONENT_ID('a[load]')}).querySelector('.node-name').click(), true)`);
    await search('');
    await expect.poll(async () => (await panel.eval<string[]>(rows)).filter((name) => /\[(href|load)\]/.test(name))).toEqual(['a[load]']);
    expect(await panel.eval<string>(`document.querySelector('#component-tree [aria-selected="true"] .node-name')?.textContent.trim()`)).toBe('a[load]');
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-components .tree-hidden-note')`)).toBe(false);
    await search('highlight');
    await expect.poll(() => panel.eval<string[]>(rows)).not.toContain('a[load]');
    await expect.poll(() => panel.eval<string[]>(rows)).toContain('shadow-card[highlight]');
    await panel.eval(`(document.getElementById('tree-' + ${COMPONENT_ID('shadow-card[highlight]')}).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('highlight');
    panel.close();
  });

  for (const { version, url, element } of [
    { version: 2, url: 'http://localhost:4192/', element: 'counter' },
    { version: 1, url: 'http://localhost:4175/', element: 'counter' },
  ]) {
    test(`Scroll into view scrolls the page to a component and to a containerless one on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator(element).first()).toBeVisible();
      await app.evaluate(() => {
        document.body.style.paddingBottom = '5000px';
        window.scrollTo(0, document.body.scrollHeight);
      });
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const inViewport = (selector: string) => app.evaluate((s) => {
        const r = document.querySelector(s)!.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      }, selector);

      for (const [name, selector] of [[element, element], ['plain-note', '.plain-note']]) {
        await app.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        expect(await inViewport(selector)).toBe(false);
        await select(panel, name);
        await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
        await panel.eval(`([...document.querySelectorAll('[role=menuitem]')].find((i) => i.textContent.trim() === 'Scroll into view').click(), true)`);
        await expect.poll(() => inViewport(selector)).toBe(true);
      }
      panel.close();
    });
  }

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`More actions takes focus and Escape closes it without opening the Console drawer on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const devtools = await frontend(port);
      const drawerVisible = `(async () => (await import('./ui/legacy/legacy.js')).InspectorView.InspectorView.instance().drawerVisible())()`;
      expect(await devtools.eval<boolean>(drawerVisible)).toBe(false);
      await select(panel, 'counter');
      await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role') ?? ''`)).toBe('menuitem');
      await realKey(panel, 'Escape', 'Escape', 0);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(`${INSPECTOR} [role=menu]`)})`)).toBe(false);
      expect(await panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('More actions');
      await panel.eval('new Promise((r) => setTimeout(() => r(true), 300))');
      expect(await devtools.eval<boolean>(drawerVisible)).toBe(false);
      devtools.close();
      panel.close();
    });
  }

  // Clicks each collapsed section header (top-level and Internals groups) and data flow row once and returns what is still loading or collapsed.
  const expandStep = (scope: string) => `(() => {
    const clicked = (window.__e2eClicked ??= new WeakSet());
    const pending = [];
    if (document.querySelector(${js(`${scope} .loading-bar`)})) pending.push('loading');
    if (!document.querySelector(${js(`${scope} .internals-body`)})) pending.push('internals');
    for (const h of document.querySelectorAll(${js(`${scope} .section-header, ${scope} .flow-head`)})) {
      if (h.getAttribute('aria-expanded') === 'true') continue;
      pending.push(h.textContent.trim().replace(/\\s+/g, ' ').slice(0, 30));
      if (!clicked.has(h)) (clicked.add(h), h.click());
    }
    return pending;
  })()`;
  const openAllInternals = async (cdp: Cdp, scope: string, label: string) => {
    await cdp.eval(`(window.__e2eClicked = new WeakSet(), true)`);
    await cdp.eval(openInternals(scope));
    await expect.poll(() => cdp.eval<string[]>(expandStep(scope)), { timeout: 10000, message: label }).toEqual([]);
    await expect.poll(async () => misplaced(await cdp.eval<SectionIndent[]>(sectionIndents(scope))), { message: label }).toEqual([]);
  };
  const controllerOffset = async (cdp: Cdp, scope: string) => {
    const sections = await cdp.eval<SectionIndent[]>(sectionIndents(scope));
    const controller = sections.find((s) => s.title === 'Controller');
    return controller && controller.children.length ? Math.round(controller.children[0].left - controller.disclosure) : undefined;
  };

  test('a router hook row reads (router) and Open in Sources lands on the hook', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/users/1');
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'user-detail');
    await panel.eval(openInternals(INSPECTOR));
    await expect.poll(() => panel.eval<string>(expandSection('lifecycle'))).toBe('true');
    const rowTexts = `[...document.querySelectorAll(${js(`${INSPECTOR} .hook-row`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(rowTexts)).toEqual(['canLoad (router)', 'loading (router) async']);
    const open = `document.querySelector(${js(`${INSPECTOR} .hook-row button[aria-label="Open router hook loading in Sources"]`)})`;
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-detail\.ts +loading\(/);
    devtools.close();
    panel.close();
  });

  test('a lifecycle hook class row names AuditHooks.loading() and Open in Sources lands on audit-hooks.ts', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/users/1');
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'user-detail');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(`(document.querySelector(${js(`${INSPECTOR} .section-header[data-section="lifecycle"]`)}).click(), true)`);
    const classRows = `[...document.querySelectorAll(${js(`${INSPECTOR} .hook-class-row`)})].map((r) => [r.previousElementSibling.querySelector('.hook-name')?.textContent.trim(), r.textContent.replace(/\\s+/g, ' ').trim()])`;
    await expect.poll(() => panel.eval<string[][]>(classRows)).toEqual([['loading', 'also runs AuditHooks.loading()']]);
    const step = `(() => { const r = document.querySelector(${js(`${INSPECTOR} .hook-class-row`)}); return Math.round(r.querySelector('.hook-class-text').getBoundingClientRect().left - r.previousElementSibling.querySelector('.hook-name').getBoundingClientRect().left); })()`;
    expect(await panel.eval<number>(step)).toBe(12);
    await panel.eval(`(document.querySelector(${js(`${INSPECTOR} .hook-class-row button[aria-label="Open AuditHooks.loading() in Sources"]`)}).click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /audit-hooks\.ts +loading\(/);
    devtools.close();

    await select(panel, 'nav-bar');
    await expect.poll(() => panel.eval<string>(`document.querySelector(${js(INSPECTOR)})?.textContent ?? ''`)).toContain('This component implements no lifecycle hooks.');
    await expect.poll(() => panel.eval<string[][]>(classRows)).toEqual([]);
    panel.close();
  });

  test('the Elements pane on user-detail shows the AuditHooks.loading() row and Open template in editor', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/users/1');
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const devtools = await inspectInElements(port, 'user-detail');
    const sidebar = await connectSidebar(port);
    const SIDEBAR = 'sidebar-app inspector-view';
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${SIDEBAR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-detail');
    await sidebar.eval(openInternals(SIDEBAR));
    const lifecycle = `(() => { const h = document.querySelector(${js(`${SIDEBAR} .section-header[data-section="lifecycle"]`)}); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); return h?.getAttribute('aria-expanded') ?? ''; })()`;
    await expect.poll(() => sidebar.eval<string>(lifecycle)).toBe('true');
    const classRow = `(() => { const r = document.querySelector(${js(`${SIDEBAR} .hook-class-row`)}); if (!r) return null; const actions = r.querySelector('.open-actions'); return { text: r.textContent.replace(/\\s+/g, ' ').trim(), sources: !!actions?.querySelector('button[aria-label="Open AuditHooks.loading() in Sources"]'), atEnd: actions === r.lastElementChild }; })()`;
    await expect.poll(() => sidebar.eval(classRow)).toEqual({ text: 'also runs AuditHooks.loading()', sources: true, atEnd: true });

    await sidebar.eval(`(document.querySelector(${js(`${SIDEBAR} button[aria-label="More actions"]`)}).click(), true)`);
    const items = `[...document.querySelectorAll(${js(`${SIDEBAR} [role="menuitem"]`)})].map((el) => el.textContent.trim())`;
    await expect.poll(() => sidebar.eval<string[]>(items), { timeout: 10000 }).toEqual(expect.arrayContaining(['Open template in editor']));
    expect(await sidebar.eval<string[]>(items)).not.toContain('Open template in Sources');
    sidebar.close();
    devtools.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`Internals rows start under their group header in the panel and the Elements pane on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      for (const name of ['app', 'home-page', 'counter', 'user-card']) {
        await select(panel, name);
        await openAllInternals(panel, INSPECTOR, name);
        await expect.poll(() => controllerOffset(panel, INSPECTOR)).toBeDefined();
        if (name === 'home-page') {
          const titles = (await panel.eval<SectionIndent[]>(sectionIndents(INSPECTOR))).map((s) => s.title);
          expect(titles).toEqual(expect.arrayContaining(version === 2 ? ['Route', 'Evaluate'] : ['Evaluate']));
        }
      }
      await select(panel, 'counter');
      const panelOffset = await controllerOffset(panel, INSPECTOR);
      panel.close();

      const devtools = await inspectInElements(port, 'counter');
      const sidebar = await connectSidebar(port);
      const SIDEBAR = 'sidebar-app inspector-view';
      await expect.poll(() => sidebar.eval<string>(`document.querySelector('${SIDEBAR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('counter');
      await openAllInternals(sidebar, SIDEBAR, 'Elements pane counter');
      await expect.poll(() => controllerOffset(sidebar, SIDEBAR)).toBeDefined();
      expect(Math.abs((await controllerOffset(sidebar, SIDEBAR))! - panelOffset!)).toBeLessThanOrEqual(1);
      sidebar.close();
      devtools.close();
    });
  }

  const DEFINITION_ROWS = `[...document.querySelectorAll(${js(`${INSPECTOR} .definition-row:not(.template-file-row)`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`;
  async function definition(panel: Cdp, name: string, row = name) {
    await select(panel, name, row);
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(`(() => { const h = document.querySelector(${js(`${INSPECTOR} [data-section="definition"]`)}); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(async () => (await panel.eval<string[]>(DEFINITION_ROWS))[0]).toBe(`Name: ${name}`);
    return panel.eval<string[]>(DEFINITION_ROWS);
  }

  test('Definition lists the public definition fields on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('shadow-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const card = await definition(panel, 'shadow-card');
    expect(card).toContain('Shadow DOM: open');
    expect(card.join(' ')).not.toContain('Containerless');
    const note = await definition(panel, 'plain-note');
    expect(note).toContain('Containerless: Yes');
    expect(note.join(' ')).not.toMatch(/Shadow DOM|Capture|: (No|none|0|–)( |$)/);
    panel.close();
  });

  test('Definition on Aurelia 1 reads slots and own view resources and leaves out fields a behavior does not have', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    expect(await definition(panel, 'plain-note')).toEqual(['Name: plain-note', 'Containerless: Yes']);
    expect(await definition(panel, 'service-scope')).toContain('Registered resources: 1');
    expect(await panel.eval<string>(`[...document.querySelectorAll(${js(`${INSPECTOR} .definition-row`)})].find((r) => r.textContent.includes('Registered resources')).title`)).toContain('local-tag');
    expect(await definition(panel, 'highlight', 'counter[highlight]')).toEqual(expect.arrayContaining(['Name: highlight', 'Aliases: hl']));
    panel.close();
  });

  test('while picking, the tree row under the page pointer is marked and clears on Escape', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('shadow-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(COMPONENT_ID('shadow-card')), { timeout: 10000 }).toBeTruthy();
    const hovered = `[...document.querySelectorAll('.picker-hover .node-name')].map((n) => n.textContent.trim())`;
    await panel.eval(`(document.querySelector('button[aria-keyshortcuts="Alt+P"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('button[aria-keyshortcuts="Alt+P"]').getAttribute('aria-pressed')`)).toBe('true');
    await app.locator('shadow-card').scrollIntoViewIfNeeded();
    const card = (await app.locator('shadow-card').boundingBox())!;
    await app.mouse.move(card.x + 4, card.y + 4);
    await expect.poll(() => panel.eval<string[]>(hovered)).toEqual(['shadow-card']);
    await app.locator('static-badge').scrollIntoViewIfNeeded();
    const badge = (await app.locator('static-badge').boundingBox())!;
    await app.mouse.move(badge.x + 2, badge.y + 2);
    await expect.poll(() => panel.eval<string[]>(hovered)).toEqual(['static-badge']);
    await app.keyboard.press('Escape');
    await expect.poll(() => panel.eval<string[]>(hovered)).toEqual([]);
    panel.close();
  });

  test('Ctrl+F on a Components tree row focuses Find component and DevTools does not open its own Find bar', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'user-card');
    await expectFindFocus(panel, 'components', 'Find component');
    panel.close();
  });

  test('Internals starts collapsed and stays expanded after selecting another component', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const internals = `document.querySelector(${js(`${INSPECTOR} [data-section="internals"]`)})`;
    const titles = `[...document.querySelectorAll(${js(`${INSPECTOR} .section-title`)})].map((t) => t.textContent.trim())`;

    await select(panel, 'user-card');
    expect(await panel.eval<string>(`${internals}.getAttribute('aria-expanded')`)).toBe('false');
    expect(await panel.eval<string[]>(titles)).not.toContain('Lifecycle hooks');
    expect(await panel.eval<string>(`document.querySelector(${js(`${INSPECTOR} [data-section="reactivity"]`)}).getAttribute('aria-expanded')`)).toBe('false');
    expect((await panel.eval<string[]>(titles)).at(-1)).toBe('Evaluate');
    await panel.eval(`(${internals}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(titles)).toContain('Lifecycle hooks');

    await select(panel, 'counter');
    expect(await panel.eval<string>(`${internals}.getAttribute('aria-expanded')`)).toBe('true');
    await expect.poll(async () => (await panel.eval<string[]>(titles)).slice(0, 4)).toEqual(['Bindables', 'Properties', 'Computed', 'Dependency injection']);
    expect(await panel.eval<string[]>(`['computed', 'dependencies'].map((id) => document.querySelector('${INSPECTOR} [data-section="' + id + '"]').getAttribute('aria-expanded'))`)).toEqual(['true', 'false']);
    panel.close();
  });

  test('reading the Dependency injection section of di-modes three times creates no transient RequestId', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('.di-modes')).toBeVisible();
    const requestIds = () => app.evaluate(() => (window as any).__fixtureRequestIds() as number);
    const made = await requestIds();
    const requestIdName = await app.evaluate(() => (window as any).__fixtureServiceNames.RequestId as string);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const open = async (section: string) => {
      const header = `document.querySelector(${js(`${INSPECTOR} [data-section="${section}"]`)})`;
      await expect.poll(() => panel.eval<string | null>(`${header}?.getAttribute('aria-expanded') ?? null`)).not.toBeNull();
      if ((await panel.eval<string>(`${header}.getAttribute('aria-expanded')`)) === 'false') await panel.eval(`(${header}.click(), true)`);
    };
    const requestIdRow = `[...document.querySelectorAll(${js(`${INSPECTOR} .dep-row`)})].find((r) => r.querySelector('.dep-key')?.textContent.trim() === ${js(requestIdName)})`;

    await select(panel, 'di-modes');
    await open('internals');
    await open('dependencies');
    for (let read = 0; read < 3; read++) {
      await select(panel, 'counter');
      await select(panel, 'di-modes');
      await expect.poll(() => panel.eval<boolean>(`!!${requestIdRow}`)).toBe(true);
    }
    expect(await panel.eval<boolean>(`!${requestIdRow}.querySelector('.dep-name, .dep-preview')`)).toBe(true);
    expect(await requestIds()).toBe(made);
    panel.close();
  });

  test('injected rows say which container answers them on di-modes and service-scope', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('.di-modes')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const header = `document.querySelector(${js(`${INSPECTOR} [data-section="dependencies"]`)})`;
    // Each row as "<facts after the kind> [in N containers]", then its title
    const fromLines = `[...document.querySelectorAll(${js(`${INSPECTOR} .dep-row`)})].map((r) => { const c = r.cloneNode(true); c.querySelectorAll('.dep-kind, .dep-kind + .dep-sep, .dep-shadow-short').forEach((e) => e.remove()); return (c.querySelector('.dep-facts').textContent + ' ' + (c.querySelector('.dep-shadow')?.textContent ?? '')).replace(/\\s+/g, ' ').trim(); })`;
    const titles = `[...document.querySelectorAll(${js(`${INSPECTOR} .dep-row`)})].map((r) => r.title)`;

    await select(panel, 'di-modes');
    await panel.eval(openInternals(INSPECTOR));
    await expect.poll(() => panel.eval<string | null>(`${header}?.getAttribute('aria-expanded') ?? null`)).not.toBeNull();
    if ((await panel.eval<string>(`${header}.getAttribute('aria-expanded')`)) === 'false') await panel.eval(`(${header}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(fromLines)).toEqual(['transient · Root container', 'singleton · Root container', 'instance · Root container', 'instance · di-modes']);
    expect(await panel.eval<number>(`document.querySelectorAll(${js(`${INSPECTOR} .dep-from, ${INSPECTOR} .dep-preview`)}).length`)).toBe(0);

    await select(panel, 'service-scope');
    await expect.poll(() => panel.eval<string[]>(fromLines)).toEqual(['singleton · Root container in 2 containers', "this component's container", 'singleton · service-scope']);
    expect(await panel.eval<string[]>(titles)).toEqual(['from Root container · singleton; also registered in service-scope (not used)', "this component's container", 'from service-scope · singleton']);
    const owner = `document.querySelector(${js(`${INSPECTOR} .dep-facts button[aria-label="Select service-scope in Components"]`)})`;
    expect(await panel.eval<boolean>(`!!${owner}`)).toBe(true);
    panel.close();
  });

  test('Open in Sources lands on the component class file through the source map', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'user-card');
    const open = `document.querySelector(${js(`${INSPECTOR} button[aria-label="Open in Sources"]`)})`;
    await expect.poll(() => panel.eval<boolean>(`!!${open} && ${open}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-card\.ts /);
    devtools.close();
    panel.close();
  });

  test('Open in Sources on a lifecycle hook row lands on the hook in the original file', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    await app.locator('.break-widget input').check();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'broken-widget');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(`(document.querySelector(${js(`${INSPECTOR} .section-header[data-section="lifecycle"]`)}).click(), true)`);
    const open = `document.querySelector(${js(`${INSPECTOR} .hook-row button[aria-label="Open binding in Sources"]`)})`;
    await expect.poll(() => panel.eval<string>(`${open}?.title`)).toBe('Open broken-widget.binding() in Sources');
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /broken-widget.ts /);
    devtools.close();
    panel.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    const rows = (name: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].filter((r) => r.querySelector('.property-name').textContent === ${js(name)})`;
    const cardRows = `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-card').length`;
    const expand = async (panel: Cdp, name: string) => {
      await expect.poll(() => panel.eval<boolean>(`!!${rows(name)}[0]?.querySelector('.disclosure')`)).toBe(true);
      await panel.eval(`(${rows(name)}[0].querySelector('.disclosure').click(), true)`);
    };

    test(`shows a Date as readable, editable text on a row that does not expand on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'plain-note');

      await expect.poll(() => panel.eval<number>(`${rows('createdAt')}.length`)).toBe(1);
      expect(await panel.eval<string>(`${rows('createdAt')}[0].querySelector('.property-value').textContent.trim()`)).toBe('Date 2026-12-07T10:00:00.000Z');
      expect(await panel.eval<number>(`${rows('createdAt')}[0].querySelectorAll('.disclosure').length`)).toBe(0);
      expect(await panel.eval<string>(`${rows('createdAt')}[0].querySelector('.property-value').title`)).toBe('Click to edit');
      panel.close();
    });

    test(`expands a 250-item list in groups and edits an item inside a group on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'plain-note');

      await expand(panel, 'bigList');
      await expand(panel, '[200 … 249]');
      await expect.poll(() => panel.eval<number>(`${rows('249')}.length`)).toBe(1);
      expect(await panel.eval<number>(`${rows('199')}.length`)).toBe(0);
      expect(await panel.eval<string>(`${rows('[200 … 249]')}[0].querySelector('.property-name').title`)).toBe('Items 200 to 249');

      await expand(panel, '[100 … 199]');
      await expect.poll(() => panel.eval<number>(`${rows('150')}.length`)).toBe(1);
      await panel.eval(`(${rows('150')}[0].querySelector('.property-value').click(), true)`);
      await panel.eval(`(() => { const e = document.querySelector(${js(`${INSPECTOR} .property-editor`)}); e.value = '7'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);

      await select(panel, 'app');
      await select(panel, 'plain-note');
      await expand(panel, 'bigList');
      await expand(panel, '[100 … 199]');
      await expect.poll(() => panel.eval<string>(`${rows('150')}[0]?.querySelector('.property-value').textContent.trim()`)).toBe('7');
      panel.close();
    });

    test(`expands and collapses an object row by clicking its name on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      // The template reads users, so its name is not dotted: a dotted one opens Reactivity instead
      await select(panel, 'app');

      const toggle = `${rows('users')}[0].querySelector('.disclosure')`;
      await expect.poll(() => panel.eval<string>(`${toggle}?.getAttribute('aria-expanded')`)).toBe('false');
      await panel.eval(`(${rows('users')}[0].querySelector('.property-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${toggle}.getAttribute('aria-expanded')`)).toBe('true');
      await expect.poll(() => panel.eval<number>(`${rows('1')}.length`)).toBe(1);
      expect(await panel.eval<number>(`document.querySelectorAll(${js(`${INSPECTOR} .property-editor`)}).length`)).toBe(0);

      await panel.eval(`(${rows('users')}[0].querySelector('.property-name').click(), true)`);
      await expect.poll(() => panel.eval<number>(`${rows('1')}.length`)).toBe(0);
      panel.close();
    });

    test(`reads built-in values and edits a typed array item on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}?values`);
      await expect(app.locator('value-zoo .read-bytes')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'value-zoo');

      const value = (name: string) => panel.eval<string>(`${rows(name)}[0]?.querySelector('.property-value').textContent.trim()`);
      await expect.poll(() => value('samples')).toMatch(/^Float64Array\(1000000\) \[0, 0, /);
      expect(await value('buffer')).toBe('ArrayBuffer(16)');
      expect(await value('cache')).toBe('WeakMap');
      expect(await value('ready')).toBe('Promise');
      expect(await panel.eval<string>(`${rows('cache')}[0].querySelector('.property-value').title`)).toBe('WeakMap\nEntries of a WeakMap cannot be listed.');
      expect(await panel.eval<number>(`${rows('cache')}[0].querySelectorAll('.disclosure').length`)).toBe(0);
      if (await app.evaluate(() => 'Temporal' in globalThis)) expect(await value('day')).toBe('Temporal.PlainDate 2026-12-08');

      const selectMs = await app.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const start = performance.now();
        hook.getCustomElementInfo(document.querySelector('value-zoo'), false);
        return performance.now() - start;
      });
      expect(selectMs).toBeLessThan(50);

      await expand(panel, 'bytes');
      await expect.poll(() => panel.eval<number>(`${rows('[0 … 99]')}.length`)).toBe(1);
      await expand(panel, '[0 … 99]');
      await expect.poll(() => panel.eval<number>(`${rows('0')}.length`)).toBe(1);
      await panel.eval(`(${rows('0')}[0].querySelector('.property-value').click(), true)`);
      await panel.eval(`(() => { const e = document.querySelector(${js(`${INSPECTOR} .property-editor`)}); e.value = '7'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
      await expect(async () => {
        await app.locator('value-zoo .read-bytes').click();
        await expect(app.locator('value-zoo .first-byte')).toHaveText('bytes[0] = 7', { timeout: 500 });
      }).toPass({ timeout: 5000 });
      panel.close();
    });

    test(`edits a Computed setter row through its setter on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'user-card');
      await panel.eval(openInternals(INSPECTOR));
      await expect.poll(() => panel.eval<string>(expandSection('computed'))).toBe('true');

      const read = (name: string) => `document.querySelector(${js(`${INSPECTOR} .computed-row button[aria-label="Read ${name}"]`)})`;
      await expect.poll(() => panel.eval<string>(`${read('displayName')}?.textContent.trim() ?? ''`)).toBe('(…)');
      expect(await panel.eval<number>(`${rows('displayName')}[0].querySelectorAll('.property-value').length`)).toBe(0);
      await panel.eval(`(${read('displayName')}.click(), true)`);
      const value = () => panel.eval<string>(`${rows('displayName')}[0]?.querySelector('.property-value').textContent.trim()`);
      await expect.poll(value).toBe('"John Doe"');
      const initials = `[...document.querySelectorAll(${js(`${INSPECTOR} .computed-row`)})].find((r) => r.textContent.includes('initials'))`;
      // A getter-only row shows its value when Aurelia already runs the getter, otherwise Read; never a bare name
      await panel.eval(`(${initials}.querySelector('.computed-read')?.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${initials}.querySelector('.property-value')?.textContent.trim() ?? ''`)).toMatch(/^"J/);

      await panel.eval(`(${rows('displayName')}[0].querySelector('.property-value').click(), true)`);
      await panel.eval(`(() => { const e = document.querySelector(${js(`${INSPECTOR} .computed-row .property-editor`)}); e.value = 'Ada'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
      await expect(app.locator('user-card .user-name').first()).toHaveText('Ada');
      await expect.poll(value).toBe('"Ada"');
      panel.close();
    });

    test(`lists the @observable step of profile-card under Properties, edits it through its setter and shows the handler's side effect on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}?profile`);
      await app.locator('.profile-card-btn').click();
      await expect(app.locator('profile-card')).toBeAttached();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'profile-card');

      const value = (name: string) => panel.eval<string>(`${rows(name)}[0]?.querySelector('.property-value').textContent.trim()`);
      await expect.poll(() => value('step')).toBe('1');
      const changes = Number(await value('stepChanges'));
      expect(await panel.eval<number>(`${rows('step')}.length`)).toBe(1);
      // The function Lazy.of(ApiClient) resolves to; v2 profile-card has no function field
      if (version === 1) expect(await value('getApi')).toBe('function');
      expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComputedProperties('profile-card').map((row: { name: string }) => row.name))).not.toContain('step');

      await panel.eval(`(${rows('step')}[0].querySelector('.property-value').click(), true)`);
      await panel.eval(`(() => { const e = document.querySelector(${js(`${INSPECTOR} .property-editor`)}); e.value = '5'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
      await expect.poll(() => value('step')).toBe('5');
      await expect.poll(() => value('stepChanges')).toBe(String(changes + 1));
      panel.close();

      await inspectInElements(port, 'profile-card').then((devtools) => devtools.close());
      const sidebar = await connectSidebar(port);
      const PANE_ROWS = (name: string) => `[...document.querySelectorAll('sidebar-app inspector-view .property-row')].filter((r) => r.querySelector('.property-name').textContent === ${js(name)})`;
      const paneValue = (name: string) => sidebar.eval<string>(`${PANE_ROWS(name)}[0]?.querySelector('.property-value').textContent.trim()`);
      await expect.poll(() => paneValue('step'), { timeout: 15000 }).toBe('5');
      await sidebar.eval(`(${PANE_ROWS('step')}[0].querySelector('.property-value').click(), true)`);
      await sidebar.eval(`(() => { const e = document.querySelector('sidebar-app inspector-view .property-editor'); e.value = '6'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
      await expect.poll(() => paneValue('step')).toBe('6');
      await expect.poll(() => paneValue('stepChanges')).toBe(String(changes + 2));
      sidebar.close();
    });

    test(`expands the object-valued Computed setter row contact one indent step in on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'user-card');
      await panel.eval(openInternals(INSPECTOR));
      await expect.poll(() => panel.eval<string>(expandSection('computed'))).toBe('true');

      const read = `document.querySelector(${js(`${INSPECTOR} .computed-row button[aria-label="Read contact"]`)})`;
      await expect.poll(() => panel.eval<boolean>(`!!${read}`)).toBe(true);
      await panel.eval(`(${read}.click(), true)`);
      await expand(panel, 'contact');
      await expect.poll(() => panel.eval<number>(`${rows('email')}.filter((r) => r.closest('.computed-row')).length`)).toBe(1);
      // a check that the next inspector refreshes add no second email row: give them time to run
      await app.waitForTimeout(3000);
      expect(await panel.eval<number[]>(`[${rows('email')}.filter((r) => r.closest('.computed-row')).length, ${rows('name')}.filter((r) => r.closest('.computed-row')).length]`)).toEqual([1, 0]);
      expect(await panel.eval<number>(`${rows('contact')}[0].querySelectorAll('.property-editor, .property-value.editable').length`)).toBe(0);
      const nameLeft = (name: string) => panel.eval<number>(`${rows(name)}.find((r) => r.closest('.computed-row')).querySelector('.property-name').getBoundingClientRect().left`);
      expect(Math.abs((await nameLeft('email')) - (await nameLeft('contact')) - 12)).toBeLessThanOrEqual(1);
      panel.close();
    });

    test(`edits users[0].name and deletes users[1] from the inspector on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'app');

      await expand(panel, 'users');
      await expand(panel, '0');
      await expect.poll(() => panel.eval<number>(`${rows('name')}.length`)).toBeGreaterThan(0);
      const lead = (name: string) => panel.eval<number>(`${rows(name)}[0].querySelector('.disclosure, .disclosure-spacer').getBoundingClientRect().left`);
      const [users, item, name] = [await lead('users'), await lead('0'), await lead('name')];
      expect(Math.abs(item - users - 12)).toBeLessThanOrEqual(1);
      expect(Math.abs(name - item - 12)).toBeLessThanOrEqual(1);
      await panel.eval(`(${rows('name')}[0].querySelector('.property-value').click(), true)`);
      await panel.eval(`(() => { const e = document.querySelector(${js(`${INSPECTOR} .property-editor`)}); e.value = 'Ann'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
      await expect(app.locator('user-card .user-name').first()).toHaveText('Ann', { timeout: 500 });

      const cards = await app.locator('user-card').count();
      const treeCards = await panel.eval<number>(cardRows);
      await panel.eval(`(${rows('1')}[0].querySelector('.row-more').click(), true)`);
      await panel.eval(`([...document.querySelectorAll('[role=menu] [role=menuitem]')].find((i) => i.textContent.trim() === 'Delete').click(), true)`);
      await expect(app.locator('user-card')).toHaveCount(cards - 1);
      await expect.poll(() => panel.eval<number>(cardRows)).toBe(treeCards - 1);
      await expect.poll(() => panel.eval<number>(`${rows('1')}.length`)).toBe(0);
      panel.close();
    });
  }
});
