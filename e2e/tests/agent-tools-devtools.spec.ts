import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { allowChanges, runTool } from '../helpers/agent-tool';
import { launchWithDevTools, openPanelReady, showPanel, waitForHook } from '../helpers/devtools-cdp';

// Chrome DevTools for agents dispatches devtoolstooldiscovery on the page; a synthetic event checks the contract the hook answers

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const PANEL_IDS = `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].map((r) => r.id.slice(5))`;

type Node = { id: string; name: string; children: Node[] };
const INSPECTOR = '#panel-components inspector-view';
const ROW = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === '${name}')`;
const VALUE = (name: string) => `[...document.querySelectorAll('${INSPECTOR} .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === '${name}')?.querySelector('.property-value')?.textContent.trim()`;
const flatten = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...flatten(node.children)]);

test.describe('Agent tools in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url, unregistered, tag, failing, fail, source, form } of [
    { version: 2, url: 'http://localhost:4192/', unregistered: '?nostore', tag: 'store-panel', failing: 'broken-widget', fail: (app: Page) => app.locator('.break-widget input').check(), source: { file: 'src/components/counter.ts', line: 3 }, form: { path: 'forms?plugins', name: 'forms-page', input: '.forms-name', missing: 'forms.nameHint' } },
    { version: 1, url: 'http://localhost:4175/', unregistered: '?nobadge', tag: 'static-badge', failing: 'failing-panel', fail: (app: Page) => app.locator('button.fail-attached-btn').click(), source: { file: 'src/components/counter.js', line: 4 }, form: { path: 'plugin-demo?plugin', name: 'plugin-demo', input: '.name-input', missing: 'demo.nameHint' } },
  ]) {
    test(`agent judgement loads with the first call that needs it, without the Aurelia panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const countLoads = () => app.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const provide = hook.provideAgents;
        (window as any).agentLoads = 0;
        hook.provideAgents = (judgement: unknown) => {
          (window as any).agentLoads++;
          provide(judgement);
        };
      });
      const loads = () => app.evaluate(() => (window as any).agentLoads as number);
      const bothAnswer = async () => {
        for (const result of await Promise.all([runTool(app, 'aurelia_issues'), runTool(app, 'aurelia_issues')])) expect(Array.isArray(result.issues)).toBe(true);
      };
      await waitForHook(app);
      await countLoads();
      expect((await runTool(app, 'aurelia_component_tree')).version).toBe(version);
      expect(await loads()).toBe(0);
      await bothAnswer();
      await app.evaluate(() => window.postMessage({ source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'agents-wanted', seq: 0, t: 0, payload: { code: 'window.forged = true' } }] }, '*'));
      await bothAnswer();
      expect(await loads()).toBe(1);
      expect(await app.evaluate(() => 'forged' in window)).toBe(false);

      await app.reload();
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      await countLoads();
      await bothAnswer();
      expect(await loads()).toBe(1);
    });

    test(`agent issues list a thrown activation first with its component on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      const before = await runTool(app, 'aurelia_issues');
      expect(before.off).toContain('Warnings: record the Timeline Warnings layer.');
      await fail(app);
      await expect.poll(async () => (await runTool(app, 'aurelia_issues')).issues[0], { timeout: 10000 }).toMatchObject({ kind: 'Error in a lifecycle hook', componentName: failing });
      // the open panel records messages for its Messaging tab, once it has loaded
      await expect.poll(async () => (await runTool(app, 'aurelia_issues')).records).toEqual({ timeline: false, messages: true, profiler: false, trackUpdates: false });
      const { aurelia, issues } = await runTool(app, 'aurelia_issues');
      expect(aurelia.major).toBe(version);
      expect((await runTool(app, issues[0].next.tool, issues[0].next.args))[0].message).toBe(issues[0].text);
    });

    test(`agent issues name an unregistered element with the advice of the Problems tab on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url + unregistered);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      const found = async () => (await runTool(app, 'aurelia_issues')).issues.find((issue: { kind: string }) => issue.kind === 'Unregistered element');
      await expect.poll(async () => (await found())?.text, { timeout: 10000 }).toBe(`<${tag}> is not registered`);
      const issue = await found();
      expect(issue).toMatchObject({ componentName: 'app', componentId: expect.stringMatching(/^aui-\d+$/), next: { tool: 'aurelia_read', args: { area: 'resources' } } });

      await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-problems')`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      const row = `[...document.querySelectorAll('#panel-problems [role=option]')].find((r) => r.getAttribute('aria-label').startsWith('Unregistered element'))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-problems [aria-label="Problem details"]').textContent.replace(/\\s+/g, ' ')`)).toContain(issue.advice);
    });

    test(`agent tools read the tree, a component and the Timeline on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      await expect.poll(() => panel.eval<number>(`${PANEL_IDS}.length`), { timeout: 10000 }).toBeGreaterThan(0);

      const tree = await runTool(app, 'aurelia_component_tree');
      expect(tree.version).toBe(version);
      const nodes = flatten(tree.components);
      const panelIds = await panel.eval<string[]>(PANEL_IDS);
      expect(panelIds.every((id) => nodes.some((node) => node.id === id))).toBe(true);
      const counter = nodes.find((node) => node.name === 'counter')!;
      expect(counter.id).toMatch(/^aui-\d+$/);

      const state = await runTool(app, 'aurelia_component_state', { id: counter.id });
      expect(state.host).toBe('counter');
      expect(state.bindables.find((row: { name: string }) => row.name === 'label').value).toBe('Main Counter');
      expect(tree.components.map((root: { id: string }) => root.id)).toContain(state.owners[0].id);
      expect(await runTool(app, 'aurelia_component_state', { id: 'aui-999999' })).toEqual({ error: 'No component with id aui-999999. Call aurelia_component_tree for ids.' });

      expect((await runTool(app, 'aurelia_timeline', { action: 'rows' })).recording).toBe(false);
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(async () => (await runTool(app, 'aurelia_timeline', { action: 'rows' })).recording).toBe(true);
      await app.locator('counter .increment').first().click();
      await expect.poll(async () => (await runTool(app, 'aurelia_timeline', { action: 'rows', limit: 500 })).rows.some((row: { layer: string; title: string }) => row.layer === 'events' && row.title === 'click'), { timeout: 10000 }).toBe(true);
      expect((await runTool(app, 'aurelia_timeline', { action: 'rows', limit: 1 })).rows.length).toBe(1);

      const label = async () => (await runTool(app, 'aurelia_component_state', { id: counter.id })).bindables.find((row: { name: string }) => row.name === 'label').value;
      await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('hide-keys')`)).toBe(true);
      await panel.eval(`(() => { const field = document.getElementById('hide-keys'); field.value = '^label$'; field.dispatchEvent(new Event('change')); return true; })()`);
      await expect.poll(label).toBe('[hidden]');
      await panel.eval(`(() => { const field = document.getElementById('hide-keys'); field.value = ''; field.dispatchEvent(new Event('change')); return true; })()`);
      await expect.poll(label).toBe('Main Counter');
    });

    test(`agent tools find by name and read router, services and apps on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      await expect.poll(() => panel.eval<number>(`${PANEL_IDS}.length`), { timeout: 10000 }).toBeGreaterThan(0);

      const nodes = flatten((await runTool(app, 'aurelia_component_tree')).components);
      const found = await runTool(app, 'aurelia_component_tree', { name: 'COUNTER' });
      expect(found.components).toBeUndefined();
      expect(found.matches.map((m: { id: string }) => m.id)).toEqual(nodes.filter((node) => node.name.includes('counter')).map((node) => node.id));
      expect((await runTool(app, 'aurelia_component_tree', { name: 'john' })).matches).toEqual([{ id: expect.any(String), name: 'user-card', kind: 'custom-element', item: 'John Doe' }]);

      for (const area of ['router', 'services', 'apps']) {
        const result = await runTool(app, 'aurelia_read', { area });
        expect(result).toBeTruthy();
        expect(result.error).toBeUndefined();
      }
      const apps = await runTool(app, 'aurelia_read', { area: 'apps' });
      expect(apps.some((entry: { rootId?: string }) => nodes.some((node) => node.id === entry.rootId))).toBe(true);
      expect(await runTool(app, 'aurelia_read', { area: 'cookies' })).toEqual({ error: 'Unknown area cookies. Areas: errors, warnings, router, store, messages, services, resources, apps, forms, i18n, route, activations, dependencies, definition, updates, reactivity, template, scope.' });
      const before = app.url();
      expect(await runTool(app, 'aurelia_read', { area: 'route', id: '/users/7?tab=a' })).toMatchObject({ route: 'users/:id', params: { id: '7' }, query: { tab: 'a' } });
      expect(app.url()).toBe(before);
    });

    test(`agent tools read dependencies and definition of the root on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await expect.poll(async () => (await runTool(app, 'aurelia_component_tree')).components?.length ?? 0, { timeout: 10000 }).toBeGreaterThan(0);

      const root = (await runTool(app, 'aurelia_component_tree')).components[0];
      const dependencies = await runTool(app, 'aurelia_read', { area: 'dependencies', id: root.id });
      expect(dependencies.error).toBeUndefined();
      expect(Array.isArray(dependencies.dependencies)).toBe(true);
      expect(JSON.stringify(dependencies).length).toBeLessThan(50_000);
      expect(dependencies.availableServices).toBeUndefined();
      const definition = await runTool(app, 'aurelia_read', { area: 'definition', id: root.id });
      expect(definition.error).toBeUndefined();
      expect(definition.name).toBe(root.name);
      expect(definition.owners).toEqual([]);
      const counter = (await runTool(app, 'aurelia_component_tree', { name: 'counter' })).matches.find((m: Node) => m.name === 'counter');
      const nested = await runTool(app, 'aurelia_read', { area: 'definition', id: counter.id });
      expect(nested.owners[0]).toEqual({ id: root.id, name: root.name });
      expect(nested.className).toBeTruthy();
      expect(nested).toMatchObject(source);
      expect(await runTool(app, 'aurelia_read', { area: 'definition', id: 'aui-999999' })).toEqual({ error: 'No component with id aui-999999. Call aurelia_component_tree for ids.' });
    });

    test(`agent reads what the template of counter binds and what a name in it means, without the Aurelia panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      const [root, counter] = await Promise.all(['app', 'counter'].map(async (name) => (await runTool(app, 'aurelia_component_tree', { name })).matches.find((m: Node) => m.name === name)));
      const template = await runTool(app, 'aurelia_read', { area: 'template', id: counter.id });
      const written = template.bindings.map(({ binding }: { binding: string }) => binding);
      expect(written).toEqual(expect.arrayContaining(['click.trigger="decrement()"', '${value}', 'click.trigger="increment()"']));
      expect(template.controllers).toEqual([]);
      const { controllers } = await runTool(app, 'aurelia_read', { area: 'template', id: root.id });
      expect(controllers.length).toBeGreaterThan(0);
      for (const { componentId } of controllers) expect(componentId).toMatch(/^aui-\d+$/);

      const { frames } = await runTool(app, 'aurelia_read', { area: 'scope', id: counter.id });
      expect(frames[0]).toMatchObject({ kind: 'component', componentId: counter.id, beyondBoundary: false, names: { label: 'Main Counter' } });
      // bindings on the counter element still reach app, see the scope-chain spec
      expect(frames.at(-1)).toMatchObject({ kind: 'component', componentId: root.id, beyondBoundary: false });
    });

    test(`agent reads why a form is invalid and which texts are missing, without the Aurelia panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url + form.path);
      const input = app.locator(form.input);
      await expect(input).toBeVisible();
      await waitForHook(app);
      expect(await app.evaluate(() => 'validationSnapshot' in (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__)).toBe(false);
      await input.fill('Ann');
      await input.fill('');
      await input.blur();
      const read = (area: string, id?: string) => runTool(app, 'aurelia_read', { area, id });
      await expect.poll(async () => (await read('forms')).controllers[0]?.errors.length, { timeout: 10000 }).toBe(1);
      const { controllers } = await read('forms');
      expect(controllers[0]).toMatchObject({ component: form.name, fields: [{ property: 'name', element: `input${form.input}`, rules: 'required' }], errors: [{ property: 'name', rule: 'required', message: expect.stringContaining('is required'), value: '""' }] });
      expect((await read('forms', controllers[0].componentId)).controllers.length).toBe(1);

      const texts = await read('i18n');
      expect(texts.locale).toBe('en');
      expect(texts.missing).toContainEqual({ key: form.missing, ns: 'translation' });
      expect((await read('i18n', 'nameHint')).missing).toEqual([{ key: form.missing, ns: 'translation' }]);

      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      expect(await read('forms')).toEqual({ error: 'This app does not use the Aurelia validation plugin.' });
      expect(await read('i18n')).toEqual({ error: 'This app does not use the Aurelia i18n plugin.' });
      expect(await app.evaluate(() => 'validationSnapshot' in (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__)).toBe(false);
    });

    test(`agent tools read a path, a part of the tree, reactivity and updates on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await expect.poll(async () => (await runTool(app, 'aurelia_component_tree')).components?.length ?? 0, { timeout: 10000 }).toBeGreaterThan(0);

      const nodes = flatten((await runTool(app, 'aurelia_component_tree')).components);
      const root = nodes[0];
      const part = await runTool(app, 'aurelia_component_tree', { rootId: root.id, depth: 1 });
      expect(part.components.map((node: Node) => node.id)).toEqual([root.id]);
      expect(part.components[0].children.map((node: Node) => node.id)).toEqual(root.children.map((node) => node.id));
      expect(part.components[0].children.map((node: { more?: number }) => node.more ?? 0)).toEqual(root.children.map((node) => node.children.length));
      expect(await runTool(app, 'aurelia_component_tree', { rootId: 'aui-999999' })).toEqual({ error: 'No component with id aui-999999. Call aurelia_component_tree for ids.' });

      const note = nodes.find((node) => node.name === 'plain-note')!;
      const at = (path: string) => runTool(app, 'aurelia_component_state', { id: note.id, path });
      expect(await at('login')).toEqual({ value: { user: 'ann', password: '[hidden]' } });
      expect(await at('login.user')).toEqual({ value: 'ann' });
      expect(await at('login.password')).toEqual({ error: 'login.password is hidden by Hide values.' });
      expect(await at('bigList.249')).toEqual({ value: 249 });
      expect(await at('noteEl')).toEqual({ value: '<span>' });
      expect(await at('login.nobody.id')).toEqual({ error: `Nothing at login.nobody on ${note.id}.` });

      const counter = nodes.find((node) => node.name === 'counter')!;
      const flow = await runTool(app, 'aurelia_read', { area: 'reactivity', id: counter.id });
      expect(flow.error).toBeUndefined();
      expect(flow.properties.find((row: { property: string }) => row.property === 'value')).toMatchObject({ kind: 'bindable', leadsTo: expect.arrayContaining([{ text: 'valueChanged()' }]) });
      const updates = () => runTool(app, 'aurelia_read', { area: 'updates', id: counter.id });
      expect(await updates()).toEqual({ trackUpdates: false, updates: [] });
      // through the panel, because the panel sends its own state and would turn a direct hook call off again
      await panel.eval(`(${VM}.toggleUpdateHighlight(), true)`);
      await expect.poll(async () => (await updates()).trackUpdates).toBe(true);
      const increment = app.locator('counter .increment').first();
      await increment.scrollIntoViewIfNeeded();
      await increment.click();
      await expect.poll(async () => (await updates()).updates.some((update: { value?: string; cause?: { label: string; event?: string } }) => update.value === '1' && update.cause?.label.startsWith('click') && update.cause.event === 'click → increment()')).toBe(true);
    });

    test(`agent tools set a counter value the inspector shows on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('counter')}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${ROW('counter')}.querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(VALUE('value'))).toBe('0');

      const counter = flatten((await runTool(app, 'aurelia_component_tree')).components).find((node) => node.name === 'counter')!;
      await allowChanges(app);
      expect(await runTool(app, 'aurelia_set_property', { id: counter.id, name: 'value', value: 42 })).toEqual({ ok: true });
      await expect(app.locator('counter .counter-value').first()).toHaveText('42');
      expect((await runTool(app, 'aurelia_component_state', { id: counter.id })).properties.concat((await runTool(app, 'aurelia_component_state', { id: counter.id })).bindables).find((row: { name: string }) => row.name === 'value').value).toBe(42);
      await expect.poll(() => panel.eval<string>(VALUE('value')), { timeout: 3000 }).toBe('42');
      expect(await runTool(app, 'aurelia_set_property', { id: counter.id, name: 'increment', value: 1 })).toEqual({ error: `No property increment on ${counter.id}. See aurelia_component_state.` });
    });

    test(`agent tools find the component of an element on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await expect.poll(async () => (await runTool(app, 'aurelia_component_tree')).components?.length ?? 0, { timeout: 10000 }).toBeGreaterThan(0);

      const owner = await app.evaluate(() => {
        let group: any;
        window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (g: unknown) => (group = g) }));
        const tool = group.tools.find((t: any) => t.name === 'aurelia_component_for_element');
        return { found: tool.execute({ element: document.querySelector('counter .increment') }), text: tool.execute({ element: 'button' }), outside: tool.execute({ element: document.documentElement }) };
      });
      expect(owner.found.name).toBe('counter');
      const ids = flatten((await runTool(app, 'aurelia_component_tree')).components).map((node) => node.id);
      expect(ids).toContain(owner.found.id);
      const state = await runTool(app, 'aurelia_component_state', { id: owner.found.id });
      expect([...state.bindables, ...state.properties].some((row: { name: string }) => row.name === 'value')).toBe(true);
      expect(owner.text).toEqual({ error: 'element is in an iframe or not an element; use an element of the top page' });
      expect(owner.outside).toEqual({ error: 'No Aurelia component owns this element.' });
    });

    test(`agent tools record the Profiler on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'profiler', true)`);

      const dot = () => panel.eval<string | null>(`document.querySelector('#tab-profiler .recording-dot')?.title ?? null`);
      expect((await runTool(app, 'aurelia_profiler', { action: 'start' })).recording).toBe(true);
      expect((await runTool(app, 'aurelia_profiler', { action: 'start' })).note).toBe('Already recording');
      const increment = app.locator('counter .increment').first();
      await increment.scrollIntoViewIfNeeded();
      await increment.click();
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
      const profile = await runTool(app, 'aurelia_profiler', { action: 'stop' });
      expect(profile.activities.length).toBeGreaterThan(0);
      expect(Object.keys(profile.activities[0])).toEqual(expect.arrayContaining(['ms', 'spans', 'trigger']));
      expect(profile.activities.some((activity: { slowest?: { kind: string; ms: number } }) => !!activity.slowest?.kind && activity.slowest.ms >= 0)).toBe(true);
      expect(profile.activities.some((activity: { components?: Array<{ name: string; ms: number }> }) => activity.components?.some((c) => c.name === 'counter' && c.ms >= 0))).toBe(true);
      expect((await runTool(app, 'aurelia_profiler', { action: 'status' })).recording).toBe(false);
      expect(await runTool(app, 'aurelia_profiler', { action: 'end' })).toEqual({ error: 'action must be start, stop or status' });
      await expect.poll(dot, { timeout: 10000 }).toBeNull();
      expect((await runTool(app, 'aurelia_profiler', { action: 'stop' })).error).toBe('An agent did not start this recording. Stop it in the Aurelia panel.');
    });

    test(`the Profiler's dot goes when an agent stops its recording while Components is shown on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      expect((await runTool(app, 'aurelia_profiler', { action: 'start' })).recording).toBe(true);
      // the panel does not hear of an agent's start, so the hidden tab reads the state as it does when it mounts
      await panel.eval(`(${VM}.profilerTab.readRecordingState(), true)`);
      const dot = () => panel.eval<string | null>(`document.querySelector('#tab-profiler .recording-dot')?.title ?? null`);
      await expect.poll(dot).toBe('Profiler is recording');
      await runTool(app, 'aurelia_profiler', { action: 'stop' });
      await expect.poll(dot, { timeout: 10000 }).toBeNull();
      expect(await panel.eval<string>(`${VM}.activeTab`)).toBe('components');
    });

    test(`agent tools record the Timeline the panel follows on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const pressed = () => panel.eval<string | null>(`document.querySelector('#panel-timeline .record-btn')?.getAttribute('aria-pressed') ?? null`);
      await expect.poll(pressed).toBe('false');
      await panel.eval(`(${VM}.activeTab = 'components', true)`);

      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).note).toBe('Already recording');
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await expect.poll(pressed).toBe('true');
      const increment = app.locator('counter .increment').first();
      await increment.scrollIntoViewIfNeeded();
      await increment.click();
      const click = async () => (await runTool(app, 'aurelia_timeline', { action: 'rows', layer: 'events', limit: 500 })).rows.find((row: { title: string }) => row.title === 'click');
      await expect.poll(async () => (await click())?.componentId ?? null, { timeout: 10000 }).toMatch(/^aui-\d+$/);

      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).recording).toBe(false);
      expect((await runTool(app, 'aurelia_timeline', { action: 'status' })).recording).toBe(false);
      expect(await runTool(app, 'aurelia_timeline', { action: 'end' })).toEqual({ error: 'action must be start, stop, status or rows' });
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await expect.poll(pressed).toBe('false');
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).error).toBe('An agent did not start this recording. Stop it in the Aurelia panel.');
    });

    test(`agent records the Timeline with its first call, without the Aurelia panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      expect(await runTool(app, 'aurelia_timeline', { action: 'start' })).toMatchObject({ recording: true, agent: true });
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).recording).toBe(false);

      await app.reload();
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).error).toBe('An agent did not start this recording. Stop it in the Aurelia panel.');
      expect((await runTool(app, 'aurelia_timeline', { action: 'status' })).recording).toBe(false);
    });

    test(`agent reads the rows of a message of 1 MB in a small answer on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      await app.locator('a.nav-about').click();
      await expect(app.locator('p.about-page')).toBeVisible();
      await allowChanges(app);
      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
      const publish = (payload: object) => runTool(app, 'aurelia_act', { action: 'publish', channel: 'counter:changed', payload });
      expect((await publish({ label: 'x'.repeat(1_000_000), token: { inner: 'leak' }, value: 1 })).ok).toBe(true);
      expect((await publish({ label: 'small', value: 2 })).ok).toBe(true);

      const answer = await runTool(app, 'aurelia_timeline', { action: 'rows' });
      const [large, small] = answer.rows.filter((row: { title: string }) => row.title === 'counter:changed');
      expect(small.payload).toEqual({ label: 'small', value: 2 });
      expect(small.truncated).toBeUndefined();
      expect(typeof large.payload).toBe('string');
      expect([large.truncated, answer.truncated]).toEqual([true, true]);
      const text = JSON.stringify(answer);
      expect(text.length).toBeLessThan(60_000);
      expect(text.includes('leak')).toBe(false);
    });

    test(`agent reads many long warnings in a limited answer on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
      await app.evaluate(() => {
        for (let i = 0; i < 50; i++) console.warn(`[DEV:aurelia] long warning ${i} ${'w'.repeat(1_900)}`);
      });

      for (const answer of [await runTool(app, 'aurelia_timeline', { action: 'rows', layer: 'warnings' }), await runTool(app, 'aurelia_read', { area: 'warnings' })]) {
        const rows: { title: string; detail: { message?: string }; truncated?: true }[] = answer.rows.filter((row: { title: string }) => row.title.startsWith('long warning'));
        expect(rows).toHaveLength(50);
        expect(rows.reduce((sum, { detail }) => sum + (detail.message?.length ?? 0), 0)).toBeLessThanOrEqual(20_000);
        expect(rows.at(-1)!.detail.message).toMatch(/long warning 49 w{1900}$/);
        expect([rows.at(-1)!.truncated, rows[0].truncated, answer.truncated]).toEqual([undefined, true, true]);
      }
    });

    test(`agent finds who wrote a value, with Track updates off, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      const console: string[] = [];
      app.on('console', (message) => console.push(message.text()));
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      const counter = flatten((await runTool(app, 'aurelia_component_tree')).components).find((node) => node.name === 'counter')!;
      expect(await runTool(app, 'aurelia_timeline', { action: 'start', watch: `${counter.id}.value` })).toMatchObject({ recording: true, watch: `${counter.id}.value` });
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('counter')}`), { timeout: 10000 }).toBe(true);
      const printed = console.length;
      const increment = app.locator('counter .increment').first();
      await increment.scrollIntoViewIfNeeded();
      await increment.click();

      const rows = () => runTool(app, 'aurelia_timeline', { action: 'rows' });
      const change = async () => (await rows()).rows.find((row: { detail?: { change?: string } }) => row.detail?.change === 'watched');
      await expect.poll(async () => (await change())?.payload ?? null, { timeout: 10000 }).toEqual({ oldValue: 0, newValue: 1 });
      const row = await change();
      expect(row.componentId).toBe(counter.id);
      expect(row.cause.label).toContain('click button');
      if (version === 2) expect(row.stack).toContain('increment');
      else {
        expect(row.stack).toBeUndefined();
        expect((await rows()).note).toContain('A change here is reported later, so the writer is not known');
      }
      expect(console.slice(printed)).toEqual([]);

      const updates = () => runTool(app, 'aurelia_read', { area: 'updates', id: counter.id });
      expect(await updates()).toMatchObject({ trackUpdates: true });
      await expect(app.locator('au-devtools-updates')).toHaveCount(0);
      expect(await panel.eval<number>(`document.querySelectorAll('[role=treeitem] .node-kind.count').length`)).toBe(0);
      await runTool(app, 'aurelia_timeline', { action: 'stop' });
      expect(await updates()).toEqual({ trackUpdates: false, updates: [] });
    });

    test(`agent reads who sent a message, who received it and what a store action changed on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await app.locator('a.nav-about').click();
      await expect(app.locator('p.about-page')).toBeVisible();
      const pause = `[...document.querySelectorAll('#panel-messaging button')].find((b) => /^(Pause|Resume)$/.test(b.textContent.trim()))`;
      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => panel.eval<string>(`${pause}?.textContent.trim() ?? ''`), { timeout: 10000 }).toBe('Pause');
      await panel.eval(`(${pause}.click(), true)`);
      const read = (area: string, id?: string) => runTool(app, 'aurelia_read', { area, id });
      await expect.poll(async () => (await read('messages')).recording).toBe(false);

      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
      const increment = app.locator('counter .increment').first();
      await increment.scrollIntoViewIfNeeded();
      await increment.click();
      const message = async () => (await read('messages', 'counter:changed')).messages.at(-1);
      await expect.poll(async () => (await message())?.payload ?? null, { timeout: 10000 }).toEqual({ label: 'Main Counter', value: 1 });
      const sent = await message();
      expect(sent.receivers).toEqual([expect.objectContaining({ name: version === 2 ? 'about-page' : 'message-log', callback: 'onCounterChanged' })]);
      expect(sent.from).toContain('increment');
      expect(sent.cause.label).toContain('click button');
      expect(await panel.eval<string>(`${pause}.textContent.trim()`)).toBe('Resume');
      expect(await panel.eval<number>(`document.querySelectorAll('#panel-messaging .messaging-log [role="option"]').length`)).toBe(0);

      const button = app.locator(version === 2 ? '.store-increment-btn' : '.toggle-filter-btn');
      await button.scrollIntoViewIfNeeded();
      await button.click();
      const last = async () => (await read('store')).actions.at(-1);
      await expect.poll(async () => (await last()).changes, { timeout: 10000 }).toBe(1);
      const { store, stores, state } = await read('store');
      expect(stores).toEqual(['default']);
      const action = await read('store', `${store}#${(await last()).index}`);
      const path = version === 2 ? 'count' : 'filter';
      expect(action.changed).toEqual([{ path, before: version === 2 ? 0 : 'all', after: state[path] }]);

      await runTool(app, 'aurelia_timeline', { action: 'stop' });
      expect((await read('messages')).recording).toBe(false);
    });

    test(`agent changes the app only once the user allows it in Settings on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      // on Aurelia 2 only the about page subscribes to counter:changed
      await app.locator('a.nav-about').click();
      await expect(app.locator('p.about-page')).toBeVisible();
      const { id } = flatten((await runTool(app, 'aurelia_component_tree')).components).find((node) => node.name === 'if' && node.children.some((child) => child.name === 'toggled-panel'))!;
      await app.locator('.toggle-panel-btn').click();
      const toggled = app.locator('toggled-panel');
      await expect(toggled).toHaveCount(0);
      const act = (args: Record<string, unknown>) => runTool(app, 'aurelia_act', args);
      const read = (area: string, id?: string) => runTool(app, 'aurelia_read', { area, id });
      const publish = { action: 'publish', channel: 'counter:changed', payload: { label: 'agent', value: 7 } };

      await runTool(app, 'aurelia_timeline', { action: 'start' });
      for (const args of [publish, { action: 'force', id, choice: 'Show' }]) expect((await act(args)).error).toContain('“Let AI agents change the app”');
      const counter = flatten((await runTool(app, 'aurelia_component_tree')).components).find((node) => node.name === 'counter')!;
      const set = () => runTool(app, 'aurelia_set_property', { id: counter.id, name: 'value', value: 42 });
      expect((await set()).error).toContain('“Let AI agents change the app”');
      await app.evaluate(() => ((window as any).samePage = true));
      expect((await runTool(app, 'aurelia_profiler', { action: 'start', reload: true })).error).toContain('“Let AI agents change the app”');
      await expect(app.locator('counter .counter-value').first()).toHaveText('0');
      expect((await read('messages', 'counter:changed')).messages).toEqual([]);
      await expect(toggled).toHaveCount(0);

      const setting = `document.getElementById('agent-actions')`;
      await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean | null>(`${setting}?.checked ?? null`)).toBe(false);
      await panel.eval(`(${setting}.click(), true)`);
      await expect.poll(async () => (await act({ action: 'force', id, choice: 'Open' })).choices).toEqual(['Show', 'Hide']);

      expect(await act({ action: 'force', id, choice: 'Show' })).toMatchObject({ ok: true, force: { kind: 'if', forced: 0 } });
      await expect(toggled).toBeVisible();
      expect(await act({ action: 'restore', id })).toMatchObject({ ok: true, force: { forced: null } });
      await expect(toggled).toHaveCount(0);

      // the reload would have come 100 ms after its answer
      expect(await app.evaluate(() => (window as any).samePage)).toBe(true);
      const published = await act(publish);
      expect(published.next).toEqual({ tool: 'aurelia_read', args: { area: 'messages', id: 'counter:changed' } });
      expect((await runTool(app, published.next.tool, published.next.args)).messages).toMatchObject([{ payload: publish.payload, from: 'agent' }]);
      expect((await act({ ...publish, channel: 'counter:chnged' })).channels).toContain('counter:changed');

      const dispatched = await act({ action: 'dispatch', store: 'default', ...(version === 2 ? { payload: { type: 'increment' } } : { name: 'toggleFilter', payload: [] }) });
      expect(dispatched.ok).toBe(true);
      await expect.poll(async () => (await read('store')).actions.at(-1).changes, { timeout: 10000 }).toBe(1);
      expect(await set()).toEqual({ ok: true });
      await expect(app.locator('counter .counter-value').first()).toHaveText('42');
      await runTool(app, 'aurelia_timeline', { action: 'stop' });
      await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), ${VM}.activeTab = 'store', true)`);
      const last = `document.querySelector('#panel-store [role="option"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${last}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${last}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`document.querySelector('#panel-store').textContent.includes('Dispatched from an AI agent')`)).toBe(true);
    });

    test(`agent validates a form and switches the locale on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url + form.path);
      await expect(app.locator(form.input)).toBeVisible();
      const panel = await openPanelReady(port, app);
      await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('agent-actions')`)).toBe(true);
      await panel.eval(`(document.getElementById('agent-actions').click(), true)`);
      await expect.poll(async () => (await runTool(app, 'aurelia_act', { action: 'locale', locale: 'xx' })).locales ?? []).toContain('de');

      const forms = async () => (await runTool(app, 'aurelia_read', { area: 'forms' })).controllers[0];
      await app.locator(form.input).fill('');
      expect(await runTool(app, 'aurelia_act', { action: 'validate', id: (await forms()).id })).toMatchObject({ ok: true });
      await expect.poll(async () => (await forms()).errors[0]?.property).toBe('name');

      expect(await runTool(app, 'aurelia_act', { action: 'locale', locale: 'de' })).toMatchObject({ ok: true, next: { args: { area: 'i18n' } } });
      await expect.poll(async () => (await runTool(app, 'aurelia_read', { area: 'i18n' })).locale).toBe('de');
    });

    test(`agent reads why the view does not follow a property, in the words of the panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}?flow`);
      await expect(app.locator('flow-card p')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      const nodes = flatten((await runTool(app, 'aurelia_component_tree')).components);
      const reactivity = (name: string) => runTool(app, 'aurelia_read', { area: 'reactivity', id: nodes.find((node) => node.name === name)!.id });
      const panelTitle = async (component: string, scope: string, name: string) => {
        await expect.poll(() => panel.eval<boolean>(`!!${ROW(component)}`), { timeout: 10000 }).toBe(true);
        await panel.eval(`(${ROW(component)}.querySelector('.node-name').click(), true)`);
        const title = `[...document.querySelectorAll('${INSPECTOR} ${scope}')].find((n) => n.textContent.trim() === '${name}' && n.classList.contains('not-observed'))?.getAttribute('title') ?? ''`;
        await expect.poll(() => panel.eval<string>(title), { timeout: 10000 }).not.toBe('');
        return (await panel.eval<string>(title)).replaceAll(` ${name} `, ' it ');
      };

      // counter's note is read by nothing, like a field that only a method of the template reads
      const note = (await reactivity('counter')).others.find(({ names }: { names: string[] }) => names.includes('note'));
      expect(note.reason).toBe('Not observed: changing it does not update the view.');
      expect(`${note.reason} ${note.fix}`).toBe(await panelTitle('counter', '.property-row .property-name', 'note'));

      const state = (await reactivity('flow-card')).properties.find((row: { property: string }) => row.property === 'state');
      expect(state.reason).toContain('Dirty-checked');
      expect('fix' in state).toBe(version === 1);
    });

    test(`agent stop in Chrome releases Record on the shown Timeline tab on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const pressed = () => panel.eval<string | null>(`document.querySelector('#panel-timeline .record-btn')?.getAttribute('aria-pressed') ?? null`);
      await expect.poll(pressed).toBe('false');

      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
      const increment = app.locator('counter .increment').first();
      await increment.scrollIntoViewIfNeeded();
      await increment.click();
      await expect.poll(pressed).toBe('true');
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).recording).toBe(false);
      // the hook pushes the stop, so Record is released well before the 2 s quiet-window read
      await expect.poll(pressed, { timeout: 1500 }).toBe('false');
    });

    test(`agent stops its Timeline that goes on after a reload on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const pressed = () => panel.eval<string | null>(`document.querySelector('#panel-timeline .record-btn')?.getAttribute('aria-pressed') ?? null`);
      await expect.poll(pressed).toBe('false');
      expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
      await expect.poll(pressed).toBe('true');

      await app.reload();
      await waitForHook(app);
      await expect.poll(async () => (await runTool(app, 'aurelia_timeline', { action: 'status' })).recording, { timeout: 10000 }).toBe(true);
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).recording).toBe(false);
      await expect.poll(pressed).toBe('false');

      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(pressed).toBe('true');
      await app.reload();
      await waitForHook(app);
      await expect.poll(async () => (await runTool(app, 'aurelia_timeline', { action: 'status' })).recording, { timeout: 10000 }).toBe(true);
      expect((await runTool(app, 'aurelia_timeline', { action: 'stop' })).error).toBe('An agent did not start this recording. Stop it in the Aurelia panel.');
      expect((await runTool(app, 'aurelia_timeline', { action: 'status' })).recording).toBe(true);
    });

    test(`agent reads which request a navigation waited for on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      expect((await runTool(app, 'aurelia_profiler', { action: 'start' })).recording).toBe(true);
      const link = app.locator('a.nav-user');
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await expect(app.locator('p.user-detail')).toHaveText('User 1');
      const { activities } = await runTool(app, 'aurelia_profiler', { action: 'stop' });
      const waits = activities.flatMap((activity: { waitedFor?: unknown[] }) => activity.waitedFor ?? []);
      expect(waits).toContainEqual({ request: `GET ${version === 2 ? '/users/1.json' : '/api/users/1'}`, ms: expect.any(Number), status: 200, by: 'user-detail' });
    });

    test(`agent reads which component took most of a long frame on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}?profile=slow`);
      await expect(app.locator('.profile-card-btn')).toBeVisible();
      await waitForHook(app);
      expect((await runTool(app, 'aurelia_profiler', { action: 'start' })).recording).toBe(true);
      await app.locator('.profile-card-btn').evaluate((button: HTMLButtonElement) => void setTimeout(() => button.click()));
      await expect(app.locator('ul.profile-card li')).toHaveCount(1000);
      await app.evaluate(() => new Promise<void>((resolve) => new PerformanceObserver((list, observer) => list.getEntries().some((entry: any) => entry.scripts?.some((s: any) => s.duration >= 180)) && (observer.disconnect(), resolve())).observe({ type: 'long-animation-frame', buffered: true })));
      const { activities } = await runTool(app, 'aurelia_profiler', { action: 'stop' });
      const { longFrame } = activities.find((activity: any) => activity.longFrame?.mostTimeIn?.name === 'profile-card') ?? {};
      expect(longFrame).toEqual({ ms: expect.any(Number), mostTimeIn: { name: 'profile-card', ms: expect.any(Number), instances: 1 } });
      expect(longFrame.mostTimeIn.ms).toBeGreaterThanOrEqual(longFrame.ms / 2);
    });

    test(`agent records the start of the page, reads the steps of app and compares two starts, without the Aurelia panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await waitForHook(app);
      let loads = 0;
      app.on('load', () => loads++);
      const recording = () => runTool(app, 'aurelia_profiler', { action: 'status' }).then((status) => status.recording, () => false);
      const recordStart = async () => {
        const before = loads;
        // the DevTools page may hand over the setting, which is off, after the first try
        await expect.poll(async () => (await allowChanges(app), (await runTool(app, 'aurelia_profiler', { action: 'start', reload: true })).note ?? '')).toContain('The page reloads now');
        await expect.poll(() => loads, { timeout: 10000 }).toBe(before + 1);
        await expect(app.locator('counter').first()).toBeVisible();
        await expect.poll(recording).toBe(true);
      };
      await recordStart();
      await allowChanges(app);
      expect((await runTool(app, 'aurelia_profiler', { action: 'start', reload: true })).error).toContain('the page was not reloaded');
      const first = await runTool(app, 'aurelia_profiler', { action: 'stop', component: 'app', compare: true });
      expect(first.note).toContain('Nothing to compare with');
      const names = first.startup.steps.map((step: { name: string }) => step.name);
      const order = ['constructor', 'compile', 'render', 'hydrated', 'created', 'binding', 'attached'];
      expect(names.length).toBeGreaterThan(0);
      if (version === 2) expect(names.filter((name: string) => order.includes(name))).toEqual(order.filter((name) => names.includes(name)));
      expect(first.startup.ms).toBeGreaterThan(0);
      expect(first.startup.children.count).toBeGreaterThan(0);
      expect((await runTool(app, 'aurelia_timeline', { action: 'status' })).recording).toBe(false);
      expect(loads).toBe(1);

      await recordStart();
      const second = await runTool(app, 'aurelia_profiler', { action: 'stop', component: 'no-such-component', compare: true });
      expect(second.note).toBe('no-such-component did not start while recording.');
      expect(second.changes.length).toBeGreaterThan(0);
      expect(second.changes.length).toBeLessThanOrEqual(10);
      expect(second.changes.every((change: { change: number }) => typeof change.change === 'number')).toBe(true);
    });

    // Chrome can keep a removed component without a holder past one collection, so an unexplained one is checked again, as the guide advises
    const checkLeaks = async (app: Page, trip: () => Promise<void>, again = true): Promise<any> => {
      const step = (action: string) => runTool(app, 'aurelia_memory', { action });
      expect((await step('start')).note).toContain('Then call next.');
      await trip();
      expect((await step('next')).note).toContain('Then call finish.');
      await trip();
      const result = await step('finish');
      expect(result.error).toBeUndefined();
      const unexplained = result.leaked.some((row: { reasons: string[] }) => row.reasons.some((reason) => reason.startsWith('No reason the extension can see')));
      return unexplained && again ? checkLeaks(app, trip, false) : result;
    };

    test(`agent finds the leaky panel with its listener, without the Aurelia panel, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}?leak`);
      await expect(app.locator('.leaky-panel')).toBeVisible();
      await waitForHook(app);
      expect((await runTool(app, 'aurelia_memory', { action: 'finish' })).error).toContain('aurelia_memory start');
      const { leaked, note } = await checkLeaks(app, async () => {
        await app.click('.toggle-leaky');
        await expect(app.locator('.leaky-panel')).toHaveCount(0);
        await app.click('.toggle-leaky');
        await expect(app.locator('.leaky-panel')).toBeVisible();
      });
      expect(leaked).toMatchObject([{ name: 'leaky-panel', count: 1, reasons: [
        'Still listening on window for "resize" (added in attached())',
        `Message subscription to "leaky:ping" was not disposed (added in ${version === 2 ? 'binding' : 'bind'}())`,
      ] }]);
      expect(note ?? '').not.toContain('no full garbage collection');
      const leak = (await runTool(app, 'aurelia_issues')).issues.find((issue: { kind: string }) => issue.kind === 'Leak');
      expect(leak.text).toBe(`leaky-panel: ${leaked[0].reasons[0]}`);
      expect(await app.evaluate(() => EventTarget.prototype.addEventListener.toString().includes('[native code]'))).toBe(true);
    });

    test(`agent finds no leak for a route round trip on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.nav-about')).toBeVisible();
      await waitForHook(app);
      const { leaked, note } = await checkLeaks(app, async () => {
        await app.click('.nav-about');
        await expect(app.locator('.about-page')).toBeVisible();
        await app.click('.nav-home');
        await expect(app.locator('.home-page')).toBeVisible();
      });
      expect(leaked).toEqual([]);
      expect(note).toContain('No leaks found.');
    });
  }

  test('agent issues time a stuck activation without the Aurelia panel', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();
    await waitForHook(app);
    await runTool(app, 'aurelia_component_tree');
    await app.click('.show-slow-btn');
    const stuck = async () => (await runTool(app, 'aurelia_issues')).issues.find((issue: { kind: string }) => issue.kind === 'Stuck activation');
    await expect.poll(async () => (await stuck())?.ms ?? 0, { timeout: 10000 }).toBeGreaterThanOrEqual(500);
    const issue = await stuck();
    expect(issue.componentName).toBe('slow-panel');
    expect((await runTool(app, issue.next.tool, issue.next.args)).name).toBe('slow-panel');
    await app.click('.finish-loading-btn');
    await expect.poll(stuck).toBeUndefined();
  });
});
