import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { HighlightService, IHighlightService } from '@/sidebar/highlight-service';
import { HighlightSource } from '@/sidebar/components/highlight-source';
import { TreeView } from '@/sidebar/components/tree-view';
import { ComponentSearch } from '@/sidebar/components/component-search';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import * as preferences from '@/sidebar/preferences';
import { defineElement } from './helpers';

let frames: FrameRequestCallback[];
const runFrame = () => {
  const pending = frames;
  frames = [];
  pending.forEach((cb) => cb(0));
};

let debugHost: { highlight: ReturnType<typeof mock>; searchComponents?: any; selectComponentByKey?: any };
const sent = () => debugHost.highlight.mock.calls.map(([id]) => id);

beforeEach(() => {
  localStorage.clear();
  frames = [];
  spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => (frames.push(cb), frames.length));
  spyOn(window, 'cancelAnimationFrame').mockImplementation((id: number) => void (frames[id - 1] = () => {}));
  debugHost = { highlight: mock().mockResolvedValue(true) };
});

afterEach(() => {
  mock.restore();
});

async function render(template: string, component: object = {}, deps: unknown[] = []) {
  const fixture = createFixture(template, class {
    constructor() {
      Object.assign(this, component);
    }
  }, [HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, debugHost), ...deps]);
  await fixture.startPromise;
  document.body.appendChild(fixture.appHost);
  return {
    appHost: fixture.appHost,
    service: fixture.container.get(IHighlightService),
    component: fixture.component as any,
    stop: fixture.stop,
  };
}

const fire = (el: Element, type: string, init: EventInit & { relatedTarget?: EventTarget | null } = {}) =>
  el.dispatchEvent(type.startsWith('mouse') ? new MouseEvent(type, init) : new FocusEvent(type, init));

describe('highlight-source', () => {
  const rows = `<div repeat.for="id of ids" class="row" tabindex="0" highlight-source.bind="id"></div><button class="plain">x</button>`;

  it('requests the id on mouseenter and focus, null on mouseleave and blur', async () => {
    const { appHost, stop } = await render(rows, { ids: ['a', 'b'] });
    const [a] = appHost.querySelectorAll('.row');
    fire(a, 'mouseenter');
    runFrame();
    fire(a, 'mouseleave');
    runFrame();
    fire(a, 'focus');
    runFrame();
    fire(a, 'blur', { relatedTarget: appHost.querySelector('.plain') });
    runFrame();
    expect(sent()).toEqual(['a', null, 'a', null]);
    await stop(true);
  });

  it('forgets the id of a hovered and focused row that loses it', async () => {
    const { appHost, component, stop } = await render(`<div class="row" tabindex="0" highlight-source.bind="id"></div>`, { id: 'a' });
    const row = appHost.querySelector('.row')!;
    fire(row, 'focus');
    fire(row, 'mouseenter');
    runFrame();
    component.id = null;
    await tasksSettled();
    runFrame();
    fire(row, 'mouseleave');
    fire(row, 'mouseenter');
    runFrame();
    expect(sent()).toEqual(['a', null]);
    await stop(true);
  });

  it('does not clear when focus moves to another source', async () => {
    const { appHost, stop } = await render(rows, { ids: ['a', 'b'] });
    const [a, b] = appHost.querySelectorAll('.row');
    fire(a, 'focus');
    runFrame();
    fire(a, 'blur', { relatedTarget: b });
    fire(b, 'focus');
    runFrame();
    expect(sent()).toEqual(['a', 'b']);
    await stop(true);
  });

  it('sends one eval per frame with the last of 20 ids', async () => {
    const ids = Array.from({ length: 20 }, (_, i) => `aui-${i + 1}`);
    const { appHost, stop } = await render(rows, { ids });
    appHost.querySelectorAll('.row').forEach((row) => fire(row, 'mouseenter'));
    runFrame();
    expect(sent()).toEqual(['aui-20']);
    await stop(true);
  });

  it('lets the pointer win over focus and falls back to the focused row', async () => {
    const { appHost, stop } = await render(rows, { ids: ['a', 'b'] });
    const [a, b] = appHost.querySelectorAll('.row');
    fire(b, 'focus');
    runFrame();
    debugHost.highlight.mockClear();
    fire(a, 'mouseenter');
    runFrame();
    fire(a, 'mouseleave');
    runFrame();
    expect(sent()).toEqual(['a', 'b']);
    await stop(true);
  });

  it('sends nothing when the hover setting is off', async () => {
    localStorage.setItem('au-devtools.hoverHighlight', 'false');
    const readPref = spyOn(preferences, 'readPref');
    const { appHost, stop } = await render(rows, { ids: ['a'] });
    const [a] = appHost.querySelectorAll('.row');
    fire(a, 'mouseenter');
    fire(a, 'focus');
    runFrame();
    expect(debugHost.highlight).not.toHaveBeenCalled();
    expect(readPref).toHaveBeenCalledWith('au-devtools.hoverHighlight', preferences.parseBoolean, true);
    await stop(true);
  });

  it('stays on when localStorage throws', async () => {
    const getItem = spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const { appHost, stop } = await render(rows, { ids: ['a'] });
    fire(appHost.querySelector('.row')!, 'mouseenter');
    runFrame();
    expect(sent()).toEqual(['a']);
    getItem.mockRestore();
    await stop(true);
  });

  it('requests nothing for a row without a componentId', async () => {
    const { appHost, stop } = await render(rows, { ids: [null] });
    const row = appHost.querySelector('.row')!;
    fire(row, 'mouseenter');
    fire(row, 'focus');
    runFrame();
    expect(debugHost.highlight).not.toHaveBeenCalled();
    await stop(true);
  });

  it('clears when the hovered row is removed', async () => {
    const { appHost, component, stop } = await render(rows, { ids: ['a', 'b'] });
    fire(appHost.querySelector('.row')!, 'mouseenter');
    runFrame();
    component.ids = ['b'];
    await tasksSettled();
    runFrame();
    expect(sent()).toEqual(['a', null]);
    await stop(true);
  });

  it('clear() sends null at once and drops a pending frame', () => {
    const service = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(HighlightService);
    service.enter('a');
    service.clear();
    runFrame();
    expect(sent()).toEqual([null]);
  });
});

describe('highlight sources on every surface', () => {
  it('tree rows (hover and roving focus) go through the shared service', async () => {
    const element = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
    const nodes = [{ id: 'app', label: 'app', children: [{ id: 'aui-2', label: 'counter', children: [] }] }];
    const { appHost, service, stop } = await render('<tree-view nodes.bind="nodes"></tree-view>', { nodes }, [element]);
    const enter = spyOn(service, 'enter');
    const focus = spyOn(service, 'focus');
    const row = appHost.querySelector<HTMLElement>('#tree-aui-2')!;
    fire(row, 'mouseenter');
    const first = appHost.querySelector<HTMLElement>('#tree-app')!;
    first.focus();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    runFrame();
    expect(enter).toHaveBeenCalledWith('aui-2');
    expect(focus).toHaveBeenLastCalledWith('aui-2');
    expect(sent().at(-1)).toEqual('aui-2');
    await stop(true);
  });

  it('breadcrumb crumbs go through the shared service', async () => {
    const html = readFileSync(resolvePath(__dirname, '..', 'src/panel/tabs/components-tab.html'), 'utf8');
    const nav = html.match(/<nav[\s\S]*?<\/nav>/)![0];
    const breadcrumb = [{ id: 'aui-1', name: 'app' }, { id: 'aui-2', name: 'counter' }];
    const { appHost, service, stop } = await render(nav, { breadcrumb, selectComponent() {} });
    const enter = spyOn(service, 'enter');
    appHost.querySelectorAll('.crumb').forEach((crumb) => fire(crumb, 'mouseenter'));
    expect(enter.mock.calls).toEqual([['aui-1'], ['aui-2']]);
    expect([...appHost.querySelectorAll('.crumb')].map((c) => c.tagName)).toEqual(['BUTTON', 'BUTTON']);
    expect(appHost.querySelector('[aria-current]')).toBeNull();
    expect(appHost.querySelector('nav')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('app › counter ›');
    await stop(true);
  });

  it('search options highlight on hover and on aria-activedescendant moves', async () => {
    const element = await defineElement('component-search', ComponentSearch, 'src/sidebar/components/component-search.html');
    debugHost.searchComponents = mock().mockResolvedValue([
      { key: 'aui-1', name: 'user-card', type: 'custom-element' },
      { key: 'aui-2', name: 'user-card', type: 'custom-element' },
    ]);
    debugHost.selectComponentByKey = mock();
    const { appHost, service, stop } = await render('<component-search></component-search>', {}, [element]);
    const enter = spyOn(service, 'enter');
    const focus = spyOn(service, 'focus');
    const input = appHost.querySelector('input')!;
    input.focus();
    input.value = 'user';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    await tasksSettled();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(focus).toHaveBeenLastCalledWith('aui-2');
    fire(appHost.querySelector('#search-opt-aui-1')!, 'mouseenter');
    expect(enter).toHaveBeenCalledWith('aui-1');
    await stop(true);
  });
});
