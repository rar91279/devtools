import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { SettingsPopover } from '@/sidebar/components/settings-popover';
import { SidebarApp } from '@/sidebar/sidebar-app';
import { PanelApp } from '@/panel/panel-app';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { defineElement } from './helpers';

const PopoverElement = await defineElement('settings-popover', SettingsPopover, 'src/sidebar/components/settings-popover.html');

async function render(onChange = mock()) {
  const App = class {
    follow = true;
    highlight = true;
    theme = 'auto';
    onChange = onChange;
  };
  const fixture = createFixture(
    '<settings-popover follow.bind="follow" highlight.bind="highlight" theme.bind="theme" on-change.bind="onChange"></settings-popover><button id="outside">outside</button>',
    App,
    [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
  );
  await fixture.startPromise;
  return Object.assign(fixture, { onChange });
}

const gear = (root: Element) => root.querySelector('button[aria-label="Settings"]') as HTMLButtonElement;
const dialog = (root: Element) => root.querySelector('[role="dialog"]') as HTMLElement | null;

describe('settings-popover', () => {
  it('opens a non-modal Settings dialog from the gear and focuses the first control', async () => {
    const { appHost, tearDown } = await render();
    expect(gear(appHost).getAttribute('aria-haspopup')).toBe('dialog');
    expect(gear(appHost).getAttribute('aria-expanded')).toBe('false');

    gear(appHost).click();
    await tasksSettled();
    expect(dialog(appHost)!.getAttribute('aria-label')).toBe('Settings');
    expect(gear(appHost).getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(dialog(appHost)!.querySelector('input'));
    const labels = [...dialog(appHost)!.querySelectorAll('label')].map((label) => label.textContent!.trim());
    expect(labels).toEqual(['Follow Elements selection', 'Highlight on hover', 'Auto', 'Light', 'Dark']);
    expect(dialog(appHost)!.querySelector('legend')!.textContent).toBe('Theme');
    await tearDown();
  });

  it('closes on Escape and returns focus to the gear', async () => {
    const { appHost, tearDown } = await render();
    gear(appHost).click();
    await tasksSettled();
    dialog(appHost)!.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tasksSettled();
    expect(dialog(appHost)).toBeNull();
    expect(document.activeElement).toBe(gear(appHost));
    await tearDown();
  });

  it('closes on an outside click', async () => {
    const { appHost, tearDown } = await render();
    gear(appHost).click();
    await tasksSettled();
    appHost.querySelector('#outside')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    await tasksSettled();
    expect(dialog(appHost)).toBeNull();
    await tearDown();
  });

  it('reports every change immediately', async () => {
    const { appHost, onChange, tearDown } = await render();
    gear(appHost).click();
    await tasksSettled();
    const inputs = [...dialog(appHost)!.querySelectorAll('input')] as HTMLInputElement[];
    inputs[1].click();
    inputs[4].click();
    expect(onChange.mock.calls).toEqual([
      ['highlight', false],
      ['theme', 'dark'],
    ]);
    await tearDown();
  });
});

function stubHost() {
  return {
    attach: mock(),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getThemeName: mock().mockReturnValue('default'),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue(null),
  };
}

describe('shell settings', () => {
  let matchMedia: ReturnType<typeof spyOn>;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    matchMedia = spyOn(window, 'matchMedia').mockReturnValue({ matches: false, addEventListener: mock(), removeEventListener: mock() } as any);
  });

  afterEach(() => matchMedia.mockRestore());

  const create = <T>(type: new (...args: any[]) => T) =>
    DI.createContainer().register(Registration.instance(SidebarDebugHost, stubHost())).get(type) as any;

  it('applies the theme override at once and announces it', () => {
    const app = create(PanelApp);
    app.attaching();
    app.applySetting('theme', 'dark');
    expect(document.documentElement.className).toBe('dark');
    expect(app.announcer.message).toBe('Theme set to dark');
    expect(localStorage.getItem('au-devtools.theme')).toBe('dark');
    app.detaching();
  });

  it('stores hover highlight and mirrors it', () => {
    const app = create(PanelApp);
    app.attaching();
    app.applySetting('highlight', false);
    expect(localStorage.getItem('au-devtools.hoverHighlight')).toBe('false');
    expect(app.hoverHighlight).toBe(false);
    app.detaching();
  });

  it('restores stored settings and treats an invalid theme as auto', () => {
    localStorage.setItem('au-devtools.theme', 'purple');
    localStorage.setItem('au-devtools.hoverHighlight', 'false');
    const app = create(SidebarApp);
    app.attaching();
    expect(app.themeSetting).toBe('auto');
    expect(app.hoverHighlight).toBe(false);
    app.detaching();
  });

  it('applies a theme change from the other surface without reload', () => {
    const app = create(SidebarApp);
    app.attaching();
    localStorage.setItem('au-devtools.theme', 'dark');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.theme', newValue: 'dark' }));
    expect(document.documentElement.className).toBe('dark');
    app.detaching();
  });

  it('keeps follow selection in sync between the sidebar toggle and the panel', () => {
    const sidebar = create(SidebarApp);
    const panel = create(PanelApp);
    sidebar.attaching();
    panel.attaching();
    sidebar.toggleFollowChromeSelection();
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.followChromeSelection', newValue: 'false' }));
    expect(panel.followChromeSelection).toBe(false);
    sidebar.detaching();
    panel.detaching();
  });
});

describe('settings-popover timeline buffer size', () => {
  async function renderWithBuffer(onChange = mock()) {
    const App = class {
      bufferSize = 500;
      onChange = onChange;
      popover: SettingsPopover | null = null;
    };
    const fixture = createFixture(
      '<settings-popover component.ref="popover" buffer-size.bind="bufferSize" on-change.bind="onChange"></settings-popover>',
      App,
      [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const field = (root: Element) => root.querySelector('input[type="number"]') as HTMLInputElement | null;

  it('is absent unless a buffer size is bound', async () => {
    const { appHost, tearDown } = await render();
    gear(appHost).click();
    await tasksSettled();
    expect(field(appHost)).toBeNull();
    await tearDown();
  });

  it('shows a labelled 50-5000 step 50 field and emits the number on change', async () => {
    const { appHost, onChange, tearDown } = await renderWithBuffer();
    gear(appHost).click();
    await tasksSettled();
    const input = field(appHost)!;
    expect(input.closest('label')!.textContent!.trim()).toBe('Timeline buffer size');
    expect([input.min, input.max, input.step, input.value]).toEqual(['50', '5000', '50', '500']);
    input.value = '1000';
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith('bufferSize', 1000);
    await tearDown();
  });

  it('opens focused on a given field', async () => {
    const { appHost, component, tearDown } = await renderWithBuffer();
    component.popover!.open('timeline-buffer-size');
    await tasksSettled();
    await Promise.resolve();
    expect(document.activeElement).toBe(field(appHost));
    await tearDown();
  });
});
