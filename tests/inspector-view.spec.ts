import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach, afterEach, mock, spyOn, jest } from 'bun:test';
import './setup';
import { DI, INode, IPlatform, PLATFORM, Registration, CustomElement } from 'aurelia';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import type { ElementBinding, IControllerInfo } from '@/shared/types';
import { InspectorView, kindTagged } from '@/sidebar/components/inspector-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { PropertyList } from '@/sidebar/components/property-list';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { HAND_OVER_MS, IEditorOpener } from '@/sidebar/editor-opener';
import { controlNames, original, stubSites, defineElement, until, useButtonKeys } from './helpers';

useButtonKeys();

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    sites: stubSites(),
    revealInElements: mock(),
    scrollIntoView: mock().mockResolvedValue(true),
    highlight: mock().mockResolvedValue(true),
    openInSources: mock().mockResolvedValue(true),
    getExpandedValue: mock().mockResolvedValue(null),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([]),
    readComputed: mock().mockResolvedValue(null),
    getEnhancedDISnapshot: mock().mockResolvedValue(null),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getScopeChain: mock().mockResolvedValue(null),
    getDefinition: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(null),
    evaluateExpression: mock().mockResolvedValue({ success: true, value: 1, type: 'number' }),
    getMemberNames: mock().mockResolvedValue([{ name: 'count', fn: false }, { name: 'reset', fn: true }, { name: 'user', fn: false }]),
    logExpression: mock().mockResolvedValue({ ok: true }),
    logToConsole: mock().mockResolvedValue({ ok: true, found: true }),
    getErrors: mock().mockResolvedValue([]),
    getRecentUpdates: mock().mockResolvedValue([]),
    getUpdateCounts: mock().mockResolvedValue({}),
    configureTimeline: mock().mockResolvedValue({ recording: true, layers: [], bufferSize: 500 }),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    editPluginValue: mock().mockResolvedValue({ ok: true }),
    clearErrors: mock().mockResolvedValue(true),
    openSourceSite: mock().mockResolvedValue({ ok: true, message: 'Opened src/my-comp.ts:2 in Sources' }),
    openInEditor: mock().mockResolvedValue({ ok: true, message: 'Opened' }),
    viteBase: mock().mockResolvedValue(null),
    openFileInEditor: mock().mockResolvedValue({ ok: true, message: 'Opened' }),
    openLifecycleHook: mock().mockResolvedValue(true),
    openMemberSource: mock().mockResolvedValue(true),
    openWatchSource: mock().mockResolvedValue(true),
    revealSlot: mock().mockResolvedValue(true),
    findTemplate: mock().mockResolvedValue(null),
    openTemplateInSources: mock().mockResolvedValue(true),
    forceBranch: mock().mockResolvedValue({ error: 'not stubbed' }),
    restoreBranch: mock().mockResolvedValue({ error: 'not stubbed' }),
    ...overrides,
  };
}

const menuItemNamed = (root: Element, name: string) =>
  [...root.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]')].find((item) => item.textContent!.trim() === name) ?? null;

async function logRowViaMenu(root: Element, name: string): Promise<void> {
  const flush = async () => { for (let i = 0; i < 3; i++) { await Promise.resolve(); await tasksSettled(); } };
  root.querySelector<HTMLButtonElement>(`.property-row button[aria-label="More actions for ${name}"]`)!.click();
  await flush();
  menuItemNamed(root, 'Log to console')!.click();
  await flush();
}

function ci(name: string, key?: string): IControllerInfo {
  return { name, key: key ?? name, aliases: [], bindables: [], properties: [] };
}

function createView(debugHost: ReturnType<typeof stubDebugHost>) {
  return DI.createContainer()
    .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(INode, document.createElement('div')))
    .get(InspectorView) as any;
}

describe('InspectorView', () => {
  let view: any;
  let debugHost: ReturnType<typeof stubDebugHost>;

  beforeEach(() => {
    localStorage.clear();
    debugHost = stubDebugHost();
    view = createView(debugHost);
  });

  describe('sections', () => {
    it('toggleSection flips and persists the state', () => {
      view.toggleSection('bindables');
      expect(view.expandedSections.bindables).toBe(false);
      expect(JSON.parse(localStorage.getItem('au-devtools.sections')!).bindables).toBe(false);
      view.toggleSection('bindables');
      expect(view.expandedSections.bindables).toBe(true);
    });

    it('starts Properties closed for a built-in template controller without touching the stored state', () => {
      const select = (info: IControllerInfo) => { view.component = info; view.componentChanged(); };
      select(ci('if', 'aui-1'));
      expect(view.propertiesOpen).toBe(false);
      view.toggleSection('properties');
      expect(view.propertiesOpen).toBe(true);
      expect(view.expandedSections.properties).toBe(true);
      expect(localStorage.getItem('au-devtools.sections')).toBeNull();
      select(ci('user-card', 'aui-2'));
      expect(view.propertiesOpen).toBe(true);
      select(ci('repeat', 'aui-3'));
      expect(view.propertiesOpen).toBe(false);
    });

    it('restores the shared au-devtools.sections key', () => {
      localStorage.setItem('au-devtools.sections', JSON.stringify({ bindables: false, bogus: true }));
      const restored = createView(debugHost);
      expect(restored.expandedSections.bindables).toBe(false);
      expect(restored.expandedSections.bogus).toBeUndefined();
      expect('timeline' in restored.expandedSections).toBe(false);
    });

    it('clearEnhancedInfo resets the loaded sections', () => {
      view.lifecycleHooks = { version: 2, hooks: [] };
      view.sectionErrors.route = 'x';
      view.clearEnhancedInfo();
      expect(view.lifecycleHooks).toBeNull();
      expect(view.sectionErrors.route).toBeNull();
    });
  });

  describe('More actions across a component change', () => {
    const show = (info: IControllerInfo) => {
      view.component = info;
      view.componentChanged();
    };

    it('stays open when the same component is read again', () => {
      show(ci('user-detail', 'aui-1'));
      view.isMoreOpen = true;
      show(ci('user-detail', 'aui-1'));
      expect(view.isMoreOpen).toBe(true);
    });

    it('closes when another component is selected', () => {
      show(ci('user-detail', 'aui-1'));
      view.isMoreOpen = true;
      show(ci('user-card', 'aui-2'));
      expect(view.isMoreOpen).toBe(false);
    });
  });

  describe('enhanced info', () => {
    it('loads every snapshot for the selected component', async () => {
      debugHost.getLifecycleHooks.mockResolvedValue({ version: 2, hooks: [{ name: 'attached', implemented: true, isAsync: false }] });
      debugHost.getComputedProperties.mockResolvedValue([{ name: 'fullName', hasGetter: true }]);
      debugHost.getEnhancedDISnapshot.mockResolvedValue({ version: 2, dependencies: [{ name: 'A' }], containerHierarchy: { current: { id: 1 }, ancestors: [{ id: 0, isRoot: true }] }, availableServices: [{ name: 'S' }] });
      debugHost.getRouteInfo.mockResolvedValue({ currentRoute: '/users', params: [] });
      debugHost.getSlotInfo.mockResolvedValue({ slots: [{ name: 'default', hasContent: true }, { name: 'x', hasContent: false }] });
      debugHost.getTemplateSnapshot.mockResolvedValue({ bindings: [], controllers: [] });
      view.component = ci('c', 'key');

      await view.loadEnhancedInfo();

      expect(view.hasLifecycleHooks).toBe(true);
      expect(view.hookRows.map((hook: { name: string }) => hook.name)).toEqual(['attached']);
      expect(view.hasComputedProperties).toBe(true);
      expect(view.isEnhancedDI).toBe(true);
      expect(view.enhancedDI.dependencies).toHaveLength(1);
      expect(view.hasContainerHierarchy).toBe(true);
      expect(view.containerAncestorsReversed).toEqual([{ id: 0, isRoot: true }]);
      expect(view.currentContainerLabel).toBe('c');
      view.component = null;
      expect(view.currentContainerLabel).toBe('this component');
      expect(view.hasRouteInfo).toBe(true);
      expect(view.hasSlots).toBe(true);
      expect(view.activeSlotCount).toBe(1);
      expect(view.hasTemplateInfo).toBe(false);
    });

    it('has no Template section for a template without bindings and controllers', () => {
      view.templateSnapshot = { bindings: [], controllers: [] };
      expect(view.showTemplate).toBe(false);
    });

    it('treats a v1 snapshot as plain dependencies', async () => {
      debugHost.getEnhancedDISnapshot.mockResolvedValue({ dependencies: [{ name: 'HttpClient' }], containerDepth: 1 });
      view.component = ci('c', 'key');
      await view.loadEnhancedInfo();
      expect(view.isEnhancedDI).toBe(false);
      expect(view.hasDependencies).toBe(true);
    });

    it('discards results that arrive after the selection changed', async () => {
      let resolveHooks: (v: any) => void = () => {};
      debugHost.getLifecycleHooks.mockReturnValue(new Promise((resolve) => (resolveHooks = resolve)));
      view.component = ci('first', 'first');
      const pending = view.loadEnhancedInfo();
      view.component = ci('second', 'second');
      resolveHooks({ version: 2, hooks: [{ name: 'attached', implemented: true }] });
      await pending;
      expect(view.lifecycleHooks).toBeNull();
    });

    it('clears on failure or without selection', async () => {
      view.lifecycleHooks = { version: 2, hooks: [] };
      await view.loadEnhancedInfo();
      expect(view.lifecycleHooks).toBeNull();

      view.component = ci('c', 'key');
      debugHost.getLifecycleHooks.mockRejectedValue(new Error('nope'));
      view.lifecycleHooks = { version: 2, hooks: [] };
      await view.loadEnhancedInfo();
      expect(view.lifecycleHooks).toBeNull();
    });

    it('shows only the property sections that have rows', () => {
      view.component = { ...ci('c'), bindables: [{ name: 'a' }], properties: [], overrideContext: [{ name: 'x' }], controller: { properties: [{ name: 'p' }] } };
      expect(view.filtered.bindables.shown).toBe(true);
      expect(view.filtered.properties.shown).toBe(false);
      expect(view.filtered.context.shown).toBe(true);
      expect(view.filtered.controller.shown).toBe(true);
      view.attributes = [ci('attr')];
      expect(view.filtered.attributes.shown).toBe(true);
    });

    it('filters computed rows by name only, since their value is not shown', () => {
      view.computedProperties = [
        { name: 'fullName', value: 'Alice Smith', hasGetter: true, hasSetter: false },
        { name: 'smithCount', value: 2, hasGetter: true, hasSetter: false },
      ];
      view.propertyFilter = 'smith';
      expect(view.filtered.computed.rows.map((row: { name: string }) => row.name)).toEqual(['smithCount']);
      expect(view.filtered.computed.count).toBe('1 of 2');
    });

  });

  describe('dependency injection states', () => {
    const v2Snapshot = (extra: Record<string, unknown> = {}) => ({ version: 2, dependencies: [], containerHierarchy: null, availableServices: [], ...extra });

    async function loadDI(snapshot: unknown, key = 'key') {
      debugHost.getEnhancedDISnapshot.mockResolvedValue(snapshot);
      view.component = ci('c', key);
      await view.loadEnhancedInfo();
    }

    it('is hidden when nothing is injected, and stays for an unsupported build', async () => {
      const state = () => [view.showDISection, view.diUnavailable];
      await loadDI(v2Snapshot());
      expect(state()).toEqual([false, false]);

      await loadDI({ ...v2Snapshot(), version: 1 });
      expect(state()).toEqual([false, false]);

      await loadDI({ dependencies: [], containerDepth: 1 });
      expect(state()).toEqual([false, false]);

      await loadDI(v2Snapshot({ unavailableReason: 'build' }));
      expect(state()).toEqual([true, true]);

      await loadDI(v2Snapshot({ dependencies: [{ name: 'A' }] }));
      expect(state()).toEqual([true, false]);

      await loadDI(v2Snapshot({ held: [{ field: 'ea', keys: ['IEventAggregator'], ownerName: 'Root container', isRoot: true, lifetime: 'singleton' }] }));
      expect(state()).toEqual([true, false]);
    });

    it('merges declared and held services by key into one Injected services list', async () => {
      await loadDI(v2Snapshot({
        dependencies: [{ name: 'Store', registrationName: 'Store', answeredBy: { ownerName: 'Root container', isRoot: true, lifetime: 'singleton' } }, { name: 'RequestId' }],
        held: [
          { field: 'store', keys: ['Store'], ownerName: 'Root container', isRoot: true, lifetime: 'singleton' },
          { field: 'ea', keys: ['IEventAggregator'], ownerName: 'Root container', isRoot: true, lifetime: 'singleton' },
          { field: 'config', keys: ['IAppConfig', 'ISettings'], ownerName: 'my-app', ownerId: 'aui-2', isRoot: false, lifetime: 'instance' },
        ],
      }));
      expect(view.injectedServices.map((d: any) => [d.field ?? null, d.name, d.registrationName ?? null, d.answeredBy?.ownerName ?? null, d.answeredBy?.lifetime ?? null])).toEqual([
        ['store', 'Store', 'Store', 'Root container', 'singleton'],
        [null, 'RequestId', null, null, null],
        ['ea', 'IEventAggregator', 'IEventAggregator', 'Root container', 'singleton'],
        ['config', 'IAppConfig', 'IAppConfig', 'my-app', 'instance'],
      ]);
    });

    it('shows one name per held service and the other keys as aliases in the title', async () => {
      const held = (field: string, keys: string[]) => ({ field, keys, ownerName: 'Root container', isRoot: true, lifetime: 'singleton' });
      await loadDI(v2Snapshot({ held: [held('http', ['HttpClient', 'IHttpClient']), held('settings', ['IAppConfig', 'ISettings']), held('client', ['ApiClient', 'IApiClient']), held('ea', ['IEventAggregator'])] }));
      expect(view.injectedServices.map((d: any) => [d.name, d.registrationName, d.key, d.title])).toEqual([
        ['IHttpClient', 'IHttpClient', 'IHttpClient', 'from Root container · singleton; aliases: HttpClient'],
        ['ISettings', 'ISettings', 'ISettings', 'from Root container · singleton; aliases: IAppConfig'],
        ['IApiClient', 'IApiClient', 'IApiClient', 'from Root container · singleton; aliases: ApiClient'],
        ['IEventAggregator', 'IEventAggregator', 'IEventAggregator', 'from Root container · singleton'],
      ]);
    });

    it('builds one line of facts per row and the details for its title', async () => {
      await loadDI(v2Snapshot({
        version: 1,
        dependencies: [
          { name: 'ScopedCounter', key: 'ScopedCounter', type: 'service', answeredBy: { ownerName: 'service-scope', ownerId: 'aui-5', isRoot: false, lifetime: 'singleton' }, shadowed: [{ ownerName: 'Root container', isRoot: true }], instancePreview: { count: 1 } },
          { name: 'NewInstance.of(ScopedCounter)', registrationName: 'ScopedCounter', key: 'ScopedCounter', type: 'service', answeredBy: { ownerName: 'service-scope', ownerId: 'aui-5', isRoot: false, lifetime: 'singleton' }, resolverText: 'a new instance for this component' },
          { name: 'Lonely', key: 'Lonely', type: 'service', resolverText: 'not registered: Aurelia registers a class in the root container on first use' },
          { name: 'Wrapped', key: 'Wrapped', type: 'unknown', resolverText: 'a resolver (lazy, all, optional, factory or a new instance), not a registration' },
          { name: 'Cache', key: 'Cache', type: 'service', answeredBy: { isRoot: false, lifetime: 'unknown' } },
        ],
      }));
      expect(view.injectedServices.map((d: any) => [d.facts.map((f: any) => f.text + (f.sep ? ' · ' : '')).join(''), d.owner ?? null, d.shadowCount])).toEqual([
        ['class · singleton · ', 'service-scope', 2],
        ['class · new instance · ', 'service-scope', 0],
        ['class · not registered', null, 0],
        ['a resolver', null, 0],
        ['class · ', 'a parent container', 0],
      ]);
      expect(view.injectedServices.map((d: any) => d.title)).toEqual([
        'from service-scope · singleton; also registered in Root container (not used)',
        'from service-scope · singleton; a new instance for this component',
        'not registered: Aurelia registers a class in the root container on first use',
        'a resolver (lazy, all, optional, factory or a new instance), not a registration',
        'from a parent container',
      ]);
    });

    it('starts open, also after a component that injects nothing, and keeps what the user set', async () => {
      await loadDI(v2Snapshot());
      await loadDI(v2Snapshot({ dependencies: [{ name: 'A' }] }), 'other');
      expect([view.showDISection, view.expandedSections.dependencies]).toEqual([true, false]);
      view.toggleSection('dependencies');
      await loadDI(v2Snapshot({ dependencies: [{ name: 'A' }] }), 'third');
      expect(view.expandedSections.dependencies).toBe(true);
    });

    it('records a section error and retries into data', async () => {
      await loadDI({ error: 'boom' });
      expect(view.sectionErrors.dependencies).toBe('boom');
      expect(view.showDISection).toBe(true);
      expect(view.isEnhancedDI).toBe(false);

      debugHost.getEnhancedDISnapshot.mockResolvedValue(v2Snapshot({ dependencies: [{ name: 'A' }] }));
      await view.retry('dependencies');

      expect(view.sectionErrors.dependencies).toBeNull();
      expect(view.enhancedDI.dependencies).toHaveLength(1);
    });

    it('drops the old generic copy from the template', async () => {
      const html = await Bun.file(new URL('../src/sidebar/components/inspector-view.html', import.meta.url)).text();
      expect(html).not.toContain('No dependency information available.');
    });
  });

  describe('template debugger', () => {
    it('reads bindings and controllers from the snapshot', () => {
      expect(view.templateBindings).toEqual([]);
      expect(view.templateControllers).toEqual([]);
      view.templateSnapshot = {
        bindings: [{ id: 'b1', type: 'property', expression: 'foo', target: 'bar', value: 1, valueType: 'number', isBound: true }],
        controllers: [{ id: 'c1', type: 'if', isActive: true }],
      };
      expect(view.hasTemplateInfo).toBe(true);
      expect(view.templateBindingsCount).toBe(1);
      expect(view.templateControllersCount).toBe(1);
    });

    it('toggles binding and controller details', () => {
      const binding = { id: 'b1' };
      view.toggleBindingExpand(binding);
      expect(view.expandedBindingIds.b1).toBe(true);
      view.toggleBindingExpand(binding);
      expect(view.expandedBindingIds.b1).toBe(false);

      const controller = { id: 'c1' };
      view.toggleControllerExpand(controller);
      expect(view.expandedControllerIds.c1).toBe(true);
    });

    it('names a template controller as one', () => {
      view.nodeType = 'custom-attribute';
      view.component = { name: 'if', aliases: [], key: 'k', bindables: [], properties: [] };
      expect(view.kindLabel).toBe('template controller');
      view.component = { name: 'tooltip', aliases: [], key: 'k', bindables: [], properties: [] };
      expect(view.kindLabel).toBe('custom attribute');
      view.component = { name: 'my-switch', aliases: [], key: 'k', bindables: [], properties: [], force: { kind: 'switch', choices: [], forced: null } };
      expect(view.kindLabel).toBe('template controller');
    });

    it('names a template controller selected by key, where the host reports a custom element', () => {
      view.nodeType = 'custom-element';
      view.component = { name: 'promise', aliases: [], key: 'k', bindables: [], properties: [] };
      expect(view.kindLabel).toBe('template controller');
      view.component = { name: 'user-card', aliases: [], key: 'k', bindables: [], properties: [] };
      expect(view.kindLabel).toBe('');
    });

    it('labels binding types and modes', () => {
      expect(['property', 'attribute', 'interpolation'].map((type) => view.bindingTypeLabel(type))).toEqual(['property', 'attribute', 'text']);
      expect(view.bindingTypeLabel('listener')).toBe('event');
      expect(view.bindingTypeLabel('custom')).toBe('custom');
      expect(['oneTime', 'toView', 'fromView', 'twoWay'].map((m) => view.bindingModeLabel(m))).toEqual(['oneTime', 'toView', 'fromView', 'twoWay']);
      expect(view.bindingModeLabel(undefined)).toBe('toView');
      const row = (mode: string | undefined, extra: object = {}) => ({ id: 'b', type: 'property', expression: 'x', target: 'value', value: 1, valueType: 'number', isBound: true, mode, ...extra });
      expect(view.bindingModeTitle(row('twoWay', { toComponent: true }))).toBe('twoWay: parent ⇄ component');
      expect(view.bindingModeTitle(row('fromView'))).toBe('fromView: element → parent');
      expect(view.bindingModeTitle(row('oneTime'))).toBe('oneTime: set once from the parent');
      expect(view.bindingModeTitle(row('toView', { type: 'listener' }))).toBe('event → handler');
      expect(view.bindingModeClass('twoWay')).toBe('mode-two-way');
      expect(view.bindingModeClass('bogus')).toBe('mode-to-view');
    });

    it('formats values and classifies controllers', () => {
      expect(view.formatBindingValue({ a: 1 }, 'object')).toBe('{"a":1}');
      expect(['bigint', 'number', 'function', 'string'].map((type) => view.formatBindingValue('5n', type))).toEqual(['5n', '5n', '5n', '"5n"']);
      expect(view.isConditionalController({ type: 'else' })).toBe(true);
      expect(view.isConditionalController({ type: 'repeat' })).toBe(false);
      expect(view.hasRepeatItems({ type: 'repeat', items: [{}] })).toBe(true);
      expect(view.hasRepeatItems({ type: 'repeat', items: [] })).toBe(false);
    });
  });

  describe('expression evaluation', () => {
    it('evaluates in the selected component and records history', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = ' this.count ';
      expect(view.canEvaluate).toBe(true);

      await view.evaluateExpression();

      expect(debugHost.evaluateExpression).toHaveBeenCalledWith('key', 'this.count');
      expect(view.expressionResult).toBe('1');
      expect(view.expressionResultType).toBe('number');
      expect(view.expressionHistory).toEqual(['this.count']);
    });

    it('completes members after this. and after a nested path', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = 'this.';
      await view.onExpressionInput();
      expect(debugHost.getMemberNames).toHaveBeenLastCalledWith('key', []);
      expect(view.completions.map((m: { name: string }) => m.name)).toEqual(['count', 'reset', 'user']);

      view.expressionInput = 'this.RE';
      await view.onExpressionInput();
      expect(debugHost.getMemberNames).toHaveBeenCalledTimes(1);
      expect(view.completions.map((m: { name: string }) => m.name)).toEqual(['reset']);
      view.onExpressionKeydown(new KeyboardEvent('keydown', { key: 'Tab' }));
      expect(view.expressionInput).toBe('this.reset()');
      expect(view.completions).toEqual([]);

      debugHost.getMemberNames.mockResolvedValueOnce([{ name: 'city', fn: false }, { name: 'zip', fn: false }]);
      view.expressionInput = 'this.user.address.';
      await view.onExpressionInput();
      expect(debugHost.getMemberNames).toHaveBeenLastCalledWith('key', ['user', 'address']);
      view.onExpressionKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      view.onExpressionKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(view.expressionInput).toBe('this.user.address.zip');
      expect(debugHost.evaluateExpression).not.toHaveBeenCalled();
    });

    it('runs on Enter when the typed name already is the highlighted member', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = 'this.count';
      await view.onExpressionInput();
      expect(view.completions.map((m: { name: string }) => m.name)).toEqual(['count']);
      view.onExpressionKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
      expect(debugHost.evaluateExpression).toHaveBeenCalledWith('key', 'this.count');
      expect(view.completions).toEqual([]);
    });

    it('offers no completion outside this., and Escape closes the list', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = 'count';
      await view.onExpressionInput();
      expect(debugHost.getMemberNames).not.toHaveBeenCalled();
      expect(view.completions).toEqual([]);

      view.expressionInput = '1 + this.';
      await view.onExpressionInput();
      expect(view.completions.length).toBe(3);
      view.onExpressionKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(view.completions).toEqual([]);
    });

    it('suggests this. for a name the component has as a property', async () => {
      view.component = { ...ci('counter', 'key'), bindables: [{ name: 'step', value: 1, type: 'number' }], properties: [{ name: 'value', value: 1, type: 'number' }] };
      debugHost.evaluateExpression.mockResolvedValueOnce({ success: false, error: 'value is not defined' });
      view.expressionInput = 'value * 2';
      await view.evaluateExpression();
      expect(view.expressionError).toBe('value is not defined. Did you mean this.value?');
      debugHost.evaluateExpression.mockResolvedValueOnce({ success: false, error: 'step is not defined' });
      await view.evaluateExpression();
      expect(view.expressionError).toBe('step is not defined. Did you mean this.step?');
      view.computedProperties = [{ name: 'doubled', hasGetter: true, hasSetter: false }];
      debugHost.evaluateExpression.mockResolvedValueOnce({ success: false, error: 'doubled is not defined' });
      view.expressionInput = 'doubled + 1';
      await view.evaluateExpression();
      expect(view.expressionError).toBe('doubled is not defined. Did you mean this.doubled?');
      debugHost.evaluateExpression.mockResolvedValueOnce({ success: false, error: 'nope is not defined' });
      view.expressionInput = 'nope + 1';
      await view.evaluateExpression();
      expect(view.expressionError).toBe('nope is not defined');
    });

    it('empties the history when the inspected origin changes', async () => {
      view.component = ci('c', 'key');
      view.origin = 'http://localhost:4175';
      view.originChanged('http://localhost:4175', null);
      view.expressionInput = 'this.count';
      await view.evaluateExpression();
      view.originChanged('http://localhost:4175', 'http://localhost:4175');
      expect(view.expressionHistory).toEqual(['this.count']);
      view.originChanged('http://localhost:4192', 'http://localhost:4175');
      expect(view.expressionHistory).toEqual([]);
    });

    it('shows bigint, symbol and non-finite previews without quotes', async () => {
      view.component = ci('c', 'key');
      for (const [value, type] of [['2n', 'bigint'], ['Symbol(busy)', 'symbol'], ['NaN', 'number']]) {
        debugHost.evaluateExpression.mockResolvedValueOnce({ success: true, value, type });
        view.expressionInput = 'x';
        await view.evaluateExpression();
        expect(view.expressionResult).toBe(value);
      }
      debugHost.evaluateExpression.mockResolvedValueOnce({ success: true, value: 'NaN', type: 'string' });
      await view.evaluateExpression();
      expect(view.expressionResult).toBe('"NaN"');
    });

    it('clears the result and the expression when another component is shown', async () => {
      view.component = ci('counter', 'counter');
      view.componentChanged();
      view.expressionInput = 'this.value';
      await view.evaluateExpression();
      expect(view.expressionResult).toBe('1');
      view.component = ci('user-card', 'user-card');
      view.componentChanged();
      expect(view.expressionResult).toBe('');
      expect(view.expressionResultType).toBe('');
      expect(view.expressionError).toBe('');
      expect(view.expressionInput).toBe('');
      expect(view.expressionHistory).toEqual(['this.value']);
    });

    it('Ctrl+Space opens the list, putting this. before a bare word', async () => {
      view.component = ci('c', 'key');
      const ctrlSpace = () => view.onExpressionKeydown(new KeyboardEvent('keydown', { key: ' ', ctrlKey: true }));
      view.expressionInput = '1 + re';
      ctrlSpace();
      await Promise.resolve();
      await Promise.resolve();
      expect(view.expressionInput).toBe('1 + this.re');
      expect(view.completions.map((m: { name: string }) => m.name)).toEqual(['reset']);

      view.onExpressionKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(view.completions).toEqual([]);
      ctrlSpace();
      expect(view.expressionInput).toBe('1 + this.re');
      expect(view.completions.map((m: { name: string }) => m.name)).toEqual(['reset']);

      view.expressionInput = '';
      ctrlSpace();
      await Promise.resolve();
      await Promise.resolve();
      expect(view.expressionInput).toBe('this.');
      expect(view.completions.length).toBe(3);
    });

    it('drops an answer that arrives after another component is shown', async () => {
      let answer!: (value: unknown) => void;
      debugHost.evaluateExpression.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      view.component = ci('counter', 'counter');
      view.componentChanged();
      view.expressionInput = 'this.value';
      const run = view.evaluateExpression();
      view.component = ci('user-card', 'user-card');
      view.componentChanged();
      answer({ success: false, error: 'late' });
      await run;
      expect(view.expressionResult).toBe('');
      expect(view.expressionError).toBe('');
    });

    it('reports errors and missing selection', async () => {
      view.expressionInput = 'x';
      await view.evaluateExpression();
      expect(view.expressionError).toBe('No component selected');

      view.component = ci('c', 'key');
      debugHost.evaluateExpression.mockResolvedValue({ success: false, error: 'bad' });
      await view.evaluateExpression();
      expect(view.expressionError).toBe('bad');
      expect(view.expressionResult).toBe('');
    });

    it('caps history and avoids duplicates', async () => {
      view.component = ci('c', 'key');
      for (let i = 0; i < 12; i++) {
        view.expressionInput = `e${i}`;
        await view.evaluateExpression();
      }
      view.expressionInput = 'e11';
      await view.evaluateExpression();
      expect(view.expressionHistory).toHaveLength(10);
      expect(view.expressionHistory[0]).toBe('e11');
    });

    it('Enter triggers evaluation from the input', () => {
      const spy = spyOn(view, 'evaluateExpression').mockResolvedValue(undefined);
      view.onExpressionKeydown({ key: 'Enter', preventDefault: mock() } as any);
      view.onExpressionKeydown({ key: 'a', preventDefault: mock() } as any);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('logs the result to the Console and announces it', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = ' this.value ';
      await view.logExpression();
      expect(debugHost.logExpression).toHaveBeenCalledWith('key', 'this.value');
      expect(view.announcer.message).toBe('Logged to console');
      expect(view.expressionError).toBe('');
    });

    it('shows a log error as the Evaluate error', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = 'this.nope.x';
      debugHost.logExpression.mockResolvedValue({ error: 'nope is undefined' });
      await view.logExpression();
      expect(view.expressionError).toBe('nope is undefined');
    });

    it('names the page CSP when Evaluate or Log to console is blocked', async () => {
      view.component = ci('c', 'key');
      view.expressionInput = 'this.count';
      debugHost.evaluateExpression.mockResolvedValue({ success: false, error: 'csp' });
      await view.evaluateExpression();
      expect(view.expressionError).toBe("This page's Content Security Policy blocks Evaluate.");
      debugHost.logExpression.mockResolvedValue({ error: 'csp' });
      view.expressionError = '';
      await view.logExpression();
      expect(view.expressionError).toBe("This page's Content Security Policy blocks Evaluate.");
    });


    it('history selection and clearing', () => {
      view.selectHistoryExpression('this.count');
      expect(view.expressionInput).toBe('this.count');
      view.expressionResult = 'r';
      view.expressionError = 'e';
      view.clearExpressionResult();
      expect(view.expressionResult).toBe('');
      expect(view.expressionError).toBe('');
    });
  });

  describe('export and reveal', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('copies the component as JSON', async () => {
      const writeText = mock().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      view.component = { ...ci('comp', 'key'), bindables: [{ name: 'a', value: 1, type: 'number' }] };
      view.attributes = [{ ...ci('attr'), bindables: [{ name: 'b', value: 'x', type: 'string' }] }];

      await view.exportComponentAsJson();

      const payload = JSON.parse(writeText.mock.calls[0][0]);
      expect(payload.meta.name).toBe('comp');
      expect(payload.bindables).toEqual({ a: { value: 1, type: 'number' } });
      expect(payload.customAttributes[0].bindables).toEqual({ b: { value: 'x', type: 'string' } });
      expect(view.announcer.message).toBe('Copied component as JSON');
    });

    it('hides secret keys in the copied component', async () => {
      const writeText = mock().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      view.component = { ...ci('comp', 'key'), properties: [{ name: 'password', value: 'pw', type: 'string' }, { name: 'user', value: 'ann', type: 'string' }] };
      await view.exportComponentAsJson();
      const payload = JSON.parse(writeText.mock.calls[0][0]);
      expect(payload.properties).toEqual({ password: '[hidden]', user: { value: 'ann', type: 'string' } });
    });

    it('does nothing without a selection and says why the clipboard refused', async () => {
      await view.exportComponentAsJson();
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: mock().mockRejectedValue(new Error('denied')) }, configurable: true });
      view.component = ci('comp');
      await view.exportComponentAsJson();
      expect([view.announcer.message, view.navError]).toEqual(['', 'Could not copy the component: denied']);
    });

    it('reveals the selected component by id', () => {
      view.component = { ...ci('my-component', 'my-key'), instanceId: 'aui-4' };
      view.revealInElements();
      expect(debugHost.revealInElements).toHaveBeenCalledWith('aui-4');

      view.component = null;
      view.revealInElements();
      expect(debugHost.revealInElements).toHaveBeenCalledTimes(1);
    });
  });
});

describe('InspectorView (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };

  async function render(host: ReturnType<typeof stubDebugHost>, component: IControllerInfo | null) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, dependencies: true, computed: true }));
    const App = class {
      component = component;
      attributes: IControllerInfo[] = [];
    };
    const fixture = createFixture(
      '<inspector-view component.bind="component" attributes.bind="attributes" node-type="custom-element"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
    await fixture.startPromise;
    await settle();
    const vm = CustomElement.for(fixture.appHost.querySelector('inspector-view')!).viewModel as any;
    return Object.assign(fixture, { vm });
  }

  const headers = (root: Element) => [...root.querySelectorAll('.section-header .section-title')].map((el) => el.textContent);

  it('Header: a written tag comes first with the registered name muted after it', async () => {
    const { appHost, stop } = await render(stubDebugHost(), { ...ci('user-card'), tag: 'person-card' });
    expect([appHost.querySelector('.component-name')!.textContent!.trim(), appHost.querySelector('.registered-name')?.textContent!.trim()]).toEqual(['person-card', 'as user-card']);
    await stop(true);
  });

  it('shows the empty notice without a component', async () => {
    const { appHost, stop } = await render(stubDebugHost(), null);
    expect(appHost.textContent).toContain('Select a component in the tree or pick one on the page.');
    await stop(true);
  });

  it('Toggle and badge: the Star button in the header says its state and calls the toggle', async () => {
    const host = stubDebugHost();
    localStorage.clear();
    const App = class {
      component = ci('user-card');
      starred = false;
      toggle = mock(() => {
        this.starred = !this.starred;
      });
    };
    const fixture = createFixture(
      '<inspector-view component.bind="component" node-type="custom-element" starred.bind="starred" toggle-star.bind="toggle"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
    await fixture.startPromise;
    await settle();
    const star = () => fixture.appHost.querySelector<HTMLButtonElement>('.component-header .star-btn')!;
    expect(star().getAttribute('aria-pressed')).toBe('false');
    expect(star().getAttribute('aria-label')).toBe('Star user-card');
    expect(star().title).toBe('Star every user-card on this site');
    expect(star().textContent!.trim()).toBe('☆');
    star().click();
    await settle();
    expect((fixture.component as InstanceType<typeof App>).toggle).toHaveBeenCalledTimes(1);
    expect(star().getAttribute('aria-pressed')).toBe('true');
    expect(star().title).toBe('Unstar every user-card on this site');
    expect(star().textContent!.trim()).toBe('★');
    await fixture.stop(true);
  });

  it('names a written tag star by its star key', async () => {
    const fixture = createFixture(
      '<inspector-view component.bind="component" node-type="custom-element" toggle-star.bind="toggle"></inspector-view>',
      class { component = { ...ci('user-card'), tag: 'person-card' }; toggle = () => {}; },
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, stubDebugHost())]
    );
    await fixture.startPromise;
    await settle();
    const star = fixture.appHost.querySelector<HTMLButtonElement>('.component-header .star-btn')!;
    expect([star.getAttribute('aria-label'), star.title]).toEqual(['Star person-card (user-card)', 'Star every person-card (user-card) on this site']);
    await fixture.stop(true);
  });

  it('shows no Star button without a toggle', async () => {
    const { appHost, stop } = await render(stubDebugHost(), ci('my-comp'));
    expect(appHost.querySelector('.star-btn')).toBeNull();
    await stop(true);
  });

  it('has no Timeline section', async () => {
    const { appHost, stop } = await render(stubDebugHost(), ci('my-comp'));
    expect(headers(appHost)).not.toContain('Timeline');
    expect(headers(appHost)).toContain('Evaluate');
    await stop(true);
  });

  describe('definition section', () => {
    const definition = {
      name: 'user-card', aliases: ['person-card', 'card'], containerless: false, shadow: 'open', hasSlots: true,
      capture: false, dependencies: ['user-avatar', 'Helper'], watches: [],
    };
    const rows = (root: Element) => [...root.querySelectorAll('.definition-row')].map((row) => (row as HTMLElement).textContent!.replace(/\s+/g, ' ').trim());

    it('is collapsed by default and lists the public definition fields', async () => {
      const host = stubDebugHost({ getDefinition: mock().mockResolvedValue(definition) });
      const { appHost, vm, stop } = await render(host, ci('user-card'));
      expect(host.getDefinition).toHaveBeenCalledWith('user-card');
      const header = [...appHost.querySelectorAll('.section-header')].find((h) => h.querySelector('.section-title')?.textContent === 'Definition') as HTMLButtonElement;
      expect(header.getAttribute('aria-expanded')).toBe('false');
      header.click();
      await tasksSettled();
      expect(rows(appHost)).toEqual([
        'Name: user-card',
        'Aliases: person-card, card',
        'Shadow DOM: open',
        'Native <slot>: Yes',
        'Registered resources: 2',
      ]);
      expect((appHost.querySelectorAll('.definition-row')[3] as HTMLElement).title).toBe('Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.');
      expect((appHost.querySelectorAll('.definition-row')[4] as HTMLElement).title).toBe('user-avatar, Helper');
      vm.toggleSection('definition');
      await stop(true);
    });

    it('shows Server HTML after Shadow DOM only in a hydrated app', async () => {
      for (const [ssr, value, title] of [['adopted', 'Adopted', 'This element took over the HTML the server sent'], ['client', 'Rendered in the browser', 'Created on the client after hydration']]) {
        const { appHost, vm, stop } = await render(stubDebugHost({ getDefinition: mock().mockResolvedValue({ ...definition, ssr }) }), ci('ssr-child'));
        vm.toggleSection('definition');
        await tasksSettled();
        expect(rows(appHost).slice(2, 4)).toEqual(['Shadow DOM: open', `Server HTML: ${value}`]);
        expect((appHost.querySelectorAll('.definition-row')[3] as HTMLElement).title).toBe(title);
        vm.toggleSection('definition');
        await stop(true);
      }
    });

    it('Plain element: Name is the only row, for false and for missing fields', async () => {
      const plain = { name: 'counter', aliases: [], containerless: false, shadow: 'none', hasSlots: false, capture: false, dependencies: [], watches: [] };
      const missing = { name: 'counter', aliases: null, containerless: null, shadow: null, hasSlots: null, capture: null, dependencies: null, watches: null };
      for (const info of [plain, missing]) {
        const { appHost, vm, stop } = await render(stubDebugHost({ getDefinition: mock().mockResolvedValue(info) }), ci('counter'));
        vm.toggleSection('definition');
        await tasksSettled();
        expect(rows(appHost)).toEqual(['Name: counter']);
        vm.toggleSection('definition');
        await stop(true);
      }
    });

    it('shows Containerless and Capture when they are true', async () => {
      const { appHost, vm, stop } = await render(stubDebugHost({ getDefinition: mock().mockResolvedValue({ ...definition, aliases: [], containerless: true, shadow: 'none', hasSlots: false, capture: true, dependencies: [] }) }), ci('plain-note'));
      vm.toggleSection('definition');
      await tasksSettled();
      expect(rows(appHost)).toEqual(['Name: user-card', 'Containerless: Yes', 'Capture: Yes']);
      vm.toggleSection('definition');
      await stop(true);
    });
  });

  describe('errors section', () => {
    const entry =(id: number, message: string, extra: Record<string, unknown> = {}) => ({
      id, t: new Date(2026, 0, 1, 12, 0, id).getTime(), message, source: 'lifecycle', componentId: 'key', componentName: 'my-comp',
      site: { url: 'http://localhost/src/my-comp.ts', line: id, column: 1 }, ...extra,
    });

    it('names an error by the line of its original file', async () => {
      const sites = stubSites(() => original('src/my-comp.ts', 7));
      const { appHost, stop } = await render(stubDebugHost({ sites, getErrors: mock().mockResolvedValue([entry(73, 'first')]) }), ci('my-comp', 'key'));
      await settle();
      expect([...appHost.querySelectorAll('.error-entry button')].map((button) => button.getAttribute('aria-label'))).toEqual(['Open my-comp.ts:7 in Sources', 'Open my-comp.ts:7 in editor']);
      await stop(true);
    });

    it('lists the component errors newest first, opens one in Sources and clears them', async () => {
      const host = stubDebugHost({ getErrors: mock().mockResolvedValue([entry(1, 'first'), entry(2, 'AUR0000: second')]) });
      const { appHost, vm, stop } = await render(host, ci('my-comp', 'key'));
      expect(host.getErrors).toHaveBeenCalledWith('key');
      expect(headers(appHost)).toContain('Errors');
      const rows = [...appHost.querySelectorAll('.error-entry .error-message')].map((el) => el.textContent);
      expect(rows).toEqual(['AUR0000: second', 'first']);
      (appHost.querySelector('[aria-label="Open my-comp.ts:2 in Sources"]') as HTMLElement).click();
      expect(host.openSourceSite).toHaveBeenCalledWith({ url: 'http://localhost/src/my-comp.ts', line: 2, column: 1 });
      await settle();
      expect((vm as unknown as { announcer: { message: string } }).announcer.message).toBe('Opened src/my-comp.ts:2 in Sources');
      const cleared = mock();
      appHost.addEventListener('errors-cleared', (e) => cleared((e as CustomEvent).detail));
      (appHost.querySelector('[aria-label="Clear errors"]') as HTMLElement).click();
      await settle();
      expect(host.clearErrors).toHaveBeenCalledWith('key');
      expect(cleared).toHaveBeenCalledWith('key');
      expect(headers(appHost)).not.toContain('Errors');
      expect(vm.errorItems).toEqual([]);
      await stop(true);
    });

    it('shows one Cause line per cause under the message', async () => {
      const host = stubDebugHost({ getErrors: mock().mockResolvedValue([entry(1, 'save failed', { causes: ['network down'] })]) });
      const { appHost, stop } = await render(host, ci('my-comp', 'key'));
      expect([...appHost.querySelectorAll('.error-cause')].map((el) => el.textContent)).toEqual(['Cause: network down']);
      await stop(true);
    });

    it('adds pushed errors of the shown component only', async () => {
      const { appHost, vm, stop } = await render(stubDebugHost(), ci('my-comp', 'key'));
      expect(headers(appHost)).not.toContain('Errors');
      vm.notifyErrors([entry(3, 'pushed'), entry(4, 'other', { componentId: 'x' })]);
      await settle();
      expect([...appHost.querySelectorAll('.error-entry .error-message')].map((el) => el.textContent)).toEqual(['pushed']);
      await stop(true);
    });

    it('shows each error once when loads overlap or an error is pushed during a load', async () => {
      const resolvers: ((value: unknown) => void)[] = [];
      const host = stubDebugHost({ getErrors: mock(() => new Promise((resolve) => resolvers.push(resolve))) });
      const { appHost, vm, stop } = await render(host, ci('my-comp', 'key'));
      vm.notifyErrors([entry(2, 'second')]);
      vm.component = ci('my-comp', 'key');
      await settle();
      expect(resolvers).toHaveLength(2);
      resolvers.forEach((resolve) => resolve([entry(1, 'first'), entry(2, 'second')]));
      await settle();
      expect([...appHost.querySelectorAll('.error-entry .error-message')].map((el) => el.textContent)).toEqual(['second', 'first']);
      await stop(true);
    });

    it('keeps an error pushed during a load that the answer does not hold, on top, and caps the merge at 200', async () => {
      const resolvers: ((value: unknown) => void)[] = [];
      const host = stubDebugHost({ getErrors: mock(() => new Promise((resolve) => resolvers.push(resolve))) });
      const { appHost, vm, stop } = await render(host, ci('my-comp', 'key'));
      const messages = () => [...appHost.querySelectorAll('.error-entry .error-message')].map((el) => el.textContent);
      vm.notifyErrors([entry(300, 'e300')]);
      resolvers[0](Array.from({ length: 299 }, (_, i) => entry(i + 1, `e${i + 1}`)));
      await settle();
      expect(messages()).toEqual(Array.from({ length: 200 }, (_, i) => `e${300 - i}`));
      await stop(true);
    });

    it('keeps the newest 200 errors, newest first, and adds pushed ones without rebuilding the shown rows', async () => {
      const host = stubDebugHost({ getErrors: mock().mockResolvedValue(Array.from({ length: 150 }, (_, i) => entry(i + 1, `e${i + 1}`))) });
      const { appHost, vm, stop } = await render(host, ci('my-comp', 'key'));
      const messages = () => [...appHost.querySelectorAll('.error-entry .error-message')].map((el) => el.textContent);
      expect(messages()[0]).toBe('e150');
      appHost.querySelectorAll('.error-entry').forEach((el) => el.setAttribute('data-mark', ''));
      vm.notifyErrors(Array.from({ length: 150 }, (_, i) => entry(i + 151, `e${i + 151}`)));
      await settle();
      expect(messages()).toEqual(Array.from({ length: 200 }, (_, i) => `e${300 - i}`));
      expect(appHost.querySelectorAll('.error-entry[data-mark]')).toHaveLength(50);
      expect(appHost.querySelector('.error-entry:nth-child(151)')?.hasAttribute('data-mark')).toBe(true);
      await stop(true);
    });
  });

  describe('updates section', () => {
    const at = (s: number) => new Date(2026, 0, 1, 9, 5, s, 42).getTime();
    const updates = [
      { t: at(2), target: 'text', expression: 'value' },
      { t: at(1), target: 'input.value', expression: 'user.name' },
    ];

    const heads = (root: Element) => [...root.querySelectorAll('.recent-update-head')].map((row) => row.textContent!.replace(/\s+/g, ' ').trim());

    async function renderUpdates(host: ReturnType<typeof stubDebugHost>, opts: { on?: boolean; version?: number; showRow?: ((rowId: string, t: number) => void) | null; selectComponent?: (id: string) => void } = {}) {
      localStorage.clear();
      const App = class {
        component = ci('counter', 'aui-2');
        updateHighlight = opts.on ?? true;
        version = opts.version ?? 2;
        showRow = opts.showRow ?? null;
        selectComponent = opts.selectComponent ?? null;
        turnOn = mock(() => {
          this.updateHighlight = true;
        });
        turnOff = mock(() => {
          this.updateHighlight = false;
        });
      };
      const fixture = createFixture(
        '<inspector-view component.bind="component" node-type="custom-element" aurelia-version.bind="version" update-highlight.bind="updateHighlight" turn-on-updates.bind="turnOn" turn-off-updates.bind="turnOff" show-timeline-row.bind="showRow" select-component.bind="selectComponent"></inspector-view>',
        App,
        [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
      );
      await fixture.startPromise;
      await settle();
      const vm = CustomElement.for(fixture.appHost.querySelector('inspector-view')!).viewModel as any;
      const header = () => fixture.appHost.querySelector<HTMLButtonElement>('[data-section="updates"]');
      const body = () => (fixture.appHost.querySelector('.recent-updates') as HTMLElement | null)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      return Object.assign(fixture, { vm, header, body, app: fixture.component as InstanceType<typeof App> });
    }

    it('is collapsed by default and lists the updates newest first once expanded', async () => {
      const host = stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(updates) });
      const { appHost, header, stop } = await renderUpdates(host);
      expect(header().getAttribute('aria-expanded')).toBe('false');
      expect(header().textContent!.trim()).toBe('Updates');
      expect(host.getRecentUpdates).not.toHaveBeenCalled();
      header().click();
      await settle();
      expect(host.getRecentUpdates).toHaveBeenCalledWith('aui-2');
      const rows = [...appHost.querySelectorAll('.recent-update')].map((row) => row.textContent!.replace(/\s+/g, ' ').trim());
      expect(rows).toEqual(['value in text', 'user.name in input.value']);
      expect(heads(appHost)).toEqual(['09:05:02.042', '09:05:01.042']);
      expect(header().querySelector('.section-count')!.textContent).toBe('2');
      expect(appHost.querySelector('.recent-updates [role="list"]')).not.toBeNull();
      await stop(true);
    });

    it('reloads on update counts for the selected component, at most once per 250 ms', async () => {
      const host = stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(updates) });
      const { vm, header, stop } = await renderUpdates(host);
      header().click();
      await settle();
      host.getRecentUpdates.mockClear();
      vm.notifyUpdateCounts({ 'aui-9': 1 });
      vm.notifyUpdateCounts({ 'aui-2': 1 });
      vm.notifyUpdateCounts({ 'aui-2': 2, 'aui-3': 1 });
      expect(host.getRecentUpdates).not.toHaveBeenCalled();
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(host.getRecentUpdates).toHaveBeenCalledTimes(1);
      await stop(true);
    });

    it('shows the number of the tree row in the closed heading while tracking is on, and nothing at zero', async () => {
      const getUpdateCounts = mock().mockResolvedValue({ 'aui-2': 6, 'aui-8': 12000 });
      const host = stubDebugHost({ getUpdateCounts });
      const { app, vm, header, stop } = await renderUpdates(host);
      const count = () => header()!.querySelector('.section-count')?.textContent ?? '';
      expect(count()).toBe('6');
      expect(host.getRecentUpdates).not.toHaveBeenCalled();
      app.component = ci('other', 'aui-7');
      await settle();
      expect(count()).toBe('');
      app.component = ci('busy', 'aui-8');
      await settle();
      expect(count()).toBe('9,999+');
      vm.notifyUpdateCounts({ 'aui-8': 3 });
      await until(() => count() === '3');
      getUpdateCounts.mockResolvedValue({});
      vm.dropUpdates();
      await settle();
      expect(count()).toBe('');
      app.updateHighlight = false;
      await settle();
      expect(count()).toBe('off');
      await stop(true);
    });

    it('keeps a pushed number when an older read answers later, and gives it to no other component', async () => {
      let answer: (counts: object) => void = () => {};
      const { app, vm, header, stop } = await renderUpdates(stubDebugHost({ getUpdateCounts: mock(() => new Promise((resolve) => (answer = resolve))) }));
      const count = () => header()!.querySelector('.section-count')?.textContent ?? '';
      vm.notifyUpdateCounts({ 'aui-2': 5 });
      answer({ 'aui-2': 4 });
      await until(() => count() === '5');
      vm.notifyUpdateCounts({ 'aui-2': 6 });
      app.component = ci('other', 'aui-7');
      await settle();
      answer({ 'aui-2': 6 });
      vm.notifyUpdateCounts({ 'aui-7': 1 });
      await until(() => count() !== '');
      expect(count()).toBe('1');
      await stop(true);
    });

    it('says Track updates is off and turns it on in place', async () => {
      const host = stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(updates) });
      const { app, header, body, appHost, stop } = await renderUpdates(host, { on: false });
      expect(header()!.getAttribute('aria-expanded')).toBe('false');
      expect(header()!.querySelector('.section-count')!.textContent).toBe('off');
      header()!.click();
      await settle();
      expect(host.getRecentUpdates).not.toHaveBeenCalled();
      expect(body()).toBe('Track updates is off. Turn it on, then repeat the action. Turn on');
      const button = appHost.querySelector<HTMLButtonElement>('.recent-updates button')!;
      expect(button.getAttribute('aria-label')).toBe('Turn on Track updates');
      button.click();
      await settle();
      expect(app.turnOn).toHaveBeenCalledTimes(1);
      expect(host.getRecentUpdates).toHaveBeenCalledWith('aui-2');
      expect(appHost.querySelectorAll('.recent-update').length).toBe(2);
      await stop(true);
    });

    it('asks to repeat the action after Turn on, until another component is selected or tracking ends', async () => {
      const empty = 'No updates yet. They appear here when a binding of this component writes to the page.';
      const { app, header, body, appHost, stop } = await renderUpdates(stubDebugHost(), { on: false });
      header()!.click();
      await settle();
      const turnOn = async () => {
        appHost.querySelector<HTMLButtonElement>('button[aria-label="Turn on Track updates"]')!.click();
        await settle();
      };
      await turnOn();
      expect(body()).toBe('Repeat the action to see its updates.');
      app.component = ci('other', 'aui-7');
      await settle();
      expect(body()).toBe(empty);
      app.updateHighlight = false;
      await settle();
      await turnOn();
      appHost.querySelector<HTMLButtonElement>('button[aria-label="Turn off Track updates"]')!.click();
      await settle();
      app.updateHighlight = true;
      await settle();
      expect(body()).toBe(empty);
      await stop(true);
    });

    it('offers Turn off in the heading only while the section is open and tracking is on', async () => {
      const { app, header, body, appHost, stop } = await renderUpdates(stubDebugHost());
      document.body.appendChild(appHost);
      const turnOff = () => appHost.querySelector<HTMLButtonElement>('button[aria-label="Turn off Track updates"]');
      expect(turnOff() === null).toBe(true);
      header()!.click();
      await settle();
      expect([turnOff()!.textContent!.trim(), turnOff()!.title]).toEqual(['Turn off', 'Turn off Track updates (Alt+U)']);
      turnOff()!.click();
      await settle();
      expect(app.turnOff).toHaveBeenCalledTimes(1);
      expect(turnOff() === null).toBe(true);
      expect(body()).toBe('Track updates is off. Turn it on, then repeat the action. Turn on');
      expect(document.activeElement?.getAttribute('data-section')).toBe('updates');
      await stop(true);
    });

    it('says when nothing was recorded yet', async () => {
      const { header, body, stop } = await renderUpdates(stubDebugHost({ getRecentUpdates: mock().mockResolvedValue([]) }));
      header().click();
      await settle();
      expect(body()).toBe('No updates yet. They appear here when a binding of this component writes to the page.');
      expect(header().querySelector('.section-count')!.textContent).toBe('none');
      await stop(true);
    });

    const caused = [{ ...updates[0], cause: { rowId: 'tl-4', label: 'click button.save' } }, updates[1]];
    const rowTexts = (root: Element) => [...root.querySelectorAll('.recent-update')].map((row) => row.textContent!.replace(/\s+/g, ' ').trim());

    it('links the cause of an update to its Timeline row when the surface can show it', async () => {
      const showRow = mock();
      const { appHost, header, stop } = await renderUpdates(stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(caused) }), { showRow });
      header().click();
      await settle();
      expect(heads(appHost)).toEqual(['09:05:02.042 click button.save', '09:05:01.042']);
      expect(rowTexts(appHost)).toEqual(['value in text', 'user.name in input.value']);
      appHost.querySelector<HTMLButtonElement>('.recent-update-cause button')!.click();
      expect(showRow.mock.calls).toEqual([['tl-4', updates[0].t]]);
      await stop(true);
    });

    it('lists the updates of one click under one head line, newest first, with the element in its title', async () => {
      const cause = { rowId: 'tl-4', label: 'click button.increment', event: 'click → increment()' };
      const at926 = new Date(2026, 0, 1, 12, 8, 1, 926).getTime();
      const click = [
        { t: at926, target: 'text', expression: 'value', value: '1', previous: '0', cause },
        { t: at926 + 0.4, target: 'span.title', expression: 'Doubled: ${doubled}', value: '"Doubled: 2"', cause: { ...cause } },
        { t: at926, target: 'counter-badge.count', expression: 'value', value: '1', cause },
      ];
      const later = { ...click[0], t: at926 + 60, cause: { ...cause, rowId: 'tl-9' } };
      const showRow = mock();
      const { appHost, header, stop } = await renderUpdates(stubDebugHost({ getRecentUpdates: mock().mockResolvedValue([later, ...click]) }), { showRow });
      header().click();
      await settle();
      expect(heads(appHost)).toEqual(['12:08:01.986 click → increment()', '12:08:01.926 click → increment()']);
      const groups = [...appHost.querySelectorAll('.recent-update-group')];
      expect(groups.map(rowTexts)).toEqual([['value in text: 0 → 1'], ['value in text: 0 → 1', 'doubled in span.title: "Doubled: 2"', 'value in counter-badge.count: 1']]);
      expect([...groups[1].querySelectorAll('.recent-update')].map((row) => row.getAttribute('title') ?? '')).toEqual(['value in text: 0 → 1', 'Doubled: ${doubled}\ndoubled in span.title: "Doubled: 2"', 'value in counter-badge.count: 1']);
      expect(header().querySelector('.section-count')!.textContent).toBe('4');
      const link = groups[1].querySelector<HTMLButtonElement>('.recent-update-cause button')!;
      expect(link.title).toBe('click button.increment\nShow this event in the Timeline');
      link.click();
      expect(showRow.mock.calls).toEqual([['tl-4', at926]]);
      await stop(true);
    });

    it('names the component of a handler, selects it and opens the method, and leaves the selected component out', async () => {
      const ran = (event: string, componentId: string, componentName: string, rowId?: string) => ({ label: 'click button.go', event, componentId, componentName, rowId });
      const read = [
        { ...updates[0], t: updates[0].t + 40, cause: ran("click → {'type':'removeLine'}", 'aui-9', 'basket') },
        { ...updates[0], t: updates[0].t + 20, cause: ran('click → apply()', 'aui-7', 'voucher-box', 'tl-4') },
        { ...updates[0], cause: ran('click → increment()', 'aui-2', 'counter') },
      ];
      const showRow = mock();
      const selectComponent = mock();
      const openMemberSource = mock().mockResolvedValue({ error: 'gone' });
      const { appHost, header, stop } = await renderUpdates(stubDebugHost({ getRecentUpdates: mock().mockResolvedValue({ updates: read }), openMemberSource }), { showRow, selectComponent });
      header().click();
      await settle();
      expect(heads(appHost).map((head) => head.replace(/^\S+ /, ''))).toEqual(['click → dispatch removeLine in basket', 'click → voucher-box.apply()', 'click → increment()']);
      const [dispatched, other, own] = [...appHost.querySelectorAll('.recent-update-cause')];
      const buttons = (cause: Element) => [...cause.querySelectorAll('button')].map((button) => button.getAttribute('aria-label') ?? button.textContent);
      expect(buttons(dispatched)).toEqual(['basket']);
      expect(buttons(other)).toEqual(['click', 'voucher-box', 'Open apply() of voucher-box in Sources', 'Open apply() of voucher-box in editor']);
      expect(buttons(own)).toEqual(['Open increment() of counter in Sources', 'Open increment() of counter in editor']);
      const [row, component, sources] = [...other.querySelectorAll<HTMLButtonElement>('button')];
      expect([row.title, component.title]).toEqual(['click button.go\nShow this event in the Timeline', 'Select voucher-box in Components']);
      row.click();
      component.click();
      sources.click();
      await settle();
      expect([showRow.mock.calls, selectComponent.mock.calls, openMemberSource.mock.calls]).toEqual([[['tl-4', updates[0].t + 20]], [['aui-7']], [['aui-7', 'apply']]]);
      await stop(true);
    });

    it('shows the old and the new value after the target, and nothing for an entry without values', async () => {
      const valued = [
        { ...updates[0], expression: 'count', value: '4', previous: '3' },
        { ...updates[1], target: 'text', expression: 'label', value: '"Hi"' },
        updates[1],
      ];
      const { appHost, header, stop } = await renderUpdates(stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(valued) }));
      header().click();
      await settle();
      expect(rowTexts(appHost)).toEqual(['count in text: 3 → 4', 'label in text: "Hi"', 'user.name in input.value']);
      expect(appHost.querySelector('.recent-update')!.getAttribute('title')).toBe('count in text: 3 → 4');
      const values = [...appHost.querySelectorAll<HTMLElement>('.recent-update-value')];
      expect(values.map((value) => value.style.getPropertyValue('--length'))).toEqual(['1', '1', '4']);
      await stop(true);
    });

    it('names the cause as plain text where no Timeline is shown', async () => {
      const { appHost, header, stop } = await renderUpdates(stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(caused) }));
      header().click();
      await settle();
      expect(heads(appHost)[0]).toBe('09:05:02.042 click button.save');
      expect(appHost.querySelector('.recent-update-cause button')).toBeNull();
      await stop(true);
    });

    it('names a cause without a Timeline row as plain text in the panel too, from the one updates read', async () => {
      const showRow = mock();
      const rowless = [{ ...updates[0], cause: { label: 'click button.save' } }, updates[1]];
      const host = stubDebugHost({ getRecentUpdates: mock().mockResolvedValue({ updates: rowless }) });
      const { header, appHost, stop } = await renderUpdates(host, { showRow });
      header().click();
      await settle();
      expect(heads(appHost)).toEqual(['09:05:02.042 click button.save', '09:05:01.042']);
      expect(appHost.querySelectorAll('.recent-update-cause button').length).toBe(0);
      expect(host.getRecentUpdates).toHaveBeenCalledTimes(1);
      expect(host.configureTimeline).not.toHaveBeenCalled();
      await stop(true);
    });

    it('shows the updates of a hook of an older build that answers an array', async () => {
      const host = stubDebugHost({ getRecentUpdates: mock().mockResolvedValue(updates) });
      const { header, appHost, stop } = await renderUpdates(host);
      header().click();
      await settle();
      expect(appHost.querySelectorAll('.recent-update').length).toBe(2);
      await stop(true);
    });

    it('is rendered on Aurelia 1', async () => {

      const host = stubDebugHost({ getRecentUpdates: mock().mockResolvedValue([]) });
      const { header, stop } = await renderUpdates(host, { version: 1 });
      expect(header()!.textContent!.trim()).toBe('Updates');
      header()!.click();
      await settle();
      expect(host.getRecentUpdates).toHaveBeenCalledWith('aui-2');
      await stop(true);
    });
  });

  it('titles the section Dependency injection on Aurelia 1 too', async () => {
    const host = stubDebugHost({ getEnhancedDISnapshot: mock().mockResolvedValue({ dependencies: [{ name: 'HttpClient', type: 'service' }], containerDepth: 1 }) });
    const { appHost, stop } = await render(host, ci('my-comp'));
    expect(headers(appHost)).toContain('Dependency injection');
    expect(headers(appHost)).not.toContain('Dependencies');
    await stop(true);
  });

  it('has one Run button and offers Log to console only after a result', async () => {
    const host = stubDebugHost();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ expression: true }));
    const { appHost, vm, stop } = await render(host, ci('my-comp', 'key'));
    vm.toggleSection('expression');
    await settle();
    const body = () => appHost.querySelector('.evaluate')!;
    expect([...body().querySelectorAll('button')].map((b) => b.textContent!.trim())).toEqual(['Run']);
    expect(body().querySelector('.evaluate-hint')).toBeNull();
    vm.expressionInput = 'this.value';
    await vm.evaluateExpression();
    await settle();
    const log = body().querySelector<HTMLButtonElement>('button[aria-label="Log to console: the result of the expression"]')!;
    expect(log.textContent!.trim()).toBe('Log to console');
    log.click();
    await settle();
    expect(host.logExpression).toHaveBeenCalledWith('key', 'this.value');
    expect(vm.announcer.message).toBe('Logged to console');
    await stop(true);
  });

  it('shows the CSP sentence in an alert', async () => {
    const host = stubDebugHost({ evaluateExpression: mock().mockResolvedValue({ success: false, error: 'csp' }) });
    localStorage.setItem('au-devtools.sections', JSON.stringify({ expression: true }));
    const { appHost, vm, stop } = await render(host, ci('my-comp', 'key'));
    vm.toggleSection('expression');
    await settle();
    vm.expressionInput = 'this.users.length';
    await vm.evaluateExpression();
    await settle();
    expect(appHost.querySelector('.evaluate [role="alert"]')?.textContent?.trim()).toBe("This page's Content Security Policy blocks Evaluate.");
    await stop(true);
  });

  it('shows no polling notice', async () => {
    const html = await Bun.file(new URL('../src/sidebar/components/inspector-view.html', import.meta.url)).text();
    expect(html).not.toContain('live-notice');
  });

  it('shows a Dependencies error inline while Bindables still renders', async () => {
    const host = stubDebugHost({ getEnhancedDISnapshot: mock().mockResolvedValue({ error: 'TypeError: container is undefined' }) });
    const component = { ...ci('my-comp'), bindables: [{ name: 'value', value: 42, type: 'number' }] };
    const { appHost, stop } = await render(host, component);

    const alert = appHost.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('Could not read dependencies.');
    expect(alert.textContent).toContain('TypeError: container is undefined');
    expect(appHost.querySelector('button[aria-label="Retry Dependencies"]')!.textContent).toBe('Retry');
    expect(appHost.querySelector('.property-name')!.textContent).toBe('value');
    await stop(true);
  });

  it('Retry re-runs only the dependencies call and focuses its header', async () => {
    const getEnhancedDISnapshot = mock().mockResolvedValueOnce({ error: 'boom' });
    const host = stubDebugHost({ getEnhancedDISnapshot });
    const { appHost, stop } = await render(host, ci('my-comp'));
    const calls = () => Object.values(host).reduce((sum: number, fn: any) => sum + (fn.mock?.calls.length ?? 0), 0);
    const before = calls();

    getEnhancedDISnapshot.mockResolvedValue({ version: 2, dependencies: [{ name: 'Http', type: 'service' }], containerHierarchy: null, availableServices: [] });
    (appHost.querySelector('button[aria-label="Retry Dependencies"]') as HTMLButtonElement).click();
    await settle();

    expect(calls() - before).toBe(1);
    expect(getEnhancedDISnapshot).toHaveBeenCalledTimes(2);
    expect(appHost.querySelector('[aria-label="Retry Dependencies"]')).toBeNull();
    expect(document.activeElement?.getAttribute('data-section')).toBe('dependencies');
    await stop(true);
  });

  it('renders a computed properties error and no rows', async () => {
    const host = stubDebugHost({ getComputedProperties: mock().mockResolvedValue({ error: 'nope' }) });
    const { appHost, stop } = await render(host, ci('my-comp'));
    expect(appHost.textContent).toContain('Could not read computed properties.');
    expect(appHost.querySelectorAll('.computed-row')).toHaveLength(0);
    expect(appHost.querySelectorAll('[data-section="computed"]').length).toBe(1);
    expect(appHost.querySelectorAll('[data-section="computed"] .section-count').length).toBe(0);
    await stop(true);
  });

  it('marks the pane busy while loading and keeps the old sections', async () => {
    let finish: (v: unknown) => void = () => {};
    const host = stubDebugHost();
    const { appHost, vm, stop } = await render(host, { ...ci('first'), bindables: [{ name: 'a', value: 1, type: 'number' }] });
    host.getLifecycleHooks.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    vm.component = { ...ci('second'), bindables: [{ name: 'b', value: 2, type: 'number' }] };
    await tasksSettled();
    expect(appHost.querySelector('.inspector')!.getAttribute('aria-busy')).toBe('true');
    expect(appHost.querySelector('.section-header')).not.toBeNull();
    finish(null);
    await settle();
    expect(appHost.querySelector('.inspector')!.hasAttribute('aria-busy')).toBe(false);
    await stop(true);
  });

  it('shows Elements, Sources and Editor as words in the header', async () => {
    const { appHost, stop } = await render(stubDebugHost(), ci('my-comp'));
    const buttons = [...appHost.querySelectorAll('.header-actions button')];
    expect(buttons.map((b) => [b.getAttribute('aria-label'), b.textContent!.trim()])).toEqual([
      ['Reveal in Elements', 'Elements'],
      ['Open in Sources', 'Sources'],
      ['Open in editor', 'Editor'],
    ]);
    await stop(true);
  });

  it('keeps only the other actions in More actions, after the header actions for narrow widths', async () => {
    const host = stubDebugHost();
    const { appHost, stop } = await render(host, { ...ci('my-comp'), instanceId: 'aui-1' });
    const more = appHost.querySelector('button[aria-label="More actions"]') as HTMLButtonElement;
    expect([more.getAttribute('aria-haspopup'), more.getAttribute('title')]).toEqual(['menu', 'More actions']);
    more.click();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('[role="menuitem"]')];
    expect(items.filter((el) => el.classList.contains('narrow-only')).map((el) => el.textContent!.trim())).toEqual(['Reveal in Elements', 'Open in Sources', 'Open in editor']);
    expect(items.filter((el) => !el.classList.contains('narrow-only')).map((el) => el.textContent!.trim())).toEqual(['Log to console', 'Scroll into view', 'Copy as JSON']);
    expect(items[0].textContent!.trim()).toBe('Log to console');
    expect(items.slice(1, 4).every((el) => el.classList.contains('narrow-only'))).toBe(true);
    (appHost.querySelector('[role="menuitem"].narrow-only') as HTMLButtonElement).click();
    expect(host.revealInElements).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('opens More actions with ArrowDown on its first item', async () => {
    const { appHost, stop } = await render(stubDebugHost(), { ...ci('my-comp'), instanceId: 'aui-1' });
    const more = appHost.querySelector('button[aria-label="More actions"]') as HTMLButtonElement;
    more.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await tasksSettled();
    await new Promise((r) => setTimeout(r, 0));
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement?.textContent?.trim()).toBe(appHost.querySelector('[role="menu"] [role="menuitem"]')!.textContent!.trim());
    await stop(true);
  });

  it('moves focus into More actions, keeps Escape inside and closes when focus leaves', async () => {
    const { appHost, stop } = await render(stubDebugHost(), { ...ci('my-comp'), instanceId: 'aui-1' });
    const more = appHost.querySelector('button[aria-label="More actions"]') as HTMLButtonElement;
    more.click();
    await tasksSettled();
    await new Promise((r) => setTimeout(r, 0));
    const items = [...appHost.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]')];
    expect(document.activeElement?.textContent?.trim()).toBe(items[0].textContent!.trim());
    items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement?.textContent?.trim()).toBe(items[1].textContent!.trim());
    let escapedOut = false;
    const outside = () => { escapedOut = true; };
    document.addEventListener('keydown', outside);
    items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.removeEventListener('keydown', outside);
    await tasksSettled();
    expect(escapedOut).toBe(false);
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More actions');
    more.click();
    await tasksSettled();
    appHost.querySelector('[role="menu"]')!.dispatchEvent(new FocusEvent('focusout', { relatedTarget: null }));
    await tasksSettled();
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    await stop(true);
  });

  describe('section order and Internals', () => {
    const full = () => ({
      ...ci('counter', 'aui-1'),
      bindables: [{ name: 'value', value: 1, type: 'number' }],
      properties: [{ name: 'count', value: 2, type: 'number' }],
      overrideContext: [{ name: '$index', value: 0, type: 'number' }],
      controller: { name: 'controller', key: 'controller', aliases: [], bindables: [], properties: [{ name: 'isActive', value: true, type: 'boolean' }] },
    }) as IControllerInfo;
    const loaded = (overrides: Record<string, unknown> = {}) => stubDebugHost({
      getErrors: mock().mockResolvedValue([{ id: 1, t: 0, message: 'boom', source: 'lifecycle', componentId: 'aui-1', componentName: 'counter' }]),
      getLifecycleHooks: mock().mockResolvedValue({ version: 2, hooks: [{ name: 'attached', implemented: true, isAsync: false }] }),
      getComputedProperties: mock().mockResolvedValue([{ name: 'total', hasGetter: true, hasSetter: false }]),
      getEnhancedDISnapshot: mock().mockResolvedValue({ version: 2, dependencies: [{ name: 'Http', type: 'service' }], containerHierarchy: null, availableServices: [] }),
      getRouteInfo: mock().mockResolvedValue({ currentRoute: '/users', params: [] }),
      getSlotInfo: mock().mockResolvedValue({ slots: [{ name: '', hasContent: true }] }),
      getDefinition: mock().mockResolvedValue({ name: 'counter', aliases: null, containerless: false, shadow: 'none', hasSlots: null, capture: null, dependencies: null, watches: null }),
      getTemplateSnapshot: mock().mockResolvedValue({ bindings: [{ id: 'b1', type: 'property', target: 'text', expression: 'value', mode: 'toView', value: 1, valueType: 'number', isBound: true }], controllers: [] }),
      ...overrides,
    });

    async function renderFull(sections: Record<string, boolean> | null, overrides: Record<string, unknown> = {}) {
      localStorage.clear();
      if (sections) localStorage.setItem('au-devtools.sections', JSON.stringify(sections));
      const App = class { component = full(); attributes = [{ ...ci('tooltip'), bindables: [{ name: 'text', value: 'hi', type: 'string' }] }]; };
      const fixture = createFixture(
        '<inspector-view component.bind="component" attributes.bind="attributes" node-type="custom-element" aurelia-version.bind="2" update-highlight.bind="true"></inspector-view>',
        App,
        [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, loaded(overrides))]
      );
      await fixture.startPromise;
      await settle();
      const internals = () => fixture.appHost.querySelector<HTMLButtonElement>('[data-section="internals"]')!;
      return Object.assign(fixture, { internals });
    }

    it('starts with Errors, ends with Evaluate and keeps Internals collapsed by default', async () => {
      const { appHost, internals, stop } = await renderFull(null);
      expect(headers(appHost)).toEqual(['Errors', 'Bindables', 'Properties', 'Computed', 'Dependency injection', 'Custom attributes', 'Repeat context', 'Route', 'Slots', 'Updates', 'Reactivity', 'Internals', 'Evaluate']);
      expect(['computed', 'dependencies'].map((id) => appHost.querySelector(`[data-section="${id}"]`)!.getAttribute('aria-expanded'))).toEqual(['true', 'false']);
      expect(appHost.querySelector('[data-section="dependencies"] .section-count')!.textContent).toBe('1');
      expect(internals().getAttribute('aria-expanded')).toBe('false');
      expect(internals().querySelector('.section-subtitle')).toBeNull();
      expect(internals().getAttribute('title')).toBe('Controller, lifecycle hooks, scope chain, definition, template');
      await stop(true);
    });

    it('keeps the stored state of Computed and Dependency injection', async () => {
      const { appHost, stop } = await renderFull({ computed: false, dependencies: true });
      expect(['computed', 'dependencies'].map((id) => appHost.querySelector(`[data-section="${id}"]`)!.getAttribute('aria-expanded'))).toEqual(['false', 'true']);
      await stop(true);
    });

    it('shows no Computed header for a component without getters', async () => {
      const { appHost, stop } = await renderFull(null, { getComputedProperties: mock().mockResolvedValue([]) });
      expect(headers(appHost).slice(1, 4)).toEqual(['Bindables', 'Properties', 'Dependency injection']);
      await stop(true);
    });

    it('Slots: the header reads "1 of 1 filled" with the slots in the title', async () => {
      const { appHost, stop } = await renderFull(null);
      const count = appHost.querySelector('[data-section="slots"] .section-count')!;
      expect([count.textContent!.trim(), count.getAttribute('title')]).toEqual(['1 of 1 filled', '1 of 1 slots are filled']);
      await stop(true);
    });

    it('Second of three: the repeat detail shows the item, $index and $length, and no flags', async () => {
      const { appHost, component, stop } = await renderFull(null);
      component.component = {
        ...full(),
        overrideContext: [
          { name: '$first', value: false, type: 'boolean' },
          { name: '$index', value: 1, type: 'number' },
          { name: '$last', value: false, type: 'boolean' },
          { name: '$middle', value: true, type: 'boolean' },
          { name: '$even', value: false, type: 'boolean' },
          { name: '$odd', value: true, type: 'boolean' },
          { name: '$length', value: 3, type: 'number' },
          { name: 'user', value: 'Ann', type: 'string' },
        ],
      } as IControllerInfo;
      await settle();
      const body = [...appHost.querySelectorAll('.section')].find((s) => s.querySelector('.section-title')?.textContent === 'Repeat context')!;
      expect([...body.querySelectorAll('.property-name')].map((el) => el.textContent!.trim())).toEqual(['user', '$index', '$length']);
      expect(body.querySelector('.section-body')!.textContent).not.toMatch(/\$(first|last|middle|even|odd)/);
      expect(body.querySelector('.section-count')!.textContent!.trim()).toBe('3');
      await stop(true);
    });

    it('lists the internal sections in order once Internals is expanded, and remembers it', async () => {
      const { appHost, internals, stop } = await renderFull(null);
      internals().click();
      await settle();
      expect(internals().getAttribute('aria-expanded')).toBe('true');
      expect(headers(appHost).slice(12)).toEqual(['Controller', 'Lifecycle hooks', 'Definition', 'Template', 'Evaluate']);
      expect(JSON.parse(localStorage.getItem('au-devtools.sections')!).internals).toBe(true);
      await stop(true);
    });

    it('opens Internals while the property filter is in use', async () => {
      const { appHost, internals, stop } = await renderFull(null);
      const vm = CustomElement.for(appHost.querySelector('inspector-view')!).viewModel as any;
      vm.propertyFilter = 'isActive';
      await settle();
      expect(internals().getAttribute('aria-expanded')).toBe('true');
      expect(headers(appHost)).toContain('Controller');
      vm.propertyFilter = '';
      await settle();
      expect(internals().getAttribute('aria-expanded')).toBe('false');
      await stop(true);
    });
  });

  describe('property filter', () => {
    const counter = () => ({
      ...ci('counter', 'aui-1'),
      bindables: [{ name: 'value', value: 1, type: 'number' }, { name: 'label', value: 'x', type: 'string' }],
      properties: [{ name: 'count', value: 2, type: 'number' }],
    }) as IControllerInfo;
    const rows = (root: Element) => [...root.querySelectorAll('.property-row .property-name')].map((el) => el.textContent!.trim());
    const counts = (root: Element) => [...root.querySelectorAll('.section-header')]
      .map((el) => `${el.querySelector('.section-title')!.textContent}:${el.querySelector('.section-count')?.textContent ?? ''}`);
    const type = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await settle();
    };

    it('narrows rows by name, shows n of m and hides sections without a match', async () => {
      const { appHost, stop } = await render(stubDebugHost(), counter());
      const input = appHost.querySelector<HTMLInputElement>('input[aria-label="Filter properties"]')!;
      expect(input.placeholder).toBe('Filter properties');
      expect(counts(appHost)).toContain('Bindables:2');

      await type(input, 'VAL');
      expect(rows(appHost)).toEqual(['value']);
      expect(counts(appHost)).toContain('Bindables:1 of 2');
      expect(headers(appHost)).not.toContain('Properties');
      expect(headers(appHost)).toContain('Evaluate');

      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await settle();
      expect(input.value).toBe('');
      expect(rows(appHost)).toEqual(['value', 'label', 'count']);
      await stop(true);
    });

    it('keeps a row whose shown value matches and marks the match', async () => {
      const host = stubDebugHost();
      const { appHost, stop } = await render(host, {
        ...ci('profile', 'aui-1'),
        properties: [{ name: 'name', value: 'Alice', type: 'string' }, { name: 'count', value: 3, type: 'number' }],
      } as IControllerInfo);
      expect(appHost.querySelectorAll('.property-row mark').length).toBe(0);
      const calls = () => Object.values(host).reduce((total, fn: any) => total + (fn.mock?.calls.length ?? 0), 0);
      const before = calls();
      await type(appHost.querySelector<HTMLInputElement>('input[aria-label="Filter properties"]')!, 'alic');
      expect(rows(appHost)).toEqual(['name']);
      expect([...appHost.querySelectorAll('.property-value mark')].map((el) => el.textContent)).toEqual(['Alic']);
      expect(calls()).toBe(before);
      await stop(true);
    });

    it('keeps an expanded row with only its loaded children that match', async () => {
      const user = {
        name: 'user', value: 'Object', type: 'object', canExpand: true, isExpanded: true,
        expandedValue: { properties: [{ name: 'email', value: 'a@b.c', type: 'string' }, { name: 'age', value: 4, type: 'number' }] },
      };
      const { appHost, stop } = await render(stubDebugHost(), {
        ...ci('profile', 'aui-1'),
        properties: [user, { name: 'other', value: 1, type: 'number' }],
      } as IControllerInfo);
      expect(rows(appHost)).toEqual(['user', 'email', 'age', 'other']);
      await type(appHost.querySelector<HTMLInputElement>('input[aria-label="Filter properties"]')!, 'a@b');
      expect(rows(appHost)).toEqual(['user', 'email']);
      expect(counts(appHost)).toContain('Properties:1 of 2');
      await stop(true);
    });

    it('recomputes one keystroke on 2 000 rows in under 16 ms', () => {
      const properties = Array.from({ length: 2000 }, (_, i) => i % 4 === 0
        ? { name: `obj${i}`, value: `Object {id: ${i}}`, type: 'object', canExpand: true, isExpanded: true,
          expandedValue: { properties: Array.from({ length: 5 }, (_, j) => ({ name: `child${j}`, value: `text ${i}-${j}`, type: 'string' })) } }
        : { name: `prop${i}`, value: i % 2 ? `value ${i}` : i, type: i % 2 ? 'string' : 'number' });
      const view = createView(stubDebugHost());
      view.component = { ...ci('big', 'aui-1'), properties };
      const times: number[] = [];
      for (let run = 0; run < 7; run++) {
        view.propertyFilter = `zz${run}`.slice(0, 2 + (run % 2));
        const start = performance.now();
        void view.filtered.properties.rows.length;
        times.push(performance.now() - start);
      }
      const median = times.sort((a, b) => a - b)[3];
      console.info(`filter keystroke on 2000 rows: median ${median.toFixed(2)} ms`);
      expect(median).toBeLessThan(16);
    });

    it('says when nothing matches and Clear filter brings the rows back', async () => {
      const { appHost, stop } = await render(stubDebugHost(), counter());
      const input = appHost.querySelector<HTMLInputElement>('input[aria-label="Filter properties"]')!;
      await type(input, 'foo');
      expect(appHost.textContent).toContain('No properties match "foo".');
      const clear = [...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Clear filter')!;
      clear.click();
      await settle();
      expect(rows(appHost)).toEqual(['value', 'label', 'count']);
      await stop(true);
    });

    it('resets when another component is selected but not when the same one refreshes', async () => {
      const fixture = await render(stubDebugHost(), counter());
      const input = fixture.appHost.querySelector<HTMLInputElement>('input[aria-label="Filter properties"]')!;
      await type(input, 'val');
      (fixture.component as any).component = counter();
      await settle();
      expect(input.value).toBe('val');
      (fixture.component as any).component = { ...counter(), key: 'aui-2' };
      await settle();
      expect(input.value).toBe('');
      expect(rows(fixture.appHost)).toEqual(['value', 'label', 'count']);
      await fixture.stop(true);
    });

    it('/ inside the inspector focuses the filter, but not while typing in it', async () => {
      const { appHost, stop } = await render(stubDebugHost(), counter());
      document.body.appendChild(appHost);
      const header = appHost.querySelector<HTMLElement>('.section-header')!;
      const event = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
      header.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter properties');
      const typed = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(typed);
      expect(typed.defaultPrevented).toBe(false);
      await stop(true);
    });

    it('Ctrl+F inside the inspector focuses the filter and does not bubble to the tab', async () => {
      const { appHost, stop } = await render(stubDebugHost(), counter());
      document.body.appendChild(appHost);
      const outer = mock();
      appHost.addEventListener('keydown', outer);
      const header = appHost.querySelector<HTMLElement>('.section-header')!;
      const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true });
      header.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(outer).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(appHost.querySelector('input[aria-label="Filter properties"]'));
      await stop(true);
    });
  });
});

describe('InspectorView source navigation (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const comp = (id: string, name = 'counter') => ({ ...ci(name, id), instanceId: id });

  async function render(host: ReturnType<typeof stubDebugHost>, state: { version?: number; readonly?: boolean; cached?: boolean; selectParent?: (id: string) => Promise<boolean>; surface?: string } = {}) {
    const App = class {
      component: IControllerInfo | null = comp('aui-4');
      version = state.version ?? 2;
      readonly = state.readonly ?? false;
      cached = state.cached ?? false;
      selectParent = state.selectParent ?? null;
      surface = state.surface ?? 'panel';
    };
    const fixture = createFixture(
      '<inspector-view component.bind="component" aurelia-version.bind="version" readonly.bind="readonly" cached.bind="cached" select-parent.bind="selectParent" surface.bind="surface"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    await settle();
    const reveal = fixture.appHost.querySelector<HTMLButtonElement>('.header-actions button[aria-keyshortcuts="Alt+E"]')!;
    const open = fixture.appHost.querySelector<HTMLButtonElement>('.header-actions button[aria-keyshortcuts="Alt+O"]')!;
    return Object.assign(fixture, { reveal, open, app: fixture.component as InstanceType<typeof App> });
  }

  const navHost = (overrides: Record<string, any> = {}) =>
    stubDebugHost({ highlight: mock().mockResolvedValue(true), openInSources: mock().mockResolvedValue(true), revealInElements: mock().mockResolvedValue(true), ...overrides });
  const altKey = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code, altKey: true, bubbles: true, cancelable: true }));

  it('labels both actions with titles and shortcuts', async () => {
    const { reveal, open, stop } = await render(navHost());
    expect([reveal.title, reveal.getAttribute('aria-label')]).toEqual(['Reveal the host element in the Elements panel (Alt+E)', 'Reveal in Elements']);
    expect([open.title, open.getAttribute('aria-label')]).toEqual(['Open the component class in Sources (Alt+O)', 'Open in Sources']);
    await stop(true);
  });

  it('clears the highlight, then reveals or opens by id', async () => {
    const host = navHost();
    const { reveal, open, stop } = await render(host);
    reveal.click();
    await settle();
    open.click();
    await settle();
    expect(host.highlight).toHaveBeenCalledWith(null);
    expect(host.highlight.mock.invocationCallOrder[0]).toBeLessThan(host.revealInElements.mock.invocationCallOrder[0]);
    expect(host.revealInElements).toHaveBeenCalledWith('aui-4');
    expect(host.openInSources).toHaveBeenCalledWith('aui-4');
    await stop(true);
  });

  it('sends one eval while in flight and marks the button aria-disabled', async () => {
    let finish!: (value: boolean) => void;
    const host = navHost({ revealInElements: mock(() => new Promise<boolean>((resolve) => (finish = resolve))) });
    const { reveal, stop } = await render(host);
    reveal.click();
    await tasksSettled();
    expect(reveal.getAttribute('aria-disabled')).toBe('true');
    reveal.click();
    expect(host.revealInElements).toHaveBeenCalledTimes(1);
    finish(true);
    await settle();
    expect(reveal.getAttribute('aria-disabled')).toBeNull();
    await stop(true);
  });

  it('shows an inline error for false or a hook error and clears it on the next selection', async () => {
    const host = navHost({ openInSources: mock().mockResolvedValue(false), revealInElements: mock().mockResolvedValue({ error: 'boom' }) });
    const { appHost, open, reveal, app, stop } = await render(host);
    open.click();
    await settle();
    const notice = () => appHost.querySelector('.notice-error[role="alert"]');
    expect(notice()!.textContent).toContain('Could not open the component class in Sources. Reload the page with DevTools open and try again.');
    const why = notice()!.querySelector('a')!;
    expect([why.textContent!.trim(), why.getAttribute('href'), why.getAttribute('target')]).toEqual(['Why?', 'https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html', '_blank']);
    reveal.click();
    await settle();
    expect(notice()!.textContent).toContain('Could not reveal the component in Elements: boom');
    app.component = comp('aui-5', 'user-card');
    await settle();
    expect(notice()).toBeNull();
    await stop(true);
  });

  it('offers Select parent when the component is gone, and says when the parent is gone too', async () => {
    const selectParent = mock().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const host = navHost({ revealInElements: mock().mockResolvedValue(false), scrollIntoView: mock().mockResolvedValue({ error: 'gone' }) });
    const { appHost, reveal, stop } = await render(host, { selectParent });
    const notice = () => appHost.querySelector('.notice-error[role="alert"]');
    const selectButton = () => [...notice()!.querySelectorAll('button')].find((el) => el.textContent!.trim() === 'Select parent');
    reveal.click();
    await settle();
    expect(notice()!.textContent).toContain('This component is no longer on the page.');
    selectButton()!.click();
    await settle();
    expect(selectParent).toHaveBeenCalledWith('aui-4');
    expect(notice()).toBeNull();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    [...appHost.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((el) => el.textContent!.trim() === 'Scroll into view')!.click();
    await settle();
    expect(notice()!.textContent).toContain('This component is no longer on the page.');
    selectButton()!.click();
    await settle();
    expect(notice()!.textContent).toContain('Its parent is no longer on the page either. Select a component on the page.');
    expect(selectButton()).toBeUndefined();
    await stop(true);
  });

  it('says only that the component is gone without a parent callback', async () => {
    const { appHost, reveal, stop } = await render(navHost({ revealInElements: mock().mockResolvedValue(false) }));
    reveal.click();
    await settle();
    expect(appHost.querySelector('.notice-error[role="alert"]')!.textContent).toContain('This component is no longer on the page.');
    expect(appHost.querySelector('.notice-error[role="alert"] button')).toBeNull();
    await stop(true);
  });

  it('scrolls the component into view from the menu, also on Aurelia 1, and reports a failure', async () => {
    const host = navHost({ scrollIntoView: mock().mockResolvedValueOnce(true).mockResolvedValueOnce(false) });
    const { appHost, stop } = await render(host, { version: 1 });
    const scroll = async () => {
      appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
      await tasksSettled();
      const item = [...appHost.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((el) => el.textContent!.trim() === 'Scroll into view')!;
      expect(item.getAttribute('aria-disabled')).toBeNull();
      item.click();
      await settle();
    };
    await scroll();
    expect(host.scrollIntoView).toHaveBeenCalledWith('aui-4');
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(appHost.querySelector('.notice-error[role="alert"]')).toBeNull();
    await scroll();
    expect(appHost.querySelector('.notice-error[role="alert"]')!.textContent).toContain('This component has nothing rendered to scroll to.');
    await stop(true);
  });

  async function headerAndMenu(appHost: Element): Promise<{ header: string[]; menu: string[] }> {
    const header = [...appHost.querySelectorAll('.header-actions button')].map((b) => b.getAttribute('aria-label')!);
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    const menu = [...appHost.querySelectorAll('[role="menuitem"].narrow-only')].map((el) => el.textContent!.trim());
    return { header, menu };
  }

  it('the panel keeps Elements, Sources and Editor in the header and the narrow menu', async () => {
    const { appHost, stop } = await render(navHost());
    expect(await headerAndMenu(appHost)).toEqual({
      header: ['Reveal in Elements', 'Open in Sources', 'Open in editor'],
      menu: ['Reveal in Elements', 'Open in Sources', 'Open in editor'],
    });
    await stop(true);
  });

  it('the Elements pane offers no Reveal in Elements, and Alt+E does nothing there', async () => {
    const host = navHost();
    const { appHost, stop } = await render(host, { surface: 'elements' });
    expect(await headerAndMenu(appHost)).toEqual({
      header: ['Open in Sources', 'Open in editor'],
      menu: ['Open in Sources', 'Open in editor'],
    });
    altKey('KeyE');
    await settle();
    expect(host.revealInElements).not.toHaveBeenCalled();
    altKey('KeyO');
    await settle();
    expect(host.openInSources).toHaveBeenCalledWith('aui-4');
    await stop(true);
  });

  it('the Sources pane offers no Open in Sources, and Alt+O does nothing there', async () => {
    const host = navHost();
    const { appHost, stop } = await render(host, { surface: 'sources' });
    expect(await headerAndMenu(appHost)).toEqual({
      header: ['Reveal in Elements', 'Open in editor'],
      menu: ['Reveal in Elements', 'Open in editor'],
    });
    altKey('KeyO');
    await settle();
    expect(host.openInSources).not.toHaveBeenCalled();
    altKey('KeyE');
    await settle();
    expect(host.revealInElements).toHaveBeenCalledWith('aui-4');
    await stop(true);
  });

  it('shows Sources and Editor for an Aurelia 1 class and handles Alt+O', async () => {
    const host = navHost();
    const { appHost, reveal, stop } = await render(host, { version: 1 });
    expect([...appHost.querySelectorAll('.header-actions button')].map((b) => b.textContent!.trim())).toEqual(['Elements', 'Sources', 'Editor']);
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent!.trim());
    expect(items).toEqual(expect.arrayContaining(['Open in Sources', 'Open in editor']));
    expect(reveal.getAttribute('aria-disabled')).toBeNull();
    altKey('KeyO');
    await settle();
    expect(host.openInSources).toHaveBeenCalledWith('aui-4');
    altKey('KeyE');
    await settle();
    expect(host.revealInElements).toHaveBeenCalledWith('aui-4');
    await stop(true);
  });

  it('Alt+E, Alt+O and Alt+S do nothing and keep the typed character while a text field has the focus', async () => {
    const host = navHost();
    const { stop } = await render(host);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const events = ['KeyE', 'KeyO', 'KeyS'].map((code) => new KeyboardEvent('keydown', { code, altKey: true, bubbles: true, cancelable: true }));
    for (const event of events) input.dispatchEvent(event);
    await settle();
    expect(events.map((e) => e.defaultPrevented)).toEqual([false, false, false]);
    expect(host.revealInElements).not.toHaveBeenCalled();
    expect(host.openInSources).not.toHaveBeenCalled();
    input.remove();
    altKey('KeyE');
    await settle();
    expect(host.revealInElements).toHaveBeenCalledWith('aui-4');
    await stop(true);
  });

  it('hides Sources and Editor when the hook does not report the class', async () => {
    const host = navHost({ getDefinition: mock().mockResolvedValue({ name: 'counter', aliases: null, containerless: false, shadow: 'none', hasSlots: null, capture: null, dependencies: null, watches: null, hasType: false }) });
    const { appHost, stop } = await render(host);
    expect(appHost.querySelector('.header-actions button[aria-keyshortcuts="Alt+O"]')).toBeNull();
    expect(appHost.querySelector('.header-actions button[aria-keyshortcuts="Alt+Shift+O"]')).toBeNull();
    altKey('KeyO');
    await settle();
    expect(host.openInSources).not.toHaveBeenCalled();
    await stop(true);
  });

  it('Read-only cached component: no Reveal in Elements, no edit control, Open in Sources still opens the class', async () => {
    const host = navHost();
    const { appHost, reveal, open, stop } = await render(host, { readonly: true, cached: true });
    expect(reveal).toBeNull();
    expect(appHost.querySelectorAll('[role="menuitem"][aria-keyshortcuts="Alt+E"]').length).toBe(0);
    expect(appHost.querySelectorAll('.prop-edit, button[aria-label^="Edit"], button[aria-label^="Delete"], button[aria-label^="Add item"]').length).toBe(0);
    altKey('KeyE');
    await settle();
    expect(host.revealInElements).not.toHaveBeenCalled();
    expect(open.getAttribute('aria-disabled')).toBeNull();
    expect(open.title).toBe('Open the component class in Sources (Alt+O)');
    await stop(true);
  });

  it('makes both actions unavailable for a detached component', async () => {
    const host = navHost();
    const { appHost, reveal, open, stop } = await render(host, { readonly: true });
    expect(reveal.getAttribute('aria-disabled')).toBe('true');
    expect(open.getAttribute('aria-disabled')).toBe('true');
    reveal.click();
    altKey('KeyE');
    await settle();
    expect(host.revealInElements).not.toHaveBeenCalled();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    const scroll = [...appHost.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((el) => el.textContent!.trim() === 'Scroll into view')!;
    expect(scroll.getAttribute('aria-disabled')).toBe('true');
    await stop(true);
  });

  it('lists both actions as menu items in the narrow overflow and closes it with Escape', async () => {
    const { appHost, stop } = await render(navHost());
    const more = appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!;
    more.click();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('[role="menu"] [role="menuitem"]')].map((el) => el.textContent!.trim());
    expect(items).toEqual(expect.arrayContaining(['Reveal in Elements', 'Open in Sources']));
    appHost.querySelector('[role="menu"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tasksSettled();
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(more);
    await stop(true);
  });
});

describe('InspectorView open in editor (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };

  beforeEach(() => localStorage.clear());

  async function render(openInEditor: ReturnType<typeof mock>, state: { version?: number; root?: string } = {}) {
    if (state.root !== undefined) localStorage.setItem('au-devtools.editor', JSON.stringify({ root: state.root, preset: 'jetbrains', template: '' }));
    const host = stubDebugHost({ openInEditor, highlight: mock().mockResolvedValue(true), openFileInEditor: mock().mockResolvedValue({ ok: true, message: 'Opened src/p1/user-card.ts:1 in JetBrains IDEs' }) });
    const App = class {
      component: IControllerInfo | null = { ...ci('user-card', 'aui-4'), instanceId: 'aui-4' };
      nodeType = 'custom-element';
      version = state.version ?? 2;
    };
    const container = DI.createContainer();
    container.register(Registration.instance(SidebarDebugHost, host));
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    const fixture = createFixture(
      '<inspector-view component.bind="component" aurelia-version.bind="version"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IEditorOpener, container.get(IEditorOpener))]
    );
    await fixture.startPromise;
    await settle();
    fixture.appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    const item = [...fixture.appHost.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((el) => el.textContent!.trim() === 'Open in editor')!;
    return Object.assign(fixture, { item, host });
  }

  it('offers one button per same-named file, at most 5, and opens the chosen one', async () => {
    const choices = Array.from({ length: 7 }, (_, i) => ({ path: `src/p${i}/user-card.ts`, absolute: `C:/app/src/p${i}/user-card.ts` }));
    const openInEditor = mock().mockResolvedValue({ ok: false, message: 'Several files are named user-card. Pick one:', choices });
    const { appHost, item, host, stop } = await render(openInEditor, { root: 'C:/app' });
    item.click();
    await settle();
    const notice = () => appHost.querySelector('.notice-error[role="alert"]');
    expect(notice()!.textContent).toContain('Several files are named user-card. Pick one:');
    const buttons = [...notice()!.querySelectorAll<HTMLButtonElement>('.nav-choices button')];
    expect(buttons.map((el) => [el.textContent!.trim(), el.getAttribute('aria-label')])).toEqual(choices.slice(0, 5).map((c) => [c.path, `Open ${c.path} in editor`]));
    expect(notice()!.textContent).toContain('and 2 more. Turn on source maps so the exact file can be found.');
    buttons[1].click();
    await settle();
    expect(host.openFileInEditor).toHaveBeenCalledWith(choices[1], { root: 'C:/app', preset: 'jetbrains', template: '' });
    expect(notice()).toBeNull();
    await stop(true);
  });

  it('shows the outcome when a chosen file does not open', async () => {
    const choices = [{ path: 'src/a/user-card.ts', absolute: 'C:/app/src/a/user-card.ts' }, { path: 'src/b/user-card.ts', absolute: 'C:/app/src/b/user-card.ts' }];
    const { appHost, item, host, stop } = await render(mock().mockResolvedValue({ ok: false, message: 'Several files are named user-card. Pick one:', choices }), { root: 'C:/app' });
    host.openFileInEditor.mockResolvedValue({ ok: false, message: 'Could not open src/b/user-card.ts:1' });
    item.click();
    await settle();
    expect(appHost.textContent).not.toContain('more. Turn on source maps');
    appHost.querySelectorAll<HTMLButtonElement>('.nav-choices button')[1].click();
    await settle();
    const notice = appHost.querySelector('.notice-error[role="alert"]')!;
    expect(notice.textContent).toContain('Could not open the component class in your editor: Could not open src/b/user-card.ts:1');
    expect(notice.querySelector('.nav-choices')).toBeNull();
    await stop(true);
  });

  it('opens Settings at the project root field without a project root', async () => {
    const openInEditor = mock();
    const { item, container, stop } = await render(openInEditor);
    const openSettings = mock();
    container.get(IEditorOpener).openSettings = openSettings;
    expect(item.getAttribute('aria-disabled')).toBeNull();
    expect(item.title).toBe('Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.');
    item.click();
    await settle();
    expect(openInEditor).not.toHaveBeenCalled();
    expect(openSettings.mock.calls).toEqual([['editor-root']]);
    await stop(true);
  });

  it('is offered on Aurelia 1', async () => {
    const { item, stop } = await render(mock(), { version: 1, root: 'C:/app' });
    expect(item.getAttribute('aria-disabled')).toBeNull();
    await stop(true);
  });

  it('opens the component class by id and name, and shows a failure inline', async () => {
    const openInEditor = mock().mockResolvedValue({ ok: false, message: "Could not find this code in the page's scripts." });
    const { appHost, item, stop } = await render(openInEditor, { root: 'C:/app' });
    expect(item.getAttribute('aria-disabled')).toBeNull();
    expect(item.title).toBe('Open the component class in JetBrains IDEs (Alt+Shift+O)');
    item.click();
    await settle();
    expect(openInEditor).toHaveBeenCalledWith({ kind: 'component', id: 'aui-4', componentName: 'user-card' }, { root: 'C:/app', preset: 'jetbrains', template: '' });
    expect(appHost.querySelector('.notice-error[role="alert"]')!.textContent).toContain("Could not find this code in the page's scripts.");
    await stop(true);
  });
});

describe('InspectorView header editor icon and Alt+Shift+O (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const altShiftO = () => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'O', altKey: true, shiftKey: true, bubbles: true, cancelable: true }));

  beforeEach(() => localStorage.clear());

  async function render(state: { version?: number } = {}) {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const openInEditor = mock().mockResolvedValue({ ok: true, message: 'Opened' });
    const host = stubDebugHost({ openInEditor, openInSources: mock().mockResolvedValue(true), highlight: mock().mockResolvedValue(true) });
    const App = class {
      component: IControllerInfo | null = { ...ci('user-card', 'aui-4'), instanceId: 'aui-4' };
      version = state.version ?? 2;
    };
    const container = DI.createContainer();
    container.register(Registration.instance(SidebarDebugHost, host));
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    const fixture = createFixture(
      '<inspector-view component.bind="component" aurelia-version.bind="version"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IEditorOpener, container.get(IEditorOpener))]
    );
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    await settle();
    const editor = fixture.appHost.querySelector<HTMLButtonElement>('.header-actions button[aria-keyshortcuts="Alt+Shift+O"]')!;
    return Object.assign(fixture, { editor, host });
  }

  it('shows Open in editor right after Open in Sources and opens the class', async () => {
    const { appHost, editor, host, stop } = await render();
    const labels = [...appHost.querySelectorAll('.header-actions button')].map((el) => el.getAttribute('aria-label'));
    expect(labels.indexOf('Open in editor')).toBe(labels.indexOf('Open in Sources') + 1);
    expect([editor.title, editor.getAttribute('aria-label'), editor.getAttribute('aria-disabled')]).toEqual(['Open the component class in JetBrains IDEs (Alt+Shift+O)', 'Open in editor', null]);
    editor.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'component', id: 'aui-4', componentName: 'user-card' });
    await stop(true);
  });

  it('shows a failure in its own line only', async () => {
    const { appHost, container, editor, host, stop } = await render();
    host.openInEditor.mockResolvedValue({ ok: false, file: 'user-card.ts', message: 'Your editor did not answer.' });
    editor.click();
    await settle();
    expect(appHost.querySelector('.notice-error')!.textContent).toContain('Could not open the component class in your editor: Your editor did not answer.');
    expect(container.get(IEditorOpener).note).toBeNull();
    await stop(true);
  });

  it('shows a hand-over without an answer under the header for a few seconds', async () => {
    const { appHost, container, editor, host, stop } = await render();
    const sent = 'Sent src/user-card.ts:2 to your JetBrains IDE. If nothing opens, check that it is installed. The path is copied.';
    host.openInEditor.mockResolvedValue({ ok: true, message: sent });
    jest.useFakeTimers();
    try {
      editor.click();
      await new Promise((r) => process.nextTick(r));
      await tasksSettled();
      expect(appHost.querySelector('.nav-info')?.textContent?.trim()).toBe(sent);
      expect(container.get(IEditorOpener).note).toBeNull();
      expect(appHost.querySelector('.notice-error')).toBeNull();
      jest.advanceTimersByTime(HAND_OVER_MS);
      await tasksSettled();
      expect(appHost.querySelector('.nav-info')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
    host.openInEditor.mockResolvedValue({ ok: true, message: 'Opened src/user-card.ts:2 in WebStorm' });
    editor.click();
    await settle();
    expect(appHost.querySelector('.nav-info')).toBeNull();
    await stop(true);
  });

  it('is rendered on Aurelia 1 and runs on Alt+Shift+O', async () => {
    const { editor, host, stop } = await render({ version: 1 });
    expect(editor.getAttribute('aria-label')).toBe('Open in editor');
    altShiftO();
    await settle();
    expect(host.openInEditor).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('runs on Alt+Shift+O outside a text field and not in the property filter', async () => {
    const { appHost, host, stop } = await render();
    appHost.querySelector<HTMLInputElement>('input[aria-label="Filter properties"]')!.focus();
    altShiftO();
    await settle();
    expect(host.openInEditor).not.toHaveBeenCalled();
    expect(host.openInSources).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement).blur();
    altShiftO();
    await settle();
    expect(host.openInEditor).toHaveBeenCalledTimes(1);
    expect(host.openInSources).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows each menu item\'s shortcut', async () => {
    const { appHost, stop } = await render();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    const shortcuts = Object.fromEntries([...appHost.querySelectorAll('[role="menuitem"]')].map((el) => [el.textContent!.trim(), el.getAttribute('aria-keyshortcuts')]));
    expect(shortcuts).toMatchObject({ 'Reveal in Elements': 'Alt+E', 'Open in Sources': 'Alt+O', 'Open in editor': 'Alt+Shift+O' });
    await stop(true);
  });
});

describe('InspectorView lifecycle hook navigation (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const hooks = { version: 2, hooks: [{ name: 'binding', implemented: true, isAsync: false }, { name: 'attached', implemented: false, isAsync: false }] };

  async function render(overrides: Record<string, any> = {}, state: { version?: number; root?: string } = {}) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, lifecycle: true }));
    if (state.root !== undefined) localStorage.setItem('au-devtools.editor', JSON.stringify({ root: state.root, preset: 'jetbrains', template: '' }));
    const host = stubDebugHost({
      getLifecycleHooks: mock().mockResolvedValue(hooks),
      openLifecycleHook: mock().mockResolvedValue(true),
      openInEditor: mock().mockResolvedValue({ ok: true, message: 'Opened' }),
      viteBase: mock().mockResolvedValue(null),
      highlight: mock().mockResolvedValue(true),
      ...overrides,
    });
    const App = class {
      component: IControllerInfo | null = { ...ci('broken-widget', 'aui-4'), instanceId: 'aui-4' };
      version = state.version ?? 2;
    };
    const container = DI.createContainer();
    container.register(Registration.instance(SidebarDebugHost, host));
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    const fixture = createFixture(
      '<inspector-view component.bind="component" aurelia-version.bind="version"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IEditorOpener, container.get(IEditorOpener))]
    );
    await fixture.startPromise;
    await settle();
    const row = (name: string) => [...fixture.appHost.querySelectorAll('.hook-row')].find((el) => el.querySelector('.hook-name')!.textContent!.trim() === name)!;
    const button = (label: string) => fixture.appHost.querySelector<HTMLButtonElement>(`.hook-row button[aria-label="${label}"]`);
    return Object.assign(fixture, { row, button, host });
  }

  it('lists only implemented hooks with both buttons, labels and titles', async () => {
    const { appHost, row, button, stop } = await render({}, { root: 'C:/app' });
    expect([...appHost.querySelectorAll('.hook-row .hook-name')].map((el) => el.textContent!.trim())).toEqual(['binding']);
    expect(appHost.querySelector('[data-section="lifecycle"] .section-count')!.textContent!.trim()).toBe('1');
    expect(row('binding').querySelectorAll('button')).toHaveLength(2);
    expect(button('Open binding in Sources')!.title).toBe('Open broken-widget.binding() in Sources');
    expect([button('Open binding in editor')!.title, button('Open binding in editor')!.getAttribute('aria-disabled')]).toEqual(['Open broken-widget.binding() in JetBrains IDEs', null]);
    await stop(true);
  });

  it('lists router hooks after the lifecycle hooks, marked (router)', async () => {
    const routed = { version: 2, hooks: [{ name: 'binding', implemented: true, isAsync: false }, { name: 'loading', implemented: true, isAsync: true, router: true }] };
    const { appHost, row, button, host, stop } = await render({ getLifecycleHooks: mock().mockResolvedValue(routed) });
    expect([...appHost.querySelectorAll('.hook-row')].map((el) => el.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['binding', 'loading (router) async']);
    expect(row('binding').querySelector('.hook-router')).toBeNull();
    expect(appHost.querySelector('[data-section="lifecycle"] .section-count')!.textContent!.trim()).toBe('2');
    expect(button('Open router hook loading in Sources')!.title).toBe('Open broken-widget.loading() in Sources');
    button('Open router hook loading in Sources')!.click();
    await settle();
    expect(host.openLifecycleHook).toHaveBeenCalledWith('aui-4', 'loading');
    await stop(true);
  });

  it('lists the hook classes one step in under their hook, with open actions at the right end', async () => {
    const classed = { version: 2, hooks: [
      { name: 'binding', implemented: true, isAsync: false, classes: [{ name: 'AuditHooks', index: 0 }] },
      { name: 'attached', implemented: false, isAsync: false },
      { name: 'loading', implemented: false, isAsync: false, router: true, classes: [{ name: 'AuditHooks', index: 0 }, { name: 'TraceHooks', index: 1 }] },
    ] };
    const { appHost, row, host, stop } = await render({ getLifecycleHooks: mock().mockResolvedValue(classed) }, { root: 'C:/app' });
    expect(appHost.querySelector('[data-section="lifecycle"] .section-count')!.textContent!.trim()).toBe('2');
    expect([...appHost.querySelectorAll('.hook-row')].map((el) => el.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['binding', 'loading (router)']);
    expect(row('loading').querySelectorAll('button')).toHaveLength(0);
    const subRows = [...appHost.querySelectorAll('.hook-class-row')];
    expect(subRows.map((el) => el.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['also runs AuditHooks.binding()', 'runs AuditHooks.loading()', 'runs TraceHooks.loading()']);
    expect(subRows.map((el) => el.previousElementSibling?.className.split(' ')[0])).toEqual(['hook-row', 'hook-row', 'hook-class-row']);
    expect(subRows.map((el) => [...el.querySelectorAll('.open-actions button')].map((b) => b.getAttribute('aria-label')))).toEqual([
      ['Open AuditHooks.binding() in Sources', 'Open AuditHooks.binding() in editor'],
      ['Open AuditHooks.loading() in Sources', 'Open AuditHooks.loading() in editor'],
      ['Open TraceHooks.loading() in Sources', 'Open TraceHooks.loading() in editor'],
    ]);
    expect(subRows[2].querySelector<HTMLButtonElement>('.open-actions button')!.title).toBe('Open TraceHooks.loading() in Sources');
    subRows[2].querySelector<HTMLButtonElement>('button[aria-label="Open TraceHooks.loading() in Sources"]')!.click();
    await settle();
    expect(host.openLifecycleHook).toHaveBeenCalledWith('aui-4', 'loading', 1);
    subRows[2].querySelector<HTMLButtonElement>('button[aria-label="Open TraceHooks.loading() in editor"]')!.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'lifecycle', id: 'aui-4', hook: 'loading', classIndex: 1 });
    await stop(true);
  });

  it('names the hook class when its source cannot be opened', async () => {
    const classed = { version: 2, hooks: [{ name: 'binding', implemented: false, isAsync: false, classes: [{ name: 'AuditHooks', index: 0 }] }] };
    const { appHost, stop } = await render({ getLifecycleHooks: mock().mockResolvedValue(classed), openLifecycleHook: mock().mockResolvedValue({ error: 'Hook class not found' }) });
    appHost.querySelector<HTMLButtonElement>('.hook-class-row button[aria-label="Open AuditHooks.binding() in Sources"]')!.click();
    await settle();
    expect(appHost.querySelector('.hook-error')!.textContent!.trim()).toBe('Could not open AuditHooks.binding() in Sources: Hook class not found');
    await stop(true);
  });

  it('says when the component implements no hooks', async () => {
    const { appHost, stop } = await render({ getLifecycleHooks: mock().mockResolvedValue({ version: 2, hooks: [{ name: 'attached', implemented: false, isAsync: false }] }) });
    expect(appHost.querySelector('[data-section="lifecycle"]')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Lifecycle hooks');
    expect(appHost.querySelectorAll('.hook-row')).toHaveLength(0);
    expect(appHost.textContent).toContain('This component implements no lifecycle hooks.');
    expect(appHost.querySelector('[data-section="lifecycle"] .section-count')).toBeNull();
    await stop(true);
  });

  it('opens the hook in Sources and in the editor by id and name', async () => {
    const { button, host, stop } = await render({}, { root: 'C:/app' });
    button('Open binding in Sources')!.click();
    await settle();
    expect(host.openLifecycleHook).toHaveBeenCalledWith('aui-4', 'binding');
    button('Open binding in editor')!.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'lifecycle', id: 'aui-4', hook: 'binding', componentName: 'broken-widget' });
    await stop(true);
  });

  it('works on Aurelia 1, where the class itself cannot be opened', async () => {
    const { button, host, stop } = await render({}, { version: 1, root: 'C:/app' });
    expect(button('Open binding in editor')!.getAttribute('aria-disabled')).toBeNull();
    button('Open binding in Sources')!.click();
    await settle();
    expect(host.openLifecycleHook).toHaveBeenCalledWith('aui-4', 'binding');
    await stop(true);
  });

  it('names the missing editor setting in the title and opens Settings instead', async () => {
    const { button, container, host, stop } = await render();
    const openSettings = mock();
    container.get(IEditorOpener).openSettings = openSettings;
    expect(button('Open binding in editor')!.title).toBe('Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.');
    button('Open binding in editor')!.click();
    await settle();
    expect(host.openInEditor).not.toHaveBeenCalled();
    expect(openSettings.mock.calls).toEqual([['editor-root']]);
    await stop(true);
  });

  it('shows an alert in the section when the hook does not open', async () => {
    const { appHost, button, stop } = await render({ openLifecycleHook: mock().mockResolvedValueOnce(false).mockResolvedValueOnce({ error: 'Hook not implemented' }) }, { root: 'C:/app' });
    const alert = () => appHost.querySelector('.hook-error[role="alert"]');
    expect(alert()).toBeNull();
    button('Open binding in Sources')!.click();
    await settle();
    expect(alert()!.textContent!.trim()).toBe('Could not open binding in Sources. Reload the page with DevTools open and try again.');
    button('Open binding in Sources')!.click();
    await settle();
    expect(alert()!.textContent!.trim()).toBe('Could not open binding in Sources: Hook not implemented');
    await stop(true);
  });

  it('shows an editor failure in the section', async () => {
    const { appHost, button, stop } = await render({ openInEditor: mock().mockResolvedValue({ ok: false, message: 'Not found.' }) }, { root: 'C:/app' });
    button('Open binding in editor')!.click();
    await settle();
    expect(appHost.querySelector('.hook-error[role="alert"]')!.textContent!.trim()).toBe('Could not open binding in your editor: Not found.');
    await stop(true);
  });
});

describe('InspectorView services links (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const di = {
    version: 2,
    dependencies: [{ name: 'AuthService', key: 'AuthService', type: 'service', containerDepth: 1, containerInfo: null, instanceName: 'AuthService' }],
    containerHierarchy: null,
    availableServices: [
      { name: 'AuthService', key: 'AuthService', type: 'service', isFromAncestor: true, lifetime: 'singleton', origin: 'app', instantiated: false },
      { name: 'IEventAggregator', key: 'IEventAggregator', type: 'interface', isFromAncestor: true, lifetime: 'singleton', origin: 'framework', instantiated: true },
      { name: 'ApiClient', key: 'ApiClient', type: 'service', isFromAncestor: true, lifetime: 'transient', origin: 'app', instantiated: null },
      { name: 'Qz', key: 'Qz', type: 'service', isFromAncestor: true, lifetime: 'singleton', origin: 'app', instantiated: false, minified: true },
    ],
  };

  async function render(showContainer: ((id: string, name: string) => void) | null, showRegistration: ((id: string, name: string, key: string) => void) | null = null, version: 1 | 2 = 2, snapshot: unknown = di) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, dependencies: true }));
    const App = class {
      component = { ...ci('app', 'aui-1'), instanceId: 'aui-1' };
      show = showContainer;
      showRegistration = showRegistration;
      hidden = false;
      version = version;
    };
    const host = stubDebugHost({ getEnhancedDISnapshot: mock().mockResolvedValue(snapshot) });
    const fixture = createFixture(
      '<div hidden.bind="hidden"><inspector-view component.bind="component" aurelia-version.bind="version" show-container.bind="show" show-registration.bind="showRegistration"></inspector-view></div>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    await settle();
    return fixture;
  }

  const openMenu = async (root: Element) => {
    root.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    return [...root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  };

  it('lists no available services and has no footer Show in Services', async () => {
    const { appHost, stop } = await render(mock(), mock());
    expect(appHost.textContent).not.toContain('Available services');
    expect(appHost.querySelectorAll('.service-row')).toHaveLength(0);
    expect([...appHost.querySelectorAll('.section-body .text-btn')].some((b) => b.textContent?.trim() === 'Show in Services')).toBe(false);
    await stop(true);
  });

  it('has no Show in Services without a host action (sidebar)', async () => {
    const { appHost, stop } = await render(null);
    expect((await openMenu(appHost)).map((el) => el.textContent!.trim())).not.toContain('Show in Services');
    expect([...appHost.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Show in Services')).toBe(false);
    await stop(true);
  });

  it('offers Show in Services (Alt+S) as the last More actions item in the panel', async () => {
    const show = mock();
    const { appHost, stop } = await render(show);
    const items = await openMenu(appHost);
    const item = items.at(-1)!;
    expect([item.textContent!.trim(), item.getAttribute('aria-keyshortcuts')]).toEqual(['Show in Services', 'Alt+S']);
    item.click();
    expect(show.mock.calls).toEqual([['aui-1', 'app']]);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', altKey: true, bubbles: true, cancelable: true }));
    expect(show).toHaveBeenCalledTimes(2);
    await stop(true);
  });

  it('Name link calls Show in Services', async () => {
    const snapshot = { ...di, dependencies: [{ name: 'NewInstance.of(ScopedCounter)', registrationName: 'ScopedCounter', key: 'ScopedCounter', type: 'service', containerDepth: 0, containerInfo: null, instanceName: null }] };
    const showRegistration = mock();
    const { appHost, stop } = await render(mock(), showRegistration, 2, snapshot);
    const row = appHost.querySelector('.dep-row')!;
    const controls = [...row.querySelectorAll('button, a, [tabindex]')];
    expect(controls.map((el) => [el.textContent!.trim(), el.getAttribute('aria-label'), el.getAttribute('title')])).toEqual([['NewInstance.of(ScopedCounter)', 'Show NewInstance.of(ScopedCounter) in Services', 'Show NewInstance.of(ScopedCounter) in Services']]);
    expect(appHost.querySelectorAll('.dep-show')).toHaveLength(0);
    (controls[0] as HTMLButtonElement).click();
    expect(showRegistration.mock.calls).toEqual([['aui-1', 'app', 'ScopedCounter', false]]);
    await stop(true);
  });

  it('shows a service found in a field under Injected services with its field, Services link and owner', async () => {
    const snapshot = { ...di, dependencies: [], held: [{ field: 'ea', keys: ['IEventAggregator'], ownerName: 'Root container', isRoot: true, lifetime: 'singleton' }] };
    const showRegistration = mock();
    const { appHost, stop } = await render(mock(), showRegistration, 2, snapshot);
    const section = appHost.querySelector('[data-section="dependencies"]')!.closest('section')!;
    expect(section.querySelector('.section-count')!.textContent!.trim()).toBe('1');
    expect(section.querySelector('.group-title')!.textContent!.trim()).toBe('Injected services');
    const row = section.querySelector('.dep-row')!;
    expect(row.querySelector('.dep-field')!.textContent!.trim()).toBe('ea');
    expect(row.querySelector('.dep-kind')!.textContent!.trim()).toBe('interface');
    expect(row.textContent!.replace(/\s+/g, ' ').trim()).toBe('ea IEventAggregator interface · singleton · Root container');
    expect(section.querySelectorAll('.dep-from, .dep-preview')).toHaveLength(0);
    row.querySelector<HTMLButtonElement>('button[aria-label="Show IEventAggregator in Services"]')!.click();
    expect(showRegistration.mock.calls).toEqual([['aui-1', 'app', 'IEventAggregator', true]]);
    await stop(true);
  });

  it('looks the registration up from the container the row says it comes from', async () => {
    const snapshot = { ...di, dependencies: [{ name: 'ScopedCounter', registrationName: 'ScopedCounter', key: 'ScopedCounter', type: 'service', containerDepth: 0, containerInfo: null, instanceName: null, answeredBy: { ownerName: 'Root container', ownerId: 'aui-0', isRoot: true, lifetime: 'singleton' } }] };
    const showRegistration = mock();
    const { appHost, stop } = await render(mock(), showRegistration, 2, snapshot);
    appHost.querySelector<HTMLButtonElement>('button[aria-label="Show ScopedCounter in Services"]')!.click();
    expect(showRegistration.mock.calls).toEqual([['aui-0', 'app', 'ScopedCounter', false]]);
    await stop(true);
  });

  it('Pane has no button', async () => {
    const { appHost, stop } = await render(null);
    const row = appHost.querySelector('.dep-row')!;
    expect(row.querySelector('.dep-name')!.tagName).toBe('SPAN');
    expect(row.querySelectorAll('button')).toHaveLength(0);
    expect(appHost.querySelector('[aria-label="Show AuthService in Services"]')).toBeNull();
    await stop(true);
  });

  it('shows the instance name as the link when there is one', async () => {
    const showRegistration = mock();
    const { appHost, stop } = await render(mock(), showRegistration);
    const link = appHost.querySelector<HTMLButtonElement>('.dep-row button[aria-label="Show AuthService in Services"]')!;
    expect([link.textContent!.trim(), link.classList.contains('dep-name')]).toEqual(['AuthService', true]);
    link.click();
    expect(showRegistration.mock.calls).toEqual([['aui-1', 'app', 'AuthService', false]]);
    await stop(true);
  });

  it('lists Aurelia 1 dependencies and offers Show in Services and Alt+S there too', async () => {
    const v1Snapshot = {
      version: 1,
      dependencies: [
        { name: 'EventAggregator', key: 'EventAggregator', type: 'service', containerDepth: 1, containerInfo: null, instanceName: 'EventAggregator' },
        { name: 'NewInstance.of(ScopedCounter)', registrationName: 'ScopedCounter', key: 'ScopedCounter', type: 'service', containerDepth: 0, containerInfo: null, instanceName: null },
        { name: 'Lazy.of(Cache)', key: 'Cache', type: 'service', containerDepth: 0, containerInfo: null, instanceName: null },
      ],
      containerHierarchy: { current: { id: 1, depth: 1, isRoot: false, registrationCount: 3, ownerName: 'service-scope' }, ancestors: [{ id: 0, depth: 0, isRoot: true, registrationCount: 40, ownerName: 'Root container' }] },
      availableServices: [],
    };
    const show = mock();
    const showRegistration = mock();
    const { appHost, stop } = await render(show, showRegistration, 1, v1Snapshot);
    expect([...appHost.querySelectorAll('.dep-row .dep-name, .dep-row .dep-key')].map((el) => el.textContent!.trim())).toEqual(['EventAggregator', 'NewInstance.of(ScopedCounter)', 'Lazy.of(Cache)']);
    expect(appHost.querySelector('.container-tree .current')!.textContent!.trim()).toBe('service-scope');
    expect(appHost.textContent).not.toContain('Not available');
    appHost.querySelector<HTMLButtonElement>('button[aria-label="Show NewInstance.of(ScopedCounter) in Services"]')!.click();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="Show Lazy.of(Cache) in Services"]')!.click();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="Show EventAggregator in Services"]')!.click();
    expect(showRegistration.mock.calls).toEqual([['aui-1', 'app', 'ScopedCounter', false], ['aui-1', 'app', 'Lazy.of(Cache)', false], ['aui-1', 'app', 'EventAggregator', false]]);
    expect((await openMenu(appHost)).map((el) => el.textContent!.trim())).toContain('Show in Services');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', altKey: true, bubbles: true, cancelable: true }));
    expect(show.mock.calls).toEqual([['aui-1', 'app']]);
    await stop(true);
  });

  it('ignores Alt+S while its tab is hidden and handles it once shown', async () => {
    const show = mock();
    const fixture = await render(show);
    const app = fixture.component as { hidden: boolean };
    app.hidden = true;
    await settle();
    const altS = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', altKey: true, bubbles: true, cancelable: true }));
    altS();
    expect(show).not.toHaveBeenCalled();
    app.hidden = false;
    await settle();
    altS();
    expect(show).toHaveBeenCalledTimes(1);
    await fixture.stop(true);
  });
});

describe('InspectorView console references (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const counter = (): IControllerInfo => ({
    ...ci('counter', 'counter'),
    instanceId: 'aui-4',
    bindables: [{ name: 'label', value: 'a', type: 'string' }],
    properties: [{ name: 'count', value: 3, type: 'number' }],
    overrideContext: [{ name: '$index', value: 0, type: 'context-number' }],
    controller: { name: 'controller', key: 'controller', aliases: [], bindables: [], properties: [{ name: 'isActive', value: true, type: 'boolean' }] } as any,
  });
  const logHost = (overrides: Record<string, any> = {}) =>
    stubDebugHost({
      getComputedProperties: mock().mockResolvedValue([{ name: 'total', value: 3, type: 'number', hasGetter: true, hasSetter: false }]),
      ...overrides,
    });

  async function render(host: ReturnType<typeof stubDebugHost>, options: { component?: IControllerInfo | null; slot?: number | null; hidden?: boolean; surface?: string } = {}) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, controller: true, computed: true }));
    const announcer = new Announcer();
    const App = class {
      component: IControllerInfo | null = options.component === undefined ? counter() : options.component;
      attributes: IControllerInfo[] = [{ ...ci('tooltip'), instanceId: 'aui-9', bindables: [{ name: 'text', value: 'hi', type: 'string' }] }];
      slot = options.slot === undefined ? 0 : options.slot;
      hidden = options.hidden ?? false;
      surface = options.surface ?? 'panel';
    };
    const fixture = createFixture(
      '<div hidden.bind="hidden"><inspector-view component.bind="component" attributes.bind="attributes" console-slot.bind="slot" surface.bind="surface"></inspector-view></div>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
    );
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    await settle();
    return Object.assign(fixture, { announcer, app: fixture.component as InstanceType<typeof App> });
  }

  const logItem = async (root: Element) => {
    root.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    return [...root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((el) => el.textContent!.trim() === 'Log to console')!;
  };
  const hint = (root: Element) => root.querySelector('.console-ref');
  const altKey = (code: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { code, altKey: true, bubbles: true, cancelable: true, ...init });
    window.dispatchEvent(event);
    return event;
  };

  it('Elements pane: the title line ends with "== $auN", read out as "In the Console: $auN"', async () => {
    const { appHost, app, stop } = await render(logHost(), { slot: 0, surface: 'elements' });
    const texts = () => [hint(appHost)!.querySelector('[aria-hidden="true"]')!.textContent, hint(appHost)!.querySelector('.sr-only')!.textContent];
    expect(texts()).toEqual(['== $au0', 'In the Console: $au0']);
    expect(hint(appHost)!.getAttribute('title')).toBe('Type $au0 in the Console to use this component');
    expect(appHost.querySelector('.component-title')!.lastElementChild!.className).toBe('console-ref');
    expect(appHost.querySelectorAll('.component-kind')).toHaveLength(0);
    app.slot = 2;
    await settle();
    expect(texts()).toEqual(['== $au2', 'In the Console: $au2']);
    await stop(true);
  });

  it('Selected row and header: the panel inspector header has no Console line', async () => {
    const { appHost, stop } = await render(logHost(), { slot: 0, surface: 'panel' });
    expect(hint(appHost)).toBeNull();
    await stop(true);
  });

  it('shows no line without a slot and no line without a component', async () => {
    const noSlot = await render(logHost(), { slot: null, surface: 'elements' });
    expect(hint(noSlot.appHost)).toBeNull();
    await noSlot.stop(true);

    const none = await render(logHost(), { component: null, surface: 'elements' });
    expect(hint(none.appHost)).toBeNull();
    await none.stop(true);
  });

  it('logs the whole view-model from "Log to console" (Alt+L) in More actions', async () => {
    const host = logHost();
    const { appHost, announcer, stop } = await render(host);
    expect(appHost.querySelector('.header-actions button[aria-label="Log component to console"]')).toBeNull();
    const item = await logItem(appHost);
    expect(item.getAttribute('aria-keyshortcuts')).toBe('Alt+L');
    item.click();
    await settle();
    expect(host.logToConsole.mock.calls).toEqual([[{ kind: 'component', componentId: 'aui-4' }, [], 'counter']]);
    expect(announcer.message).toBe('Logged counter to console');
    await stop(true);
  });

  it('makes Bindables, Properties, Repeat context and custom attributes loggable, but not Controller', async () => {
    const host = logHost();
    const { appHost, stop } = await render(host);
    const rowLabels = [...appHost.querySelectorAll('.property-row button[aria-label^="More actions for "]')].map((b) => b.getAttribute('aria-label'));
    expect(rowLabels).toEqual(expect.arrayContaining(['More actions for label', 'More actions for count', 'More actions for $index', 'More actions for text']));
    expect(rowLabels).not.toContain('More actions for isActive');

    const click = async (name: string) => {
      await logRowViaMenu(appHost, name);
      return host.logToConsole.mock.calls.at(-1);
    };
    expect(await click('$index')).toEqual([{ kind: 'context', componentId: 'aui-4' }, ['$index'], 'counter.$index']);
    expect(await click('text')).toEqual([{ kind: 'component', componentId: 'aui-9' }, ['text'], 'tooltip.text']);
    await stop(true);
  });

  it('logs a Computed row by its name', async () => {
    const host = logHost();
    const { appHost, stop } = await render(host);
    await logRowViaMenu(appHost, 'total');
    expect(host.logToConsole.mock.calls).toEqual([[{ kind: 'component', componentId: 'aui-4' }, ['total'], 'counter.total']]);
    await stop(true);
  });

  describe('Alt+L', () => {
    it('logs the component with focus outside a row', async () => {
      const host = logHost();
      const { stop } = await render(host);
      (document.activeElement as HTMLElement | null)?.blur();
      expect(altKey('KeyL').defaultPrevented).toBe(true);
      await settle();
      expect(host.logToConsole.mock.calls).toEqual([[{ kind: 'component', componentId: 'aui-4' }, [], 'counter']]);
      await stop(true);
    });

    it('keeps the shortcuts it runs away from the DevTools keyboard forwarder on document', async () => {
      const forwarded: string[] = [];
      const forwarder = (event: KeyboardEvent) => forwarded.push(event.code);
      document.addEventListener('keydown', forwarder);
      const host = logHost();
      const { appHost, stop } = await render(host);
      try {
        const row = appHost.querySelector<HTMLElement>('.property-row')!;
        row.focus();
        row.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', key: 'l', altKey: true, bubbles: true, cancelable: true }));
        row.blur();
        for (const code of ['KeyL', 'KeyG']) document.body.dispatchEvent(new KeyboardEvent('keydown', { code, altKey: true, bubbles: true, cancelable: true }));
        await settle();
        expect(host.logToConsole.mock.calls.map((call: unknown[]) => call[1])).toEqual([['label'], []]);
        expect(forwarded).toEqual(['KeyG']);
      } finally {
        document.removeEventListener('keydown', forwarder);
        await stop(true);
      }
    });

    it('does not log a second time when a row has focus', async () => {
      const host = logHost();
      const { appHost, stop } = await render(host);
      appHost.querySelector<HTMLElement>('.property-row')!.focus();
      altKey('KeyL');
      await settle();
      expect(host.logToConsole).toHaveBeenCalledTimes(1);
      expect(host.logToConsole.mock.calls[0][1]).toEqual(['label']);
      await stop(true);
    });

    it.each(['input', 'textarea', 'contenteditable'])('does nothing with focus in %s', async (kind) => {
      const host = logHost();
      const { appHost, stop } = await render(host);
      const field = kind === 'contenteditable' ? Object.assign(document.createElement('div'), { contentEditable: 'true', tabIndex: 0 }) : document.createElement(kind);
      appHost.appendChild(field);
      (field as HTMLElement).focus();
      expect(altKey('KeyL').defaultPrevented).toBe(false);
      await settle();
      expect(host.logToConsole).not.toHaveBeenCalled();
      await stop(true);
    });

    it('does nothing and announces nothing without a component', async () => {
      const host = logHost();
      const { announcer, stop } = await render(host, { component: null });
      altKey('KeyL');
      await settle();
      expect(host.logToConsole).not.toHaveBeenCalled();
      expect(announcer.message).toBe('');
      await stop(true);
    });

    it('ignores Ctrl, Meta and Shift combinations', async () => {
      const host = logHost();
      const { stop } = await render(host);
      altKey('KeyL', { ctrlKey: true });
      altKey('KeyL', { shiftKey: true });
      altKey('KeyL', { metaKey: true });
      await settle();
      expect(host.logToConsole).not.toHaveBeenCalled();
      await stop(true);
    });

    it('does nothing inside a hidden tab until it is shown again', async () => {
      const host = logHost();
      const { app, announcer, stop } = await render(host, { hidden: true });
      (document.activeElement as HTMLElement | null)?.blur();
      altKey('KeyL');
      altKey('KeyE');
      altKey('KeyO');
      await settle();
      expect(host.logToConsole).not.toHaveBeenCalled();
      expect(host.revealInElements).not.toHaveBeenCalled();
      expect(host.openInSources).not.toHaveBeenCalled();
      expect(announcer.message).toBe('');

      app.hidden = false;
      await settle();
      altKey('KeyL');
      altKey('KeyE');
      await settle();
      altKey('KeyO');
      await settle();
      expect(host.logToConsole).toHaveBeenCalledTimes(1);
      expect(host.revealInElements).toHaveBeenCalledTimes(1);
      expect(host.openInSources).toHaveBeenCalledTimes(1);
      await stop(true);
    });
  });

  it('shows the detached notice when the component is gone', async () => {
    const host = logHost({ logToConsole: mock().mockResolvedValue({ error: 'detached' }) });
    const { appHost, stop } = await render(host);
    (await logItem(appHost)).click();
    await settle();
    expect(appHost.querySelector('.notice-error[role="alert"]')!.textContent).toContain('This component is no longer on the page.');
    await stop(true);
  });

  it('shows the detached notice when a row reports it', async () => {
    const host = logHost({ logToConsole: mock().mockResolvedValue({ error: 'detached' }) });
    const { appHost, stop } = await render(host);
    await logRowViaMenu(appHost, 'count');
    expect(appHost.querySelector('.notice-error[role="alert"]')!.textContent).toContain('This component is no longer on the page.');
    await stop(true);
  });
});

describe('InspectorView watch and break (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const watched = (name: string, watch: { log: boolean; break: boolean } | null) => ({ name, value: 0, type: 'number', watchable: true, watch });
  const component = (): IControllerInfo => ({
    ...ci('counter', 'aui-3'),
    instanceId: 'aui-3',
    bindables: [watched('value', { log: true, break: false }) as any, watched('label', null) as any],
    properties: [watched('note', null) as any],
    overrideContext: [{ name: '$index', value: 0, type: 'number' }],
  });

  async function render(computed: any[] = []) {
    localStorage.clear();
    if (computed.length) localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, computed: true }));
    const announcer = new Announcer();
    const host = stubDebugHost({ setPropertyWatch: mock((_i: string, _p: string, s: any) => Promise.resolve(s)), setPropertyById: mock().mockResolvedValue({ success: true }), getComputedProperties: mock().mockResolvedValue(computed) });
    const App = class {
      component: IControllerInfo | null = component();
      attributes: IControllerInfo[] = [{ ...ci('tooltip'), instanceId: 'aui-9', bindables: [watched('text', { log: false, break: true }) as any] }];
      searching = false;
      readonly = false;
      get blocked() {
        return this.readonly || this.searching;
      }
      editable = true;
    };
    const fixture = createFixture(
      '<inspector-view component.bind="component" attributes.bind="attributes" readonly.bind="blocked" finding.bind="searching" editable.bind="editable" aurelia-version.bind="2"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
    );
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    await settle();
    return Object.assign(fixture, { announcer, host, app: fixture.component as InstanceType<typeof App> });
  }

  const sectionHeader = (root: Element, title: string) =>
    [...root.querySelectorAll('.section-header')].find((h) => h.querySelector('.section-title')?.textContent === title)!;

  it('offers Log changes to console on Bindables, Properties and attribute bindables but not on Context', async () => {
    const { appHost, stop } = await render();
    const names: string[] = [];
    for (const button of [...appHost.querySelectorAll<HTMLButtonElement>('.property-row button[aria-label^="More actions for "]')]) {
      button.click();
      await settle();
      if (menuItemNamed(appHost, 'Log changes to console')) names.push(button.getAttribute('aria-label')!.replace('More actions for ', ''));
      button.click();
      await settle();
    }
    expect(names).toEqual(['value', 'label', 'note', 'text']);
    await stop(true);
  });

  it('makes custom attribute bindables editable through the attribute while attached', async () => {
    const { appHost, app, host, stop } = await render();
    const value = () => appHost.querySelector('.attribute-group .property-value')!;
    expect(value().classList.contains('editable')).toBe(true);
    (value() as HTMLElement).click();
    await settle();
    const editor = appHost.querySelector('.attribute-group .property-editor') as HTMLInputElement;
    editor.value = '5';
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
    expect((host as any).setPropertyById.mock.calls).toEqual([['aui-9', 'text', 5]]);

    app.readonly = true;
    await settle();
    expect(value().classList.contains('editable')).toBe(false);
    await stop(true);
  });

  it('editable false drops the edit controls but keeps watches, unlike a detached component', async () => {
    const { appHost, app, stop } = await render();
    app.editable = false;
    await settle();
    expect(appHost.querySelectorAll('.property-value.editable').length).toBe(0);
    expect(appHost.querySelectorAll('.watch-badge').length).toBeGreaterThan(0);
    expect(appHost.querySelector('[title="This component is no longer on the page."]')).toBeNull();
    await stop(true);
  });

  it('counts active rows per section header', async () => {
    const { appHost, stop } = await render();
    const bindables = sectionHeader(appHost, 'Bindables');
    const count = bindables.querySelector('.watched-count')!;
    expect(count.getAttribute('title')).toBe('1 watched');
    expect(count.textContent).toBe('1 watched');
    expect(count.querySelector('.watched-short')).toBeNull();
    expect(sectionHeader(appHost, 'Properties').querySelector('.watched-count')).toBeNull();
    expect(sectionHeader(appHost, 'Custom attributes').querySelector('.watched-count')!.getAttribute('title')).toBe('1 watched');
    await stop(true);
  });

  it('updates the count after a toggle', async () => {
    const { appHost, stop } = await render();
    (appHost.querySelector('button[aria-label="More actions for label"]') as HTMLButtonElement).click();
    await settle();
    menuItemNamed(appHost, 'Log changes to console')!.click();
    await settle();
    await settle();
    expect(sectionHeader(appHost, 'Bindables').querySelector('.watched-count')!.getAttribute('title')).toBe('2 watched');
    await stop(true);
  });

  it('drops badges and counts and announces once when the component detaches', async () => {
    const { appHost, app, announcer, stop } = await render();
    expect(appHost.querySelectorAll('.watch-badge').length).toBeGreaterThan(0);
    app.readonly = true;
    await settle();

    expect(appHost.querySelector('.watch-badge')).toBeNull();
    expect(appHost.querySelector('.watched-count')).toBeNull();
    expect(announcer.message).toBe('Stopped 2 watches on counter: it is no longer on the page.');

    announcer.message = '';
    app.readonly = false;
    await settle();
    app.readonly = true;
    await settle();
    expect(announcer.message).toBe('Stopped 2 watches on counter: it is no longer on the page.');
    await stop(true);
  });

  it('announces nothing while the component is looked for after a reload', async () => {
    const { appHost, app, announcer, stop } = await render();
    app.searching = true;
    await settle();
    expect(appHost.querySelector('.watch-badge')).toBeNull();
    expect(announcer.message).toBe('');
    await stop(true);
  });

  it('marks only a Computed getter Aurelia polls, never a getter or setter nothing reads, on Aurelia 2', async () => {
    const DIRTY = (name: string) => `Dirty-checked: Aurelia cannot observe ${name} (its getter is not configurable) and re-reads it on a timer.`;
    const total = { name: 'total', value: 3, type: 'number', hasGetter: true, hasSetter: false, observe: 'dirty' };
    const label = { name: 'label', hasGetter: true, hasSetter: true, observe: 'none', row: { name: 'label', value: 'a', type: 'string' } };
    const doubled = { name: 'doubled', value: 2, type: 'number', hasGetter: true, hasSetter: false, observe: 'none' };
    const lazy = { name: 'lazy', hasGetter: true, hasSetter: false, pending: true, observe: 'dirty' };
    const { appHost, stop } = await render([total, label, doubled, lazy]);
    await settle();
    const names = [...appHost.querySelectorAll<HTMLElement>('.computed-row .property-name')];
    expect(names.map((n) => [n.textContent!.trim(), n.classList.contains('not-observed')])).toEqual([['total', true], ['label', false], ['doubled', false], ['lazy', true]]);
    expect(names[0].getAttribute('title')).toBe(`${DIRTY('total')}\nGetter`);
    expect(names[1].getAttribute('title')).toBe('label\nGetter and setter');
    expect(names[2].getAttribute('title')).toBe('doubled\nGetter');
    const described = [...appHost.querySelectorAll('.computed-row .property-row')].map((row) => row.getAttribute('aria-description'));
    expect(described).toEqual([DIRTY('total'), null, null, DIRTY('lazy')]);
    await stop(true);
  });

  it('Arrows run through Computed: up and down go on to the row of the next getter and stay in the section', async () => {
    const getter = (name: string, value: unknown, type: string) => ({ name, hasGetter: true, hasSetter: false, row: { name, value, type } });
    const { appHost, stop } = await render([getter('doubled', 2, 'number'), getter('label', 'a', 'string'), getter('total', 3, 'number')]);
    const rows = [...appHost.querySelectorAll<HTMLElement>('.computed-row .property-row')];
    const focused = () => document.activeElement!.querySelector('.property-name')!.textContent!.trim();
    const steps: string[] = [];
    rows[0].focus();
    for (const press of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
      const event = new KeyboardEvent('keydown', { key: press, bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(event);
      steps.push(`${focused()} ${event.defaultPrevented}`);
    }
    expect(steps).toEqual(['label true', 'total true', 'total true', 'label true', 'doubled true', 'doubled true']);
    await stop(true);
  });

  it('goes on from the values of one custom attribute to the next with the arrows', async () => {
    const { appHost, app, stop } = await render();
    app.attributes = [app.attributes[0], { ...app.attributes[0], name: 'hint', instanceId: 'aui-10', bindables: [watched('delay', null) as any] }];
    await settle();
    const rows = [...appHost.querySelectorAll<HTMLElement>('.attribute-group .property-row')];
    rows[0].focus();
    rows[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect([rows.length, document.activeElement!.querySelector('.property-name')!.textContent!.trim()]).toEqual([2, 'delay']);
    await stop(true);
  });

  it('watches a Computed getter that has an observer, counts it and announces it', async () => {
    const doubled = { name: 'doubled', value: 2, type: 'number', hasGetter: true, hasSetter: false, watchable: true, watch: null };
    const plain = { name: 'label', value: 'a', type: 'string', hasGetter: true, hasSetter: false, observe: 'none', watchable: false, watchReason: 'getter', watch: null };
    const { appHost, host, announcer, stop } = await render([doubled, plain]);
    await settle();
    expect([...appHost.querySelectorAll('.computed-row .property-name')].map((name) => name.getAttribute('title'))).toEqual(['doubled\nGetter', 'label is a getter that nothing observes. Its changes can be logged once a binding reads it.\nGetter']);
    const more = (name: string) => appHost.querySelector<HTMLButtonElement>(`.computed-row button[aria-label="More actions for ${name}"]`)!;
    const items = () => [...appHost.querySelectorAll('.row-menu [role^="menuitem"]')].map((item) => item.textContent!.trim());
    more('label').click();
    await settle();
    expect(items()).toEqual(['Log to console']);
    more('label').click();
    more('doubled').click();
    await settle();
    expect(items()).toEqual(['Log to console', 'Log changes to console', 'Pause when it changes']);
    menuItemNamed(appHost, 'Log changes to console')!.click();
    await settle();
    await settle();
    expect((host as any).setPropertyWatch.mock.calls).toEqual([['aui-3', 'doubled', { log: true, break: false }]]);
    expect(appHost.querySelector('.computed-row .watch-badge')!.textContent!.trim()).toBe('logs changes');
    expect(sectionHeader(appHost, 'Computed').querySelector('.watched-count')!.getAttribute('title')).toBe('1 watched');
    expect(announcer.message).toBe('Watching counter.doubled. Changes are logged in the page console.');
    more('doubled').closest('.property-row')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' }));
    await settle();
    await settle();
    expect((host as any).setPropertyWatch.mock.calls[1]).toEqual(['aui-3', 'doubled', { log: true, break: true }]);
    await stop(true);
  });

  it('counts watched nested rows in their section', async () => {
    const { appHost, app, stop } = await render();
    const name = { ...watched('name', { log: true, break: false }), type: 'string' };
    app.component = { ...component(), properties: [{ name: 'selectedUser', value: {}, type: 'object', canExpand: true, isExpanded: false, watchable: true, watch: null, expandedValue: { properties: [name] } } as any] };
    await settle();
    expect(sectionHeader(appHost, 'Properties').querySelector('.watched-count')!.getAttribute('title')).toBe('1 watched');
    await stop(true);
  });

  it('announces nothing when a detached component had no watches', async () => {
    const { app, announcer, stop } = await render();
    app.component = { ...component(), bindables: [watched('value', null) as any] };
    app.attributes = [];
    await settle();
    app.readonly = true;
    await settle();
    expect(announcer.message).toBe('');
    await stop(true);
  });

  describe('Computed setter rows', () => {
    const setter = (value: unknown, type = typeof value, canEdit = true) => ({ name: 'displayName', value, type, hasGetter: true, hasSetter: true, watchable: true, watch: null, row: { name: 'displayName', value, type, canEdit, debugId: 7 } });
    const getterOnly = { name: 'initials', value: 'A', type: 'string', hasGetter: true, hasSetter: false };
    const computedRow = (root: Element, name: string) => [...root.querySelectorAll('.computed-row')].find((row) => row.querySelector('.property-name')?.textContent?.includes(name))!;
    async function edit(root: Element, text: string) {
      computedRow(root, 'displayName').querySelector('.property-value')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      await settle();
      const editor = root.querySelector<HTMLInputElement>('.computed-row .property-editor')!;
      editor.value = text;
      editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await settle();
      await settle();
    }

    it('keeps the focus on a getter when the same component is read once more, and takes its new value', async () => {
      const { appHost, component, host, stop } = await render([getterOnly]);
      const row = computedRow(appHost, 'initials').querySelector<HTMLElement>('.property-row')!;
      row.focus();
      (host as any).getComputedProperties.mockResolvedValue([{ ...getterOnly, value: 'B' }]);
      (component as any).component = { ...(component as any).component };
      await settle();
      await settle();
      expect(document.activeElement === row).toBe(true);
      expect(row.querySelector('.property-value')!.textContent).toContain('B');
      await stop(true);
    });

    it('Observed getter: renders a setter row through the property list and a read getter-only row as its value', async () => {
      const { appHost, stop } = await render([setter('Ann Lee'), getterOnly]);
      const row = computedRow(appHost, 'displayName');
      expect(row.querySelector('.property-row .property-value')!.textContent!.trim()).toContain('Ann Lee');
      expect(row.querySelector('.property-value')!.classList.contains('editable')).toBe(true);
      expect(computedRow(appHost, 'initials').querySelector('button[aria-label^="Copy"]')).toBeNull();
      expect(computedRow(appHost, 'initials').querySelector('.editable')).toBeNull();
      const value = computedRow(appHost, 'initials').querySelector('.property-value')!;
      expect([value.textContent!.trim(), value.className.includes('type-string'), !!computedRow(appHost, 'initials').querySelector('.computed-read')]).toEqual(['A', true, false]);
      await stop(true);
    });

    it('Unobserved getter: a getter-only row shows Read and then its value', async () => {
      const pending = { name: 'initials', hasGetter: true, hasSetter: false, pending: true, watchable: false, watch: null };
      const { appHost, host, stop } = await render([pending]);
      expect(computedRow(appHost, 'initials').querySelector('.property-value')).toBeNull();
      (host as any).readComputed.mockResolvedValue({ name: 'initials', value: '"A"', type: 'string', hasGetter: true, hasSetter: false });
      appHost.querySelector<HTMLButtonElement>('button[aria-label="Read initials"]')!.click();
      await settle();
      await settle();
      expect(appHost.querySelector('button[aria-label="Read initials"]')).toBeNull();
      expect(computedRow(appHost, 'initials').querySelector('.property-value')!.textContent!.trim()).toBe('"A"');
      await stop(true);
    });

    it('puts "get set" right after the setter row value, before its row actions; a getter-only row keeps its own kind', async () => {
      const { appHost, stop } = await render([setter('Ann Lee'), getterOnly]);
      const row = computedRow(appHost, 'displayName');
      expect(row.querySelector('.property-value')!.nextElementSibling!.textContent!.trim()).toBe('get set');
      expect(computedRow(appHost, 'initials').querySelector('.property-value')!.nextElementSibling!.textContent!.trim()).toBe('get');
      await stop(true);
    });

    it('starts a getter-only name after a disclosure spacer, like the setter row next to it', async () => {
      const { appHost, stop } = await render([setter('Ann Lee'), getterOnly]);
      const first = (name: string) => computedRow(appHost, name).querySelector('.disclosure-spacer, .property-name')!.className;
      expect(first('initials')).toBe('disclosure-spacer');
      expect(computedRow(appHost, 'displayName').querySelector('.property-row')!.firstElementChild!.className).toBe('disclosure-spacer');
      await stop(true);
    });

    it('keeps the Computed row actions on a setter row', async () => {
      const { appHost, stop } = await render([setter('Ann Lee')]);
      const row = computedRow(appHost, 'displayName');
      const labels = [...row.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'));
      expect(labels).toEqual(['Open displayName in Sources', 'Open displayName in editor', 'Copy displayName', 'More actions for displayName']);
      row.querySelector<HTMLButtonElement>('.row-more')!.click();
      await settle();
      expect([...row.querySelectorAll('[role^="menuitem"]')].map((item) => item.textContent!.trim())).toEqual(['Log to console', 'Edit value', 'Log changes to console', 'Pause when it changes']);
      expect(row.querySelector('.open-actions')).not.toBeNull();
      await stop(true);
    });

    it('gives a read getter without a setter the same buttons, and a row that shows (…) no Copy', async () => {
      const total = { name: 'total', value: '{net: 1}', type: 'object', hasGetter: true, hasSetter: false, row: { name: 'total', value: '{net: 1}', type: 'object', canEdit: false, canExpand: true, debugId: 9 } };
      const net = { name: 'net', value: 1, type: 'number', canEdit: true, debugId: 10 };
      const lazy = { name: 'lazy', hasGetter: true, hasSetter: false, pending: true };
      const { appHost, host, stop } = await render([total, lazy]);
      const labels = (row: Element) => [...row.querySelectorAll('.property-row button:not(.disclosure)')].map((b) => b.getAttribute('aria-label'));
      expect(labels(computedRow(appHost, 'total'))).toEqual(['Open total in Sources', 'Open total in editor', 'Copy total', 'More actions for total']);
      expect(labels(computedRow(appHost, 'lazy'))).toEqual(['Read lazy', 'Open lazy in Sources', 'Open lazy in editor', 'More actions for lazy']);
      (host as any).getExpandedValue = mock().mockResolvedValue({ properties: [net] });
      computedRow(appHost, 'total').querySelector<HTMLButtonElement>('.disclosure')!.click();
      await settle();
      await settle();
      const child = computedRow(appHost, 'total').querySelectorAll('.property-row')[1];
      expect([...child.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Copy net', 'More actions for net']);
      expect(child.querySelector('.property-value.editable')).toBeNull();
      await stop(true);
    });

    it('writes through the setter and shows the value the getter returns after it', async () => {
      const { appHost, host, stop } = await render([setter('Ann Lee')]);
      (host as any).getComputedProperties.mockResolvedValue([setter('ADA')]);
      await edit(appHost, 'Ada');
      expect((host as any).setPropertyById.mock.calls).toEqual([['aui-3', 'displayName', 'Ada']]);
      expect(computedRow(appHost, 'displayName').querySelector('.property-value')!.textContent).toContain('ADA');
      await stop(true);
    });

    it('shows the message of a throwing setter at the row and keeps the value', async () => {
      const { appHost, host, stop } = await render([setter('Ann Lee')]);
      (host as any).setPropertyById.mockResolvedValue({ error: 'read only now' });
      await edit(appHost, 'boom');
      const row = computedRow(appHost, 'displayName');
      expect(row.querySelector('.property-error')!.textContent).toContain('read only now');
      expect(row.querySelector('.property-value')!.textContent).toContain('Ann Lee');
      await stop(true);
    });

    it('reads a not-yet-read row once on Read draft and turns it into an editable value row', async () => {
      const pending = { name: 'draft', hasGetter: true, hasSetter: true, pending: true, watchable: false, watch: null };
      const { appHost, host, stop } = await render([pending]);
      (host as any).readComputed.mockResolvedValue({ name: 'draft', value: 'x', type: 'string', hasGetter: true, hasSetter: true, row: { name: 'draft', value: 'x', type: 'string', canEdit: true, debugId: 8 } });
      const read = appHost.querySelector<HTMLButtonElement>('button[aria-label="Read draft"]')!;
      expect([read.textContent!.trim(), read.getAttribute('title')]).toEqual(['(…)', 'Read draft (runs its getter)']);
      read.click();
      await settle();
      await settle();
      expect((host as any).readComputed.mock.calls).toEqual([['aui-3', 'draft']]);
      expect(appHost.querySelector('button[aria-label="Read draft"]')).toBeNull();
      const value = computedRow(appHost, 'draft').querySelector('.property-row .property-value')!;
      expect([value.textContent!.includes('x'), value.classList.contains('editable')]).toEqual([true, true]);
      await stop(true);
    });

    it('reads a row read on request again after a write', async () => {
      const pending = { name: 'displayName', hasGetter: true, hasSetter: true, pending: true, watchable: false, watch: null };
      const { appHost, host, stop } = await render([setter('Ann Lee')]);
      (host as any).getComputedProperties.mockResolvedValue([pending]);
      (host as any).readComputed.mockResolvedValue(setter('ADA'));
      await edit(appHost, 'Ada');
      expect((host as any).readComputed.mock.calls).toEqual([['aui-3', 'displayName']]);
      expect(computedRow(appHost, 'displayName').querySelector('.property-value')!.textContent).toContain('ADA');
      await stop(true);
    });

    it('gives a setter row holding an object a disclosure and no editing', async () => {
      const objectSetter = setter('Object', 'object', false);
      Object.assign(objectSetter.row, { canExpand: true });
      const { appHost, stop } = await render([objectSetter]);
      const row = computedRow(appHost, 'displayName');
      expect(row.querySelector('.property-row > .disclosure')?.getAttribute('aria-expanded')).toBe('false');
      expect(row.querySelector('.property-value')!.classList.contains('editable')).toBe(false);
      expect(row.querySelector('.property-editor')).toBeNull();
      await stop(true);
    });
  });
});

describe('InspectorView plugin sections', () => {
  const info = (id: string, label: string, hasInspector = true) => ({ id, label, order: 0, builtIn: false, hasPanel: !hasInspector, hasInspector });
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => localStorage.clear());

  it('lists inspector plugins collapsed and does not call getPluginSections', async () => {
    const host = stubDebugHost({ getPlugins: mock().mockResolvedValue([info('forms', 'Forms'), info('cart', 'Cart', false)]) });
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    view.componentChanged();
    await flush();
    expect(view.pluginSections.map((p: any) => p.label)).toEqual(['Forms']);
    expect(view.expandedPlugins.forms).toBe(false);
    expect(host.getPluginSections).not.toHaveBeenCalled();
  });

  it('lists Validation only for a component with a controller or a validated binding', async () => {
    const VALIDATION = info('au:validation', 'Validation');
    const listed = async (content: unknown, expressions: string[], answer?: unknown) => {
      const host = stubDebugHost({
        getPlugins: mock().mockResolvedValue([VALIDATION, info('cart', 'Cart')]),
        getPluginSections: mock().mockResolvedValue(answer ?? [{ ...VALIDATION, content }]),
        getTemplateSnapshot: mock().mockResolvedValue({ bindings: expressions.map((expression) => ({ expression })), controllers: [] }),
      });
      const view = createView(host);
      view.component = ci('nav-bar', 'aui-3');
      view.componentChanged();
      await flush();
      expect(host.getPluginSections.mock.calls).toEqual([['aui-3', ['au:validation']]]);
      return view.pluginSections.map((p: any) => p.id);
    };
    const both = ['au:validation', 'cart'];
    expect(await listed({ sections: [] }, [])).toEqual(both);
    expect(await listed(null, ['title', "url+'&validate=1'", 'invalidate(a&debounce)'])).toEqual(['cart']);
    for (const expression of ['name&validate', "name|upper&validate:'blur'", 'name&validateOnBlur', 'name&validate&debounce:200']) expect(await listed(null, [expression])).toEqual(both);
    expect(await listed(null, [], { error: 'timeout' })).toEqual(both);
    expect(await listed(null, [], [{ ...VALIDATION, error: 'boom' }])).toEqual(both);
  });

  it('pulls a section when expanded, remembers it and pulls it on the next selection', async () => {
    const result = { id: 'au:validation', label: 'Validation', order: 0, builtIn: true, content: { sections: [] } };
    const host = stubDebugHost({
      getPlugins: mock().mockResolvedValue([info('au:validation', 'Validation')]),
      getPluginSections: mock().mockResolvedValue([result]),
    });
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    view.componentChanged();
    await flush();
    view.togglePlugin('au:validation');
    await flush();
    expect(host.getPluginSections).toHaveBeenCalledWith('aui-3', ['au:validation']);
    expect(view.pluginResults['au:validation']).toEqual(result);
    expect(JSON.parse(localStorage.getItem('au-devtools.sections')!)['plugin:au:validation']).toBe(true);

    const next = createView(host);
    next.component = ci('other', 'aui-4');
    next.componentChanged();
    await flush();
    expect(host.getPluginSections).toHaveBeenLastCalledWith('aui-4', ['au:validation']);
  });

  it('keeps plugin expansion when a built-in section is toggled', async () => {
    const host = stubDebugHost({ getPlugins: mock().mockResolvedValue([info('cart', 'Cart')]) });
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    view.componentChanged();
    await flush();
    view.togglePlugin('cart');
    view.toggleSection('bindables');
    expect(JSON.parse(localStorage.getItem('au-devtools.sections')!)['plugin:cart']).toBe(true);
  });

  it('runs actions for the selected component', async () => {
    const host = stubDebugHost();
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    await view.runPluginAction('au:validation', 'validate', undefined);
    expect(host.runPluginAction).toHaveBeenCalledWith('au:validation', 'validate', undefined, 'aui-3');
  });

  it('edits plugin values for the selected component', async () => {
    const host = stubDebugHost();
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    await view.editPluginValue('form', 'items', 7);
    expect(host.editPluginValue).toHaveBeenCalledWith('form', 'items', 7, 'aui-3');
  });

  it('shows a hook error as the plugin error', async () => {
    const host = stubDebugHost({
      getPlugins: mock().mockResolvedValue([info('cart', 'Cart')]),
      getPluginSections: mock().mockResolvedValue({ error: 'This component is no longer on the page.' }),
    });
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    view.componentChanged();
    await flush();
    view.togglePlugin('cart');
    await flush();
    expect(view.pluginResults.cart).toMatchObject({ label: 'Cart', error: 'This component is no longer on the page.' });
  });

  it('reloads the list on plugins-changed', async () => {
    const host = stubDebugHost({ getPlugins: mock().mockResolvedValue([]) });
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    view.componentChanged();
    await flush();
    host.getPlugins.mockResolvedValue([info('cart', 'Cart')]);
    view.notifyPluginsChanged();
    await flush();
    expect(view.pluginSections.map((p: any) => p.id)).toEqual(['cart']);
  });

  it('reads an open section again when its plugin registers again', async () => {
    const section = (value: number) => ({ ...info('cart', 'Cart'), content: { sections: [{ title: 'Cart', rows: [{ label: 'Items', value }] }] } });
    const host = stubDebugHost({ getPlugins: mock().mockResolvedValue([info('cart', 'Cart')]), getPluginSections: mock().mockResolvedValue([section(1)]) });
    const view = createView(host);
    view.component = ci('my-form', 'aui-3');
    view.componentChanged();
    await flush();
    view.togglePlugin('cart');
    await flush();
    host.getPluginSections.mockResolvedValue([section(2)]);
    view.notifyPluginsChanged();
    await flush();
    expect(view.pluginResults.cart).toEqual(section(2));
  });
});

describe('InspectorView links to other tabs (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const di = {
    version: 2,
    dependencies: [{ name: 'Store', key: 'Store', type: 'service', containerDepth: 0, containerInfo: null, answeredBy: { ownerName: 'Root container', ownerId: 'aui-1', isRoot: true, lifetime: 'singleton' } }],
    availableServices: [],
    containerHierarchy: {
      current: { id: 3, depth: 3, isRoot: false, registrationCount: 2, ownerName: 'user-card' },
      ancestors: [
        { id: 2, depth: 2, isRoot: false, registrationCount: 1, ownerName: 'user-list', ownerId: 'aui-2' },
        { id: 1, depth: 1, isRoot: false, registrationCount: 1, ownerName: 'detached-thing' },
        { id: 0, depth: 0, isRoot: true, registrationCount: 9, ownerName: 'Root container', ownerId: 'aui-1' },
      ],
    },
  };
  const slots = { slots: [{ name: 'default', hasContent: true, nodeCount: 1 }, { name: 'footer', hasContent: false, nodeCount: 0 }], hasDefaultSlot: true };

  async function render(options: { selectComponent?: (id: string) => void; showInRouter?: (id: string) => void; showValidation?: (id: string) => void; overrides?: Record<string, any>; component?: Partial<IControllerInfo>; surface?: string } = {}) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, dependencies: true, route: true, slots: true, 'plugin:au:validation': true }));
    const announcer = new Announcer();
    const host = stubDebugHost({
      getEnhancedDISnapshot: mock().mockResolvedValue(di),
      getRouteInfo: mock().mockResolvedValue({ currentRoute: 'users/2', params: [] }),
      getSlotInfo: mock().mockResolvedValue(slots),
      revealSlot: mock().mockResolvedValue(true),
      ...options.overrides,
    });
    const App = class {
      component: IControllerInfo | null = { ...ci('user-card', 'aui-4'), instanceId: 'aui-4', ...options.component };
      selectComponent = options.selectComponent ?? null;
      showInRouter = options.showInRouter ?? null;
      showValidation = options.showValidation ?? null;
      surface = options.surface ?? 'panel';
    };
    const fixture = createFixture(
      '<inspector-view component.bind="component" aurelia-version.bind="2" select-component.bind="selectComponent" show-in-router.bind="showInRouter" show-validation.bind="showValidation" surface.bind="surface"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
    );
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    await settle();
    const button = (label: string) => fixture.appHost.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    return Object.assign(fixture, { announcer, host, button });
  }

  describe('activation pending line', () => {
    const pendingText = (root: Element) => root.querySelector('.activation-pending')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

    it('says how long the component waits and links the deepest pending child', async () => {
      const selectComponent = mock((_id: string) => true);
      const now = Date.now();
      const getPendingActivation = mock().mockResolvedValue({ since: now - 2300, waitingFor: { componentId: 'aui-7', name: 'slow-panel' } });
      const { appHost, button, host, stop } = await render({ selectComponent, overrides: { getPendingActivation } });
      expect(host.getPendingActivation).toHaveBeenCalledWith('aui-4');
      expect(pendingText(appHost)).toMatch(/^Still activating \(2\.\d s\)\. Waiting for slow-panel\.$/);
      button('Select slow-panel in Components')!.click();
      expect(selectComponent.mock.calls).toEqual([['aui-7']]);
      await stop(true);
    });

    it('selects the pending child in the Elements pane', async () => {
      const selectComponent = mock((_id: string) => true);
      const getPendingActivation = mock().mockResolvedValue({ since: null, waitingFor: { componentId: 'aui-7', name: 'slow-panel' } });
      const { appHost, button, stop } = await render({ selectComponent, surface: 'elements', overrides: { getPendingActivation } });
      expect(pendingText(appHost)).toBe('Still activating. Waiting for slow-panel.');
      expect([button('Select slow-panel')!.className, button('Select slow-panel')!.hasAttribute('data-icon')]).toEqual(['link-btn', false]);
      button('Select slow-panel')!.click();
      expect(selectComponent.mock.calls).toEqual([['aui-7']]);
      await stop(true);
    });

    it('shows nothing when not pending and announces when the selected component settles', async () => {
      const getPendingActivation = mock().mockResolvedValue({ since: Date.now() - 600 });
      const { appHost, announcer, host, stop } = await render({ overrides: { getPendingActivation } });
      const vm = CustomElement.for(appHost.querySelector('inspector-view')!).viewModel as any;
      expect(pendingText(appHost)).toMatch(/^Still activating \(0\.\d s\)\.$/);
      host.getPendingActivation.mockResolvedValue(false);
      vm.notifyActivations([], [{ componentId: 'aui-9', after: 100 }, { componentId: 'aui-4', after: 2300 }]);
      await settle();
      expect(announcer.message).toBe('user-card finished activating after 2.3 s');
      expect(appHost.querySelector('.activation-pending')).toBeNull();
      await stop(true);
    });
  });

  describe('declared in line', () => {
    const declaredText = (root: Element) => root.querySelector('.declared-in')?.textContent?.replace(/\s+/g, ' ').trim() ?? null;

    it('names the declaring component and selects it in Components', async () => {
      const selectComponent = mock((_id: string) => true);
      const { appHost, button, stop } = await render({ selectComponent, component: { declaredIn: { componentId: 'aui-1', name: 'app' } } });
      expect(declaredText(appHost)).toBe('Declared in app');
      button('Select app in Components')!.click();
      expect(selectComponent.mock.calls).toEqual([['aui-1']]);
      await stop(true);
    });

    it('selects it in the Elements pane', async () => {
      const selectComponent = mock((_id: string) => true);
      const { button, stop } = await render({ selectComponent, surface: 'elements', component: { declaredIn: { componentId: 'aui-1', name: 'app' } } });
      expect(button('Select app in Components')).toBeNull();
      button('Select app')!.click();
      expect(selectComponent.mock.calls).toEqual([['aui-1']]);
      await stop(true);
    });

    it('shows no line without declaredIn', async () => {
      const { appHost, stop } = await render();
      expect(declaredText(appHost)).toBeNull();
      await stop(true);
    });
  });

  it('links known container owners and keeps unknown owners and the current container as text', async () => {
    const selectComponent = mock((_id: string) => true);
    const { appHost, button, stop } = await render({ selectComponent });
    expect([button('Select user-list in Components')!.title, button('Select Root container in Components')!.textContent!.trim()]).toEqual(['Select user-list in Components', 'Root container']);
    expect(button('Select detached-thing in Components')).toBeNull();
    expect(button('Select user-card in Components')).toBeNull();
    expect([...appHost.querySelectorAll('.container-tree .container-owner')].map((el) => el.textContent!.trim())).toEqual(['Root container', 'detached-thing', 'user-list', 'user-card']);
    button('Select user-list in Components')!.click();
    expect(selectComponent.mock.calls).toEqual([['aui-2']]);
    await stop(true);
  });

  it('One line: the hierarchy is one element with the names in order, links for owners with an id and no separator text', async () => {
    const { appHost, stop } = await render();
    const trees = appHost.querySelectorAll('.container-tree');
    expect(trees).toHaveLength(1);
    expect(trees[0].querySelectorAll('div')).toHaveLength(0);
    expect([...trees[0].querySelectorAll('button.container-owner')].map((el) => el.textContent!.trim())).toEqual(['Root container', 'user-list']);
    expect(trees[0].textContent!.replace(/\s+/g, ' ').trim()).toBe('Root container detached-thing user-list user-card');
    await stop(true);
  });

  it('First selection with nothing injected: there is no Dependency injection section', async () => {
    const { appHost, stop } = await render({ overrides: { getEnhancedDISnapshot: mock().mockResolvedValue({ ...di, dependencies: [] }) } });
    expect(appHost.querySelectorAll('[data-section="dependencies"]')).toHaveLength(0);
    await stop(true);
  });

  it('Read failed: the Dependency injection section shows the error with Retry', async () => {
    const { appHost, stop } = await render({ overrides: { getEnhancedDISnapshot: mock().mockResolvedValue({ error: 'boom' }) } });
    const section = appHost.querySelector('[data-section="dependencies"]')!.closest('section')!;
    expect(section.textContent).toContain('boom');
    expect(section.textContent).toContain('Retry');
    await stop(true);
  });

  it('Retry that finds nothing injected removes the section and moves the focus to the header', async () => {
    const getEnhancedDISnapshot = mock().mockResolvedValue({ error: 'boom' });
    const { appHost, stop } = await render({ overrides: { getEnhancedDISnapshot } });
    document.body.appendChild(appHost);
    getEnhancedDISnapshot.mockResolvedValue({ ...di, dependencies: [] });
    const section = appHost.querySelector('[data-section="dependencies"]')!.closest('section')!;
    [...section.querySelectorAll('button')].find((b) => b.textContent!.includes('Retry'))!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
    expect(appHost.querySelectorAll('[data-section="dependencies"]')).toHaveLength(0);
    expect(document.activeElement!.className).toBe('component-header');
    await stop(true);
  });

  it('Not available for this build. still shows', async () => {
    const { appHost, stop } = await render({ overrides: { getEnhancedDISnapshot: mock().mockResolvedValue({ ...di, dependencies: [], unavailableReason: 'build' }) } });
    expect(appHost.querySelector('[data-section="dependencies"]')!.closest('section')!.querySelector('.section-body')!.textContent!.trim()).toBe('Not available for this build.');
    await stop(true);
  });

  describe('answered-by line on injected rows', () => {
    const answered = {
      ...di,
      dependencies: [
        { name: 'ScopedCounter', key: 'ScopedCounter', type: 'service', containerDepth: 0, containerInfo: null, answeredBy: { ownerName: 'service-scope', ownerId: 'aui-5', isRoot: false, lifetime: 'singleton' }, shadowed: [{ ownerName: 'Root container', ownerId: 'aui-1', isRoot: true }] },
        { name: 'Lonely', key: 'Lonely', type: 'service', containerDepth: -1, containerInfo: null, resolverText: 'not registered: Aurelia registers a class in the root container on first use' },
        { name: 'Cache', key: 'Cache', type: 'service', containerDepth: 2, containerInfo: null, answeredBy: { isRoot: false, lifetime: 'unknown' }, shadowed: [] },
      ],
    };
    const lines = (root: Element) => [...root.querySelectorAll('.dep-row')].map((row) => {
      const copy = row.cloneNode(true) as Element;
      return [copy.textContent!.replace(/\s+/g, ' ').trim(), row.getAttribute('title')];
    });

    it('Line rendered: one line per row with the flag, the facts in the title and the owner selecting in the panel', async () => {
      const selectComponent = mock((_id: string) => true);
      const { appHost, button, stop } = await render({ selectComponent, overrides: { getEnhancedDISnapshot: mock().mockResolvedValue(answered) } });
      expect(lines(appHost)).toEqual([
        ['ScopedCounter class · singleton · service-scope in 2 containers', 'from service-scope · singleton; also registered in Root container (not used)'],
        ['Lonely class · not registered', 'not registered: Aurelia registers a class in the root container on first use'],
        ['Cache class · a parent container', 'from a parent container'],
      ]);
      const list = appHost.querySelector('.dep-list')!;
      expect([list.getAttribute('role'), [...list.children].map((el) => el.getAttribute('role'))]).toEqual(['list', ['listitem', 'listitem', 'listitem']]);
      expect(appHost.querySelector('.dep-row .dep-shadow')!.textContent!.trim()).toBe('in 2 containers');
      expect(appHost.querySelector('.dep-row .dep-shadow-short')).toBeNull();
      expect(readFileSync('src/sidebar/styles/inspector-internals.css', 'utf8')).toContain('  .dep-shadow { display: none; }');
      expect(appHost.querySelectorAll('.dep-from, .dep-preview')).toHaveLength(0);
      const owner = button('Select service-scope in Components')!;
      expect([owner.textContent!.trim(), owner.classList.contains('container-owner')]).toEqual(['service-scope', true]);
      owner.click();
      expect(selectComponent.mock.calls).toEqual([['aui-5']]);
      await stop(true);
    });

    it('selects the owner in the Elements pane', async () => {
      const selectComponent = mock((_id: string) => true);
      const { button, stop } = await render({ selectComponent, surface: 'elements', overrides: { getEnhancedDISnapshot: mock().mockResolvedValue(answered) } });
      button('Select service-scope')!.click();
      expect(selectComponent.mock.calls).toEqual([['aui-5']]);
      await stop(true);
    });
  });

  it('Owner link from the pane: selects the container owner in the Elements pane', async () => {
    const selectComponent = mock((_id: string) => true);
    const { button, stop } = await render({ selectComponent, surface: 'elements' });
    expect(button('Select user-list')!.title).toBe('Select user-list');
    button('Select user-list')!.click();
    expect(selectComponent.mock.calls).toEqual([['aui-2']]);
    await stop(true);
  });

  it('shows the route in the Router only in the panel', async () => {
    const showInRouter = mock();
    const panel = await render({ showInRouter });
    const show = panel.button('Show in Router: users/2')!;
    expect(show.textContent!.trim()).toBe('Show in Router');
    show.click();
    expect(showInRouter.mock.calls).toEqual([['aui-4']]);
    await panel.stop(true);
    const pane = await render();
    expect(pane.button('Show in Router: users/2')).toBeNull();
    await pane.stop(true);
  });

  it('shows the component in the Validation tab only in the panel', async () => {
    const validation = () => ({
      getPlugins: mock().mockResolvedValue([{ id: 'au:validation', label: 'Validation', order: 102, builtIn: true, hasPanel: false, hasInspector: true }]),
      getPluginSections: mock().mockResolvedValue([{ id: 'au:validation', label: 'Validation', order: 102, builtIn: true, content: { sections: [] } }]),
    });
    const showValidation = mock();
    const panel = await render({ showValidation, overrides: validation() });
    const show = panel.button('Show in Validation: user-card')!;
    expect(show.textContent!.trim()).toBe('Show in Validation');
    show.click();
    expect(showValidation.mock.calls).toEqual([['aui-4']]);
    await panel.stop(true);
    const pane = await render({ overrides: validation() });
    expect(pane.appHost.querySelector('[data-section="plugin:au:validation"]')).not.toBeNull();
    expect(pane.button('Show in Validation: user-card')).toBeNull();
    await pane.stop(true);
  });

  it('reveals filled slots in Elements and announces the outcome', async () => {
    const { host, announcer, button, appHost, stop } = await render();
    expect(appHost.querySelectorAll('.slot-row button')).toHaveLength(1);
    const reveal = button('Reveal default slot content in Elements')!;
    expect(reveal.title).toBe('Reveal in Elements');
    reveal.click();
    await settle();
    expect(host.revealSlot.mock.calls).toEqual([['aui-4', 0]]);
    expect(announcer.message).toBe('Revealed the default slot content in Elements');
    host.revealSlot.mockResolvedValue({ error: 'empty' });
    reveal.click();
    await settle();
    expect(announcer.message).toBe('This slot has no content on the page anymore.');
    host.revealSlot.mockResolvedValue({ error: 'boom' });
    reveal.click();
    await settle();
    expect(announcer.message).toBe('Could not reveal the slot content in Elements: boom');
    await stop(true);
  });
});

describe('InspectorView Scope chain (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const frame = (over: Record<string, unknown>) => ({ kind: 'context', label: 'Context object', boundary: false, beyondBoundary: false, rows: [], hidden: [], ...over });
  const chain = {
    frames: [
      frame({ kind: 'component', label: 'user-card view-model', componentId: 'aui-4', boundary: true, rows: [{ name: 'name', value: 'Bob', type: 'string' }] }),
      frame({ kind: 'repeat', label: 'repeat.for="user of users" · item 2 of 4', rows: [{ name: 'user', value: 'Object', type: 'object' }, { name: '$index', value: 1, type: 'number' }] }),
      frame({ kind: 'component', label: 'app view-model', componentId: 'aui-1', boundary: true, rows: [{ name: 'user', value: 'x', type: 'string' }], hidden: ['user'] }),
      frame({ label: 'Context object', beyondBoundary: true, rows: [{ name: 'outer', value: 1, type: 'number' }] }),
    ],
  };

  async function render(host: ReturnType<typeof stubDebugHost>, component: IControllerInfo = { ...ci('user-card', 'aui-4'), instanceId: 'aui-4' }, contextTag: string | null = null) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, scope: true }));
    const selectComponent = mock().mockReturnValue(true);
    const App = class { component = component; selectComponent = selectComponent; contextTag = contextTag; };
    const fixture = createFixture(
      '<inspector-view component.bind="component" context-tag.bind="contextTag" aurelia-version.bind="2" select-component.bind="selectComponent"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
    await fixture.startPromise;
    await settle();
    const section = () => fixture.appHost.querySelector('.scope-chain');
    return Object.assign(fixture, { section, selectComponent });
  }

  it('is hidden when the chain has only the component\'s own frame', async () => {
    const host = stubDebugHost({ getScopeChain: mock().mockResolvedValue({ frames: [chain.frames[0]] }) });
    const { section, stop } = await render(host);
    expect(host.getScopeChain).toHaveBeenCalledWith({ componentId: 'aui-4' });
    expect(section()).toBeNull();
    await stop(true);
  });

  it('lists the frames nearest first with tags, the divider and hidden names, and selects a component frame', async () => {
    const host = stubDebugHost({ getScopeChain: mock().mockResolvedValue(chain) });
    const { section, selectComponent, stop } = await render(host);
    const root = section()!;
    expect(root.querySelector('.section-title')!.textContent).toBe('Scope chain');
    expect(root.querySelector('.section-count')!.textContent).toBe('4');
    expect(root.querySelector('.scope-intro')!.textContent!.trim()).toBe("Bindings on <user-card> look up names in these scopes, nearest first. The component's own template sees only its view-model.");
    const frames = [...root.querySelectorAll('.scope-frame')];
    expect(frames.map((f) => f.querySelector('.scope-label')!.textContent)).toEqual(['user-card view-model', 'repeat.for="user of users" · item 2 of 4', 'app view-model', 'Context object']);
    expect(frames.map((f) => f.querySelector('.scope-tag')?.textContent ?? null)).toEqual(['this component', null, 'boundary', null]);
    expect(frames[0].querySelector('.scope-tag')!.getAttribute('title')).toBe('Its values are under Properties');
    expect(frames[0].querySelector('button[aria-expanded]')).toBeNull();
    expect(frames.map((f) => !!f.querySelector('.scope-divider'))).toEqual([false, false, false, true]);
    expect(root.querySelector('.scope-divider')!.textContent!.trim()).toBe('Reached only with $parent');
    expect(frames[3].classList.contains('beyond')).toBe(true);
    expect(frames[1].querySelector('button[aria-expanded]')!.getAttribute('aria-expanded')).toBe('false');
    expect(frames[2].querySelector('button[aria-expanded]')!.getAttribute('aria-expanded')).toBe('true');
    const hidden = frames[2].querySelector('.row-tag')!;
    expect(hidden.textContent).toBe('hidden');
    expect(hidden.getAttribute('title')).toBe('A nearer scope also has user; bindings read that one.');
    expect(controlNames(frames[2], '.scope-rows')).toEqual(['Copy user', 'More actions for user']);
    frames[2].querySelector<HTMLButtonElement>('.scope-select')!.click();
    expect(selectComponent.mock.calls).toEqual([['aui-1']]);
    await stop(true);
  });

  it('copies a value and logs the focused one with Alt+L, by the scope it is in', async () => {
    const rows = [{ name: 'user', value: 'Object {}', type: 'object', canExpand: true, debugId: 7 }];
    const logValue = mock().mockResolvedValue({ ok: true, found: true });
    const copyValue = mock().mockResolvedValue('{"a":1}');
    const writeText = mock().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const host = stubDebugHost({ getScopeChain: mock().mockResolvedValue({ frames: [chain.frames[0], { ...chain.frames[2], rows }, { ...chain.frames[3], rows: [{ ...rows[0], debugId: 8 }] }] }), logValue, copyValue });
    const { appHost, section, stop } = await render(host);
    document.body.append(appHost);
    const [inApp, outside] = [...section()!.querySelectorAll<HTMLElement>('.scope-rows .property-row')];
    for (const row of [inApp, outside]) {
      row.focus();
      row.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', key: 'l', altKey: true, bubbles: true, cancelable: true }));
      await settle();
    }
    expect(logValue.mock.calls).toEqual([[7, 'app.user'], [8, 'Scope chain user']]);
    inApp.querySelector<HTMLButtonElement>('[aria-label="Copy user"]')!.click();
    await settle();
    expect([copyValue.mock.calls, writeText.mock.calls]).toEqual([[[7]], [['{\n  "a": 1\n}']]]);
    appHost.remove();
    await stop(true);
  });

  it('asks for a node chain for an Elements selection that is not a component', async () => {
    const host = stubDebugHost({ getScopeChain: mock().mockResolvedValue({ frames: chain.frames.slice(1) }) });
    const component = { ...ci('binding context', '__binding_context__'), __auDevtoolsDomPath: 'html > body:nth-of-type(1) > li:nth-of-type(2)' } as IControllerInfo;
    const { section, stop } = await render(host, component);
    expect(host.getScopeChain).toHaveBeenCalledWith({ nodeId: 'html > body:nth-of-type(1) > li:nth-of-type(2)' });
    expect(section()!.querySelector('.scope-intro')!.textContent!.trim()).toBe('Bindings on <li> look up names in these scopes, nearest first.');
    await stop(true);
  });

  it('asks for a node chain for an Elements selection inside a component', async () => {
    const host = stubDebugHost({ getScopeChain: mock().mockResolvedValue(chain) });
    const component = { ...ci('message-log', 'aui-7'), instanceId: 'aui-7', __auDevtoolsDomPath: 'html > body:nth-of-type(1) > li:nth-of-type(2)' } as IControllerInfo;
    const { section, stop } = await render(host, component, 'li');
    expect(host.getScopeChain).toHaveBeenCalledWith({ nodeId: 'html > body:nth-of-type(1) > li:nth-of-type(2)' });
    expect(section()!.querySelector('.scope-intro')!.textContent!.trim()).toBe('Bindings on <li> look up names in these scopes, nearest first.');
    await stop(true);
  });

  it('shows the error with Retry and loads again', async () => {
    const host = stubDebugHost({ getScopeChain: mock().mockResolvedValue({ error: 'boom' }) });
    const { section, stop } = await render(host);
    const retry = [...section()!.querySelectorAll('button')].find((b) => b.textContent!.includes('Retry'))!;
    host.getScopeChain.mockResolvedValue(chain);
    retry.click();
    await settle();
    expect(host.getScopeChain).toHaveBeenCalledTimes(2);
    expect(section()!.querySelectorAll('.scope-frame')).toHaveLength(4);
    await stop(true);
  });
});

describe('InspectorView member sources (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const definition = {
    name: 'counter', aliases: [], containerless: false, shadow: 'none', hasSlots: false, capture: false, dependencies: [], hasType: true,
    watches: [{ expression: 'value', callback: 'onValue', callbackIsMember: true }, { expression: 'function', callback: 'logTotal', callbackIsMember: false }],
  };
  const template = {
    controllers: [],
    bindings: [
      { id: 'binding-0', type: 'listener', expression: 'increment()', target: 'click', value: undefined, valueType: 'undefined', mode: 'toView', isBound: true, member: 'increment' },
      { id: 'binding-1', type: 'listener', expression: 'count = 1', target: 'click', value: undefined, valueType: 'undefined', mode: 'toView', isBound: true },
    ],
  };

  async function render(overrides: Record<string, any> = {}) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, computed: true, definition: true, template: true }));
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = stubDebugHost({
      getComputedProperties: mock().mockResolvedValue([{ name: 'doubled', hasGetter: true, hasSetter: false }]),
      getDefinition: mock().mockResolvedValue(definition),
      getTemplateSnapshot: mock().mockResolvedValue(template),
      openMemberSource: mock().mockResolvedValue(true),
      openWatchSource: mock().mockResolvedValue(true),
      openInEditor: mock().mockResolvedValue({ ok: true, message: 'Opened' }),
      viteBase: mock().mockResolvedValue(null),
      ...overrides,
    });
    const App = class {
      component: IControllerInfo | null = { ...ci('counter', 'aui-4'), instanceId: 'aui-4' };
      version = 2;
      contextTag: string | null = null;
      own: ElementBinding[] = [];
    };
    const container = DI.createContainer();
    container.register(Registration.instance(SidebarDebugHost, host));
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    const fixture = createFixture(
      '<inspector-view component.bind="component" aurelia-version.bind="version" context-tag.bind="contextTag" own-bindings.bind="own"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IEditorOpener, container.get(IEditorOpener))]
    );
    await fixture.startPromise;
    await settle();
    const button = (label: string) => fixture.appHost.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    return Object.assign(fixture, { button, host });
  }

  it('opens a Computed getter in Sources and in the editor, and shows a failure in the section', async () => {
    const { appHost, button, host, stop } = await render({ openMemberSource: mock().mockResolvedValue({ error: 'nope' }) });
    expect(appHost.querySelector('.computed-row .open-actions')).not.toBeNull();
    button('Open doubled in Sources')!.click();
    await settle();
    expect(host.openMemberSource).toHaveBeenCalledWith('aui-4', 'doubled');
    expect(appHost.querySelector('[data-section="computed"]')!.parentElement!.querySelector('.hook-error[role="alert"]')!.textContent!.trim()).toBe('Could not open doubled in Sources: nope');
    expect(button('Open doubled in editor')!.title).toBe('Open doubled in JetBrains IDEs');
    button('Open doubled in editor')!.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toMatchObject({ kind: 'member', id: 'aui-4', member: 'doubled' });
    await stop(true);
  });

  it('expands Definition › Watches to one line per watch with its own source', async () => {
    const { appHost, button, host, stop } = await render();
    const toggle = appHost.querySelector<HTMLButtonElement>('button.definition-row')!;
    expect([toggle.textContent!.replace(/\s+/g, ' ').trim(), toggle.getAttribute('aria-expanded')]).toEqual(['Watches: 2', 'false']);
    expect(appHost.querySelectorAll('.watch-row')).toHaveLength(0);
    toggle.click();
    await settle();
    expect([...appHost.querySelectorAll('.watch-row')].map((row) => row.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['value onValue()', 'function logTotal()']);
    button('Open watch callback onValue in Sources')!.click();
    button('Open watch callback logTotal in Sources')!.click();
    await settle();
    expect(host.openMemberSource).toHaveBeenCalledWith('aui-4', 'onValue');
    expect(host.openWatchSource).toHaveBeenCalledWith('aui-4', 1);
    expect(button('Open watch callback logTotal in editor')!.title).toBe('Open watch callback logTotal in JetBrains IDEs');
    button('Open watch callback logTotal in editor')!.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toMatchObject({ kind: 'watch', id: 'aui-4', index: 1 });
    await stop(true);
  });

  it('shows a listener row without a mode and its detail as Value only', async () => {
    const bindings = [...template.bindings, { id: 'binding-2', type: 'property', expression: 'name', target: 'value', value: 'x', valueType: 'string', mode: 'twoWay', isBound: false }];
    const { appHost, stop } = await render({ getTemplateSnapshot: mock().mockResolvedValue({ ...template, bindings }) });
    const rows = [...appHost.querySelectorAll('.binding-row')];
    expect(rows.map((row) => row.querySelector('.binding-mode')?.textContent?.trim() ?? null)).toEqual([null, null, 'twoWay']);
    rows[0].querySelector<HTMLButtonElement>('button.binding-head')!.click();
    rows[2].querySelector<HTMLButtonElement>('button.binding-head')!.click();
    await settle();
    const labels = (row: Element) => [...row.querySelectorAll('.detail-label')].map((el) => el.textContent);
    expect([labels(rows[0]), labels(rows[2])]).toEqual([['Value'], ['Value', 'Bound']]);
    expect(rows[2].querySelectorAll('.detail-value')[1].textContent).toBe('no');
    await stop(true);
  });

  it('puts the Template rows that bind the Elements selection first, edged, titled and described', async () => {
    const extra = (id: string, target: string) => ({ id, type: 'property', expression: 'value', target, value: 1, valueType: 'number', mode: 'toView', isBound: true });
    const bindings = [...template.bindings, extra('binding-2', 'title'), extra('binding-3', 'disabled')];
    const { appHost, component, stop } = await render({ getTemplateSnapshot: mock().mockResolvedValue({ ...template, bindings }) });
    const rows = () => [...appHost.querySelectorAll('.binding-row')].map((row) => [row.getAttribute('data-binding-id'), row.classList.contains('on-selection'), row.querySelector('.binding-target')!.getAttribute('title'), row.querySelector('.binding-head')!.getAttribute('aria-description')]);
    expect(rows()).toEqual([['binding-0', false, null, null], ['binding-1', false, null, null], ['binding-2', false, null, null], ['binding-3', false, null, null]]);

    component.contextTag = 'button.increment';
    component.own = [{ id: 'binding-2', type: 'property', expression: 'value', target: 'title' }, { type: 'listener', expression: 'save()', target: 'click' }, { id: 'binding-3', type: 'property', expression: 'value', target: 'disabled' }];
    await settle();
    const title = 'Binds button.increment, the selected element';
    expect(rows()).toEqual([['binding-2', true, title, title], ['binding-3', true, title, title], ['binding-0', false, null, null], ['binding-1', false, null, null]]);
    const css = await Bun.file('src/sidebar/styles/inspector-internals.css').text();
    expect(css).toContain('.binding-row.on-selection { box-shadow: inset var(--space-1) 0 0 var(--accent); }');
    expect(css).not.toMatch(/.binding-row.on-selection[^}]*background/);

    component.contextTag = null;
    await settle();
    expect(rows().map(([id, marked]) => [id, marked])).toEqual([['binding-0', false], ['binding-1', false], ['binding-2', false], ['binding-3', false]]);
    await stop(true);
  });

  it('gives only a Template listener with a member its source buttons', async () => {
    const { appHost, button, host, stop } = await render();
    const rows = [...appHost.querySelectorAll('.binding-row')];
    expect(rows.map((row) => row.querySelectorAll('.open-actions button').length)).toEqual([2, 0]);
    expect(button('Open increment in editor')!.title).toBe('Open increment in JetBrains IDEs');
    button('Open increment in Sources')!.click();
    await settle();
    expect(host.openMemberSource).toHaveBeenCalledWith('aui-4', 'increment');
    expect(rows[0].querySelector('button.binding-head')!.getAttribute('aria-expanded')).toBe('false');
    await stop(true);
  });

  it('makes the binding and controller row heads buttons with no button inside', async () => {
    const controllers = [{ id: 'c-1', type: 'if', name: 'if', expression: 'shown', isActive: true, condition: true }];
    const { appHost, stop } = await render({ getTemplateSnapshot: mock().mockResolvedValue({ ...template, controllers }) });
    const heads = [...appHost.querySelectorAll<HTMLElement>('.binding-head, .controller-head')];
    expect(heads.map((h) => [h.tagName, h.getAttribute('type'), h.getAttribute('aria-expanded'), h.querySelectorAll('button').length])).toEqual([
      ['BUTTON', 'button', 'false', 0],
      ['BUTTON', 'button', 'false', 0],
      ['BUTTON', 'button', 'false', 0],
    ]);
    heads[2].click();
    await settle();
    expect([heads[2].getAttribute('aria-expanded'), appHost.querySelectorAll('.controller-row .detail').length]).toEqual(['true', 1]);
    await stop(true);
  });
});

describe('InspectorView open template (rendered)', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  const TEMPLATE = { file: { relative: 'src/components/user-card.html' }, url: 'http://app.test/src/components/user-card.$au.ts', line: 1, column: 1 };
  const definition = { name: 'user-card', aliases: [], containerless: false, shadow: 'none', hasSlots: false, capture: false, dependencies: [], watches: [] };

  async function render(found: typeof TEMPLATE | null, sections: Record<string, boolean> = { internals: true, definition: true }) {
    localStorage.clear();
    localStorage.setItem('au-devtools.sections', JSON.stringify(sections));
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = stubDebugHost({
      findTemplate: mock().mockResolvedValue(found),
      openTemplateInSources: mock().mockResolvedValue(true),
      getDefinition: mock().mockResolvedValue(definition),
      highlight: mock().mockResolvedValue(true),
    });
    const App = class {
      component: IControllerInfo | null = { ...ci('user-card', 'aui-4'), instanceId: 'aui-4' };
      nodeType = 'custom-element';
    };
    const container = DI.createContainer();
    container.register(Registration.instance(SidebarDebugHost, host));
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    const fixture = createFixture(
      '<inspector-view component.bind="component" node-type.bind="nodeType"></inspector-view>',
      App,
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IEditorOpener, container.get(IEditorOpener))]
    );
    await fixture.startPromise;
    await settle();
    return Object.assign(fixture, { host });
  }

  async function renderWithMenu(found: typeof TEMPLATE | null) {
    const fixture = await render(found);
    fixture.appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await settle();
    return fixture;
  }

  it('looks the template up only once More actions opens, and once per component', async () => {
    const { appHost, host, stop } = await render(TEMPLATE, { internals: true });
    expect(host.findTemplate).not.toHaveBeenCalled();
    const more = appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!;
    more.click();
    await settle();
    expect(menuItemNamed(appHost, 'Open template in editor')).not.toBeNull();
    more.click();
    await settle();
    more.click();
    await settle();
    expect(host.findTemplate).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('looks the template up when Definition is expanded', async () => {
    const { appHost, host, stop } = await render(TEMPLATE, { internals: true });
    appHost.querySelector<HTMLButtonElement>('[data-section="definition"]')!.click();
    await settle();
    expect(host.findTemplate).toHaveBeenCalledTimes(1);
    expect(appHost.querySelectorAll('.template-file-row').length).toBe(1);
    await stop(true);
  });

  it('keeps the template when the same component is picked again', async () => {
    const { appHost, host, component, stop } = await renderWithMenu(TEMPLATE);
    expect(host.findTemplate).toHaveBeenCalledTimes(1);
    component.component = { ...ci('user-card', 'aui-4'), instanceId: 'aui-4' };
    await settle();
    expect(host.findTemplate).toHaveBeenCalledTimes(1);
    expect(appHost.querySelectorAll('.template-file-row').length).toBe(1);
    await stop(true);
  });

  it('does not look a template up for a custom attribute', async () => {
    const { appHost, host, component, stop } = await render(TEMPLATE, { internals: true });
    component.nodeType = 'custom-attribute';
    component.component = { ...ci('tooltip', 'aui-9'), instanceId: 'aui-9' };
    await settle();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await settle();
    expect(host.findTemplate).not.toHaveBeenCalled();
    await stop(true);
  });

  it('Hidden without a template: neither entry is rendered', async () => {
    const { appHost, host, stop } = await renderWithMenu(null);
    expect(host.findTemplate).toHaveBeenCalledWith('aui-4', 'user-card');
    expect(menuItemNamed(appHost, 'Open template in Sources')).toBeNull();
    expect(menuItemNamed(appHost, 'Open template in editor')).toBeNull();
    expect(appHost.querySelectorAll('.template-file-row').length).toBe(0);
    await stop(true);
  });

  it('Compiled module only: Open template in editor without the Sources entry or row action', async () => {
    const { appHost, stop } = await renderWithMenu({ file: TEMPLATE.file, line: 1, column: 1 } as typeof TEMPLATE);
    expect(menuItemNamed(appHost, 'Open template in Sources')).toBeNull();
    expect(menuItemNamed(appHost, 'Open template in editor')).not.toBeNull();
    const labels = [...appHost.querySelectorAll('.template-file-row .open-actions button')].map((button) => button.getAttribute('aria-label'));
    expect(labels).toEqual(['Open template user-card.html in editor']);
    await stop(true);
  });

  it('opens the found template in Sources and in the editor, from More actions and from Definition', async () => {
    const { appHost, host, stop } = await renderWithMenu(TEMPLATE);
    menuItemNamed(appHost, 'Open template in Sources')!.click();
    await settle();
    expect(host.openTemplateInSources).toHaveBeenCalledWith(TEMPLATE.url);
    appHost.querySelector<HTMLButtonElement>('button[aria-label="More actions"]')!.click();
    await tasksSettled();
    menuItemNamed(appHost, 'Open template in editor')!.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'template', file: TEMPLATE.file });
    const row = appHost.querySelector('.template-file-row')!;
    expect(row.textContent!.replace(/\s+/g, ' ').trim()).toBe('Template: user-card.html');
    const labels = [...row.querySelectorAll('.open-actions button')].map((button) => button.getAttribute('aria-label'));
    expect(labels).toEqual(['Open template user-card.html in Sources', 'Open template user-card.html in editor']);
    await stop(true);
  });

  it('says when Sources could not open the template', async () => {
    const { appHost, host, stop } = await renderWithMenu(TEMPLATE);
    host.openTemplateInSources.mockResolvedValue({ error: 'DevTools has not loaded user-card.$au.ts. Reload the page with DevTools open and try again.' });
    menuItemNamed(appHost, 'Open template in Sources')!.click();
    await settle();
    expect(appHost.querySelector('.notice-error[role="alert"]')!.textContent).toContain('Could not open the template in Sources: DevTools has not loaded user-card.$au.ts.');
    await stop(true);
  });
});

describe('InspectorView force line', () => {
  const elements = Promise.all([
    defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
    defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  ]);
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  };
  async function render(host: ReturnType<typeof stubDebugHost>, component: IControllerInfo) {
    localStorage.clear();
    const fixture = createFixture(
      '<inspector-view component.bind="component" node-type="custom-attribute"></inspector-view>',
      class { component = component; },
      [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
    );
    await fixture.startPromise;
    await settle();
    return fixture;
  }
  const choices = (root: Element) => [...root.querySelectorAll('.force-line .force-choice')].map((b) => `${b.textContent!.trim()}:${b.getAttribute('aria-pressed')}`);
  const restore = (root: Element) => root.querySelector<HTMLButtonElement>('.force-line .force-restore')!;
  const ifInfo = (forced: number | null): IControllerInfo => ({ ...ci('if', 'aui-7'), instanceId: 'aui-7', force: { kind: 'if', choices: ['Show', 'Hide'], forced } });

  it('shows Show and Hide for an if, forces one and enables Restore only while forced', async () => {
    const host = stubDebugHost({
      forceBranch: mock().mockResolvedValue({ ok: true, force: { kind: 'if', choices: ['Show', 'Hide'], forced: 1 } }),
      restoreBranch: mock().mockResolvedValue({ ok: true, force: { kind: 'if', choices: ['Show', 'Hide'], forced: null } }),
    });
    const { appHost, stop } = await render(host, ifInfo(null));
    expect(choices(appHost)).toEqual(['Show:false', 'Hide:false']);
    expect(restore(appHost).disabled).toBe(true);
    appHost.querySelectorAll<HTMLButtonElement>('.force-line .force-choice')[1].click();
    await settle();
    expect(host.forceBranch).toHaveBeenCalledWith('aui-7', 1);
    expect(choices(appHost)).toEqual(['Show:false', 'Hide:true']);
    expect(restore(appHost).disabled).toBe(false);
    restore(appHost).click();
    await settle();
    expect(host.restoreBranch).toHaveBeenCalledWith('aui-7');
    expect(restore(appHost).disabled).toBe(true);
    await stop(true);
  });

  it('offers Pending, Resolved and Rejected for a promise', async () => {
    const { appHost, stop } = await render(stubDebugHost(), { ...ci('promise'), instanceId: 'aui-8', force: { kind: 'promise', choices: ['Pending', 'Resolved', 'Rejected'], forced: 2 } });
    expect(choices(appHost)).toEqual(['Pending:false', 'Resolved:false', 'Rejected:true']);
    await stop(true);
  });

  it('offers a case picker for a switch', async () => {
    const host = stubDebugHost({ forceBranch: mock().mockResolvedValue({ ok: true, force: { kind: 'switch', choices: ['first', 'second'], forced: 1 } }) });
    const { appHost, stop } = await render(host, { ...ci('switch'), instanceId: 'aui-9', force: { kind: 'switch', choices: ['first', 'second'], forced: null } });
    const select = appHost.querySelector<HTMLSelectElement>('.force-line select')!;
    expect([...select.options].map((o) => o.textContent!.trim())).toEqual(['As the app sets it', 'first', 'second']);
    select.selectedIndex = 2;
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(host.forceBranch).toHaveBeenCalledWith('aui-9', 1);
    expect(restore(appHost).disabled).toBe(false);
    await stop(true);
  });

  it('restores a forced switch when the picker goes back to As the app sets it', async () => {
    const host = stubDebugHost({ restoreBranch: mock().mockResolvedValue({ ok: true, force: { kind: 'switch', choices: ['first', 'second'], forced: null } }) });
    const { appHost, stop } = await render(host, { ...ci('switch'), instanceId: 'aui-9', force: { kind: 'switch', choices: ['first', 'second'], forced: 1 } });
    const select = appHost.querySelector<HTMLSelectElement>('.force-line select')!;
    select.selectedIndex = 0;
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(host.restoreBranch).toHaveBeenCalledWith('aui-9');
    expect(host.forceBranch).not.toHaveBeenCalled();
    expect(restore(appHost).disabled).toBe(true);
    await stop(true);
  });

  it('shows no force line for other components and says why a force failed', async () => {
    const host = stubDebugHost({ forceBranch: mock().mockResolvedValue({ error: 'This branch has no binding, so it could not be restored. It is not forced.' }) });
    const plain = await render(host, ci('user-card'));
    expect(!!plain.appHost.querySelector('.force-line')).toBe(false);
    await plain.stop(true);
    const { appHost, stop } = await render(host, ifInfo(null));
    appHost.querySelector<HTMLButtonElement>('.force-line .force-choice')!.click();
    await settle();
    expect(appHost.querySelector('.force-error')?.textContent).toContain('It is not forced.');
    await stop(true);
  });
});

describe('kindTagged', () => {
  it('Getter and setter row: returns a tagged copy and leaves the hook answer as it was', () => {
    const answer = { name: 'total', hasGetter: true, hasSetter: true, observe: 'none', row: { name: 'total', value: 1, type: 'number' } } as any;
    const shown = kindTagged(answer);
    expect(shown.observe).toBeUndefined();
    expect('observe' in shown).toBe(false);
    expect(shown.row?.tag?.text).toBe('get set');
    expect(shown.row?.observe).toBeUndefined();
    expect(answer.observe).toBe('none');
    expect(answer.row.tag).toBeUndefined();
  });

  it('keeps an observe kind other than none on the copy and its row', () => {
    const shown = kindTagged({ name: 'n', hasGetter: true, hasSetter: true, observe: 'dirty', row: { name: 'n', value: 1, type: 'number' } } as any);
    expect(shown.observe).toBe('dirty');
    expect(shown.row?.observe).toBe('dirty');
  });
});
