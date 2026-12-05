import { describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { TabBar } from '@/sidebar/components/tab-bar';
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

  it('shows a muted note after the label and keeps the tab selectable', async () => {
    const App = class {
      tabs = [{ id: 'timeline', label: 'Timeline' }, { id: 'profiler', label: 'Profiler', note: 'needs Aurelia 2', title: 'Profiler: needs Aurelia 2. This page runs Aurelia 1.' }];
      active = 'timeline';
    };
    const { appHost, component, tearDown } = createFixture('<tab-bar tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
      TabBarElement,
      Registration.instance(IPlatform, PLATFORM),
    ]);
    const profiler = tabs(appHost)[1];
    expect(profiler.querySelector('.tab-note')!.textContent!.trim()).toBe('needs Aurelia 2');
    expect(profiler.title).toBe('Profiler: needs Aurelia 2. This page runs Aurelia 1.');
    profiler.click();
    await tasksSettled();
    expect(component.active).toBe('profiler');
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

  it('offers a menu fallback with menuitemradio items', async () => {
    const { appHost, component, tearDown } = await render();
    const button = appHost.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(button.textContent!.trim()).toBe('Components');
    button.click();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('[role="menuitemradio"]')] as HTMLElement[];
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false']);
    items[2].click();
    await tasksSettled();
    expect((component as any).active).toBe('router');
    expect(selected(appHost).id).toBe('tab-router');
    expect(appHost.querySelector('[role="menu"]')).toBeNull();
    expect(button.textContent!.trim()).toBe('Router');
    await tearDown();
  });

  it('titles the menu button and gives each menu item its tab title', async () => {
    const App = class {
      tabs = [{ id: 'timeline', label: 'Timeline', title: 'Timeline: events over time' }, { id: 'store', label: 'Store' }];
      active = 'timeline';
    };
    const { appHost, tearDown } = createFixture('<tab-bar tabs.bind="tabs" active.two-way="active"></tab-bar>', App, [
      TabBarElement,
      Registration.instance(IPlatform, PLATFORM),
    ]);
    const button = appHost.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
    expect(button.getAttribute('title')).toBe('Timeline tab is open: choose another tab');
    button.click();
    await tasksSettled();
    expect([...appHost.querySelectorAll('[role="menuitemradio"]')].map((item) => item.getAttribute('title'))).toEqual(['Timeline: events over time', 'Show the Store tab']);
    await tearDown();
  });
});

describe('tab-bar recording dot', () => {
  it('shows a hidden-from-AT dot on a recording tab and keeps its name', async () => {
    const { appHost, component, tearDown } = await render();
    (component as any).tabs = TABS.map((tab) => ({ ...tab, recording: tab.id === 'timeline' }));
    await tasksSettled();
    const dot = tabs(appHost)[1].querySelector('.recording-dot')!;
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(tabs(appHost)[1].textContent!.trim()).toBe('Timeline');
    expect(tabs(appHost)[0].querySelector('.recording-dot')).toBeNull();
    await tearDown();
  });
});
