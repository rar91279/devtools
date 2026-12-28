import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { TabBar, overflowingTabs } from '@/sidebar/components/tab-bar';
import { defineElement } from './helpers';

const TabBarElement = await defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html');
const TABS = ['Components', 'Timeline', 'Router', 'Services', 'Store', 'Messaging'].map((label) => ({ id: label.toLowerCase(), label }));

async function render(active = 'components') {
  const App = class {
    tabs = TABS;
    active = active;
  };
  const fixture = createFixture('<tab-bar tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
    TabBarElement,
    Registration.instance(IPlatform, PLATFORM),
  ]);
  await fixture.startPromise;
  return fixture;
}

const tabs = (root: Element) => [...root.querySelectorAll('[role="tab"]')] as HTMLElement[];
const selected = (root: Element) => tabs(root).find((tab) => tab.getAttribute('aria-selected') === 'true')!;

async function press(target: HTMLElement, key: string) {
  const used = !target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  await tasksSettled();
  return used;
}

describe('tab-bar', () => {
  it('renders the tabs with roles, ids and one tab stop', async () => {
    const { appHost, stop } = await render();
    expect(appHost.querySelectorAll('[role="tablist"]')).toHaveLength(1);
    expect(tabs(appHost).map((tab) => tab.textContent!.trim())).toEqual(TABS.map((tab) => tab.label));
    expect(tabs(appHost)[1].id).toBe('tab-timeline');
    expect(tabs(appHost)[1].getAttribute('aria-controls')).toBe('panel-timeline');
    expect(selected(appHost).id).toBe('tab-components');
    expect(tabs(appHost).map((tab) => tab.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1', '-1', '-1']);
    await stop(true);
  });

  it('shows each tab title as its tooltip', async () => {
    const App = class {
      tabs = [{ id: 'timeline', label: 'Timeline', title: 'Timeline: events over time' }, { id: 'store', label: 'Store' }];
      active = 'timeline';
    };
    const { appHost, stop } = createFixture('<tab-bar tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
      TabBarElement,
      Registration.instance(IPlatform, PLATFORM),
    ]);
    expect(tabs(appHost).map((tab) => tab.getAttribute('title'))).toEqual(['Timeline: events over time', null]);
    await stop(true);
  });

  it('moves focus and selection with ArrowRight and ArrowLeft', async () => {
    const { appHost, component, stop } = await render();
    tabs(appHost)[0].focus();
    await press(tabs(appHost)[0], 'ArrowRight');
    expect(selected(appHost).id).toBe('tab-timeline');
    expect(document.activeElement).toBe(tabs(appHost)[1]);
    expect((component as any).active).toBe('timeline');
    expect(tabs(appHost)[0].getAttribute('aria-selected')).toBe('false');
    expect(tabs(appHost)[1].getAttribute('tabindex')).toBe('0');

    await press(tabs(appHost)[1], 'ArrowLeft');
    expect(selected(appHost).id).toBe('tab-components');
    expect(document.activeElement).toBe(tabs(appHost)[0]);
    await stop(true);
  });

  it('wraps and supports Home and End', async () => {
    const { appHost, stop } = await render('messaging');
    await press(tabs(appHost)[5], 'ArrowRight');
    expect(selected(appHost).id).toBe('tab-components');
    await press(tabs(appHost)[0], 'ArrowLeft');
    expect(selected(appHost).id).toBe('tab-messaging');
    await press(tabs(appHost)[5], 'Home');
    expect(selected(appHost).id).toBe('tab-components');
    await press(tabs(appHost)[0], 'End');
    expect(selected(appHost).id).toBe('tab-messaging');
    await stop(true);
  });

  it('has no dropdown and no More tabs button while every tab fits', async () => {
    const { appHost, stop } = await render();
    expect(appHost.querySelector('.tab-menu-btn')).toBeNull();
    expect(appHost.querySelector('[aria-label="More tabs"]')).toBeNull();
    expect(tabs(appHost).filter((tab) => tab.hidden)).toHaveLength(0);
    await stop(true);
  });
});

describe('overflowingTabs', () => {
  it('keeps every tab when they fit', () => {
    expect(overflowingTabs([100, 100, 100], 300, 28, 0)).toEqual([]);
  });

  it('moves the tabs that do not fit, from the end, leaving room for the More tabs button', () => {
    expect(overflowingTabs([100, 100, 100, 100, 100, 100], 400, 28, 0)).toEqual([3, 4, 5]);
  });

  it('keeps the active tab in the bar and moves the tabs before it instead', () => {
    expect(overflowingTabs([100, 100, 100, 100, 100, 100], 400, 28, 5)).toEqual([2, 3, 4]);
  });
});

async function renderNarrow(active = 'components', barWidth = 400, tabWidth = 100) {
  const App = class {
    tabs = TABS;
    active = active;
    bar: TabBar | null = null;
  };
  const fixture = createFixture('<tab-bar component.ref="bar" tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
    TabBarElement,
    Registration.instance(IPlatform, PLATFORM),
  ]);
  await fixture.startPromise;
  const host = fixture.appHost.querySelector('tab-bar') as HTMLElement;
  host.getBoundingClientRect = () => new DOMRect(0, 0, barWidth, 20);
  for (const tab of tabs(fixture.appHost)) tab.getBoundingClientRect = () => new DOMRect(0, 0, tabWidth, 20);
  fixture.component.bar!.layout();
  await tasksSettled();
  return fixture;
}

const more = (root: Element) => root.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
const shown = (root: Element) => tabs(root).filter((tab) => !tab.hidden).map((tab) => tab.id);

describe('tab-bar More tabs menu', () => {
  it('puts the tabs that do not fit into a "»" More tabs button', async () => {
    const { appHost, stop } = await renderNarrow();
    expect(shown(appHost)).toEqual(['tab-components', 'tab-timeline', 'tab-router']);
    expect(more(appHost).getAttribute('aria-label')).toBe('More tabs');
    expect(more(appHost).getAttribute('title')).toBe('More tabs');
    expect(more(appHost).textContent!.trim()).toBe('»');
    more(appHost).click();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('[role="menuitemradio"]')] as HTMLElement[];
    expect(items.map((item) => item.textContent!.trim())).toEqual(['Services', 'Store', 'Messaging']);
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false']);
    await stop(true);
  });

  it('keeps every tab in a bar exactly as wide as its tabs with a fraction of a pixel each', async () => {
    const { appHost, stop } = await renderNarrow('components', TABS.length * 35.6, 35.6);
    expect(shown(appHost)).toHaveLength(TABS.length);
    expect(more(appHost)).toBeNull();
    await stop(true);
  });

  it('selects a tab from the menu and shows it in the bar', async () => {
    const { appHost, component, stop } = await renderNarrow();
    more(appHost).click();
    await tasksSettled();
    ([...appHost.querySelectorAll('[role="menuitemradio"]')] as HTMLElement[])[2].click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await tasksSettled();
    expect(component.active).toBe('messaging');
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(shown(appHost)).toContain('tab-messaging');
    expect(shown(appHost)).toHaveLength(3);
    await stop(true);
  });

  it('moves from the last tab in the bar onto "»" with ArrowRight, and Escape closes the menu', async () => {
    const { appHost, component, stop } = await renderNarrow('router');
    await press(appHost.querySelector('#tab-router') as HTMLElement, 'ArrowRight');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More tabs');
    expect(component.active).toBe('router');
    more(appHost).click();
    await tasksSettled();
    await press(appHost.querySelector('[role="menuitemradio"]') as HTMLElement, 'Escape');
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More tabs');
    await stop(true);
  });
});

describe('tab-bar More tabs keys', () => {
  it('moves through the menu with the arrows, Home and End, and prevents the default of each key it uses', async () => {
    const { appHost, stop } = await renderNarrow();
    const outer = mock();
    appHost.addEventListener('keydown', outer);
    const focused = () => document.activeElement as HTMLElement;
    more(appHost).focus();
    expect(await press(more(appHost), 'ArrowDown')).toBe(true);
    expect(focused().textContent!.trim()).toBe('Services');
    for (const [key, label] of [['ArrowDown', 'Store'], ['ArrowUp', 'Services'], ['End', 'Messaging'], ['Home', 'Services']]) {
      expect([key, await press(focused(), key), focused().textContent!.trim()]).toEqual([key, true, label]);
    }
    expect([await press(focused(), 'Enter'), await press(focused(), ' ')]).toEqual([false, false]);
    outer.mockClear();
    expect(await press(focused(), 'Escape')).toBe(true);
    expect(outer).not.toHaveBeenCalled();
    expect([appHost.querySelector('[role="menu"]') === null, focused().getAttribute('aria-label')]).toEqual([true, 'More tabs']);
    expect(await press(more(appHost), 'ArrowLeft')).toBe(true);
    expect(selected(appHost).id).toBe('tab-router');
    await stop(true);
  });
});

describe('tab-bar recording dot', () => {
  it('shows a dot on a recording tab that screen readers call recording, and keeps its text', async () => {
    const { appHost, component, stop } = await render();
    (component as any).tabs = TABS.map((tab) => ({ ...tab, recording: tab.id === 'timeline' }));
    await tasksSettled();
    const dot = tabs(appHost)[1].querySelector('.recording-dot')!;
    expect([dot.getAttribute('role'), dot.getAttribute('aria-label'), dot.getAttribute('aria-hidden')]).toEqual(['img', 'recording', null]);
    expect(dot.getAttribute('title')).toBe('Timeline is recording');
    expect(tabs(appHost)[1].textContent!.trim()).toBe('Timeline');
    expect(tabs(appHost)[0].querySelector('.recording-dot')).toBeNull();
    await stop(true);
  });
});

describe('tab-bar groups', () => {
  const GROUPS: Record<string, string> = { overview: 'overview', components: 'inspect', services: 'inspect', resources: 'inspect', timeline: 'performance', profiler: 'performance', memory: 'performance', router: 'app', store: 'app', messaging: 'app' };
  const GROUPED = Object.entries(GROUPS).map(([id, group]) => ({ id, group, label: id[0].toUpperCase() + id.slice(1) }));

  async function renderGrouped(active: string, width: number) {
    const App = class {
      tabs = GROUPED;
      active = active;
      bar: TabBar | null = null;
    };
    const fixture = createFixture('<tab-bar component.ref="bar" tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
      TabBarElement,
      Registration.instance(IPlatform, PLATFORM),
    ]);
    await fixture.startPromise;
    const host = fixture.appHost.querySelector('tab-bar') as HTMLElement;
    host.getBoundingClientRect = () => new DOMRect(0, 0, width, 20);
    for (const tab of tabs(fixture.appHost)) tab.getBoundingClientRect = () => new DOMRect(0, 0, 100, 20);
    fixture.component.bar!.layout();
    await tasksSettled();
    return fixture;
  }

  const marked = (root: Element) => tabs(root).filter((tab) => !tab.hidden && tab.classList.contains('group-start')).map((tab) => tab.id);

  it('marks the first shown tab of each group but not the first tab', async () => {
    const { appHost, stop } = await renderGrouped('components', 2000);
    expect(marked(appHost)).toEqual(['tab-components', 'tab-timeline', 'tab-router']);
    await stop(true);
  });

  it('marks an active tab of a later group next to a tab of another group', async () => {
    const { appHost, stop } = await renderGrouped('messaging', 650);
    expect(tabs(appHost).filter((tab) => !tab.hidden).map((tab) => tab.id)).toEqual(['tab-overview', 'tab-components', 'tab-services', 'tab-resources', 'tab-timeline', 'tab-messaging']);
    expect(marked(appHost)).toEqual(['tab-components', 'tab-timeline', 'tab-messaging']);
    await stop(true);
  });

  it('keeps the tab list to tabs named by their labels', async () => {
    const { appHost, stop } = await renderGrouped('components', 2000);
    const list = appHost.querySelector('[role="tablist"]')!;
    expect([...list.querySelectorAll('[role]')].map((element) => element.getAttribute('role'))).toEqual(GROUPED.map(() => 'tab'));
    expect(tabs(appHost).map((tab) => tab.textContent!.trim())).toEqual(GROUPED.map((tab) => tab.label));
    await stop(true);
  });

  it('puts a separator line between groups in the More tabs menu, skipped by the arrow keys', async () => {
    const { appHost, stop } = await renderGrouped('components', 650);
    (appHost.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement).click();
    await tasksSettled();
    const menu = appHost.querySelector('[role="menu"]')!;
    expect([...menu.children].map((child) => child.getAttribute('role') === 'separator' ? '|' : child.textContent!.trim())).toEqual(['Memory', '|', 'Router', 'Store', 'Messaging']);
    expect(menu.querySelector('[role="separator"]')!.hasAttribute('tabindex')).toBe(false);
    const memory = menu.querySelector('[role="menuitemradio"]') as HTMLElement;
    memory.focus();
    await press(memory, 'ArrowDown');
    expect(document.activeElement?.textContent!.trim()).toBe('Router');
    await stop(true);
  });
});
