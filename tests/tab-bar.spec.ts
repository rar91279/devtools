import { describe, it, expect } from 'bun:test';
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
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  await tasksSettled();
}

describe('tab-bar', () => {
  it('renders the tabs with roles, ids and one tab stop', async () => {
    const { appHost, tearDown } = await render();
    expect(appHost.querySelectorAll('[role="tablist"]')).toHaveLength(1);
    expect(tabs(appHost).map((tab) => tab.textContent!.trim())).toEqual(TABS.map((tab) => tab.label));
    expect(tabs(appHost)[1].id).toBe('tab-timeline');
    expect(tabs(appHost)[1].getAttribute('aria-controls')).toBe('panel-timeline');
    expect(selected(appHost).id).toBe('tab-components');
    expect(tabs(appHost).map((tab) => tab.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1', '-1', '-1']);
    await tearDown();
  });

  it('shows each tab title as its tooltip', async () => {
    const App = class {
      tabs = [{ id: 'timeline', label: 'Timeline', title: 'Timeline: events over time' }, { id: 'store', label: 'Store' }];
      active = 'timeline';
    };
    const { appHost, tearDown } = createFixture('<tab-bar tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
      TabBarElement,
      Registration.instance(IPlatform, PLATFORM),
    ]);
    expect(tabs(appHost).map((tab) => tab.getAttribute('title'))).toEqual(['Timeline: events over time', null]);
    await tearDown();
  });

  it('moves focus and selection with ArrowRight and ArrowLeft', async () => {
    const { appHost, component, tearDown } = await render();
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
    await tearDown();
  });

  it('wraps and supports Home and End', async () => {
    const { appHost, tearDown } = await render('messaging');
    await press(tabs(appHost)[5], 'ArrowRight');
    expect(selected(appHost).id).toBe('tab-components');
    await press(tabs(appHost)[0], 'ArrowLeft');
    expect(selected(appHost).id).toBe('tab-messaging');
    await press(tabs(appHost)[5], 'Home');
    expect(selected(appHost).id).toBe('tab-components');
    await press(tabs(appHost)[0], 'End');
    expect(selected(appHost).id).toBe('tab-messaging');
    await tearDown();
  });

  it('has no dropdown and no More tabs button while every tab fits', async () => {
    const { appHost, tearDown } = await render();
    expect(appHost.querySelector('.tab-menu-btn')).toBeNull();
    expect(appHost.querySelector('[aria-label="More tabs"]')).toBeNull();
    expect(tabs(appHost).filter((tab) => tab.hidden)).toHaveLength(0);
    await tearDown();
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

describe('tab-bar More tabs menu', () => {
  async function renderNarrow(active = 'components') {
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
    Object.defineProperty(host, 'clientWidth', { configurable: true, get: () => 400 });
    for (const tab of tabs(fixture.appHost)) Object.defineProperty(tab, 'offsetWidth', { configurable: true, get: () => 100 });
    fixture.component.bar!.layout();
    await tasksSettled();
    return fixture;
  }

  const more = (root: Element) => root.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
  const shown = (root: Element) => tabs(root).filter((tab) => !tab.hidden).map((tab) => tab.id);

  it('puts the tabs that do not fit into a "»" More tabs button', async () => {
    const { appHost, tearDown } = await renderNarrow();
    expect(shown(appHost)).toEqual(['tab-components', 'tab-timeline', 'tab-router']);
    expect(more(appHost).getAttribute('aria-label')).toBe('More tabs');
    expect(more(appHost).getAttribute('title')).toBe('More tabs');
    expect(more(appHost).textContent!.trim()).toBe('»');
    more(appHost).click();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('[role="menuitemradio"]')] as HTMLElement[];
    expect(items.map((item) => item.textContent!.trim())).toEqual(['Services', 'Store', 'Messaging']);
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false']);
    await tearDown();
  });

  it('selects a tab from the menu and shows it in the bar', async () => {
    const { appHost, component, tearDown } = await renderNarrow();
    more(appHost).click();
    await tasksSettled();
    ([...appHost.querySelectorAll('[role="menuitemradio"]')] as HTMLElement[])[2].click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await tasksSettled();
    expect(component.active).toBe('messaging');
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(shown(appHost)).toContain('tab-messaging');
    expect(shown(appHost)).toHaveLength(3);
    await tearDown();
  });

  it('moves from the last tab in the bar onto "»" with ArrowRight, and Escape closes the menu', async () => {
    const { appHost, component, tearDown } = await renderNarrow('router');
    await press(appHost.querySelector('#tab-router') as HTMLElement, 'ArrowRight');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More tabs');
    expect(component.active).toBe('router');
    more(appHost).click();
    await tasksSettled();
    await press(appHost.querySelector('[role="menuitemradio"]') as HTMLElement, 'Escape');
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('More tabs');
    await tearDown();
  });
});

describe('tab-bar recording dot', () => {
  it('shows a hidden-from-AT dot on a recording tab and keeps its name', async () => {
    const { appHost, component, tearDown } = await render();
    (component as any).tabs = TABS.map((tab) => ({ ...tab, recording: tab.id === 'timeline', recordingTitle: `${tab.label} is recording` }));
    await tasksSettled();
    const dot = tabs(appHost)[1].querySelector('.recording-dot')!;
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(dot.getAttribute('title')).toBe('Timeline is recording');
    expect(tabs(appHost)[1].textContent!.trim()).toBe('Timeline');
    expect(tabs(appHost)[0].querySelector('.recording-dot')).toBeNull();
    await tearDown();
  });
});
