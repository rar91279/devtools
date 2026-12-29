import { describe, it, expect, beforeEach, afterEach, mock, spyOn, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { AGENT_ACTIONS_FIELD_ID, HIDE_KEYS_FIELD_ID, RECORD_ORIGINS_FIELD_ID, SettingsPage } from '@/sidebar/components/settings-page';
import { DEFAULT_HIDE_KEYS } from '@/shared/hide-secrets';
import { SidebarApp } from '@/sidebar/sidebar-app';
import { PanelApp } from '@/panel/panel-app';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { defineElement } from './helpers';
import { SHORTCUTS } from '@/shared/shortcuts';
import { SHOW_ALL_ROWS } from '@/sidebar/preferences';
import { IEditorOpener } from '@/sidebar/editor-opener';
import { DEFAULT_EDITOR } from '@/shared/editor-link';

const PageElement = await defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html');

async function render(onChange = mock(), extra = '') {
  const onClose = mock();
  const App = class {
    follow = true;
    highlight = true;
    onChange = onChange;
    onClose = onClose;
  };
  const fixture = createFixture(
    `<settings-page follow.bind="follow" highlight.bind="highlight" back-label="Back to Components" on-change.bind="onChange" on-close.bind="onClose" ${extra}></settings-page>`,
    App,
    [PageElement, Registration.instance(IPlatform, PLATFORM)]
  );
  await fixture.startPromise;
  return Object.assign(fixture, { onChange, onClose });
}

const page = (root: Element) => root.querySelector('[role="region"]') as HTMLElement | null;
const groupNames = (root: Element) => [...page(root)!.querySelectorAll('legend')].map((el) => el.textContent!.trim());
const shortcutsLink = (root: Element) => [...page(root)!.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Keyboard shortcuts') as HTMLButtonElement | undefined;

describe('settings-page', () => {
  it('is a region labelled by its Settings heading, with Back first and the heading focused', async () => {
    const { appHost, stop } = await render();
    const region = page(appHost)!;
    const heading = region.querySelector('h2')!;
    expect(region.getAttribute('aria-labelledby')).toBe(heading.id);
    expect([heading.textContent!.trim(), heading.getAttribute('tabindex')]).toEqual(['Settings', '-1']);
    const back = region.querySelector('button')!;
    expect([back.textContent!.trim(), back.getAttribute('aria-label')]).toEqual(['Back', 'Back to Components']);
    expect(document.activeElement?.id).toBe(heading.id);
    await stop(true);
  });

  it('puts the Keyboard shortcuts link first, then Components with Track updates last, then Recording', async () => {
    const { appHost, stop } = await render();
    const [components, recording] = [...page(appHost)!.querySelectorAll('fieldset')];
    const labels = (group: Element) => [...group.querySelectorAll('label')].map((label) => label.textContent!.trim());
    expect(groupNames(appHost)).toEqual(['Components', 'Recording']);
    expect(labels(components)).toEqual(['Follow Elements selection', 'Highlight on hover', 'Track updates', 'Outline updates on the page']);
    expect(labels(recording)).toEqual(['Show Aurelia in the Performance panel']);
    expect(shortcutsLink(appHost)!.compareDocumentPosition(components) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(page(appHost)!.querySelector('table')).toBeNull();
    await stop(true);
  });

  it('shows every group in order when all are bound', async () => {
    const { appHost, stop } = await render(
      mock(),
      `tree-hide.bind="{ templateControllers: false, attributes: false, framework: false }" buffer-size.bind="500" editor.bind="{ root: '', preset: 'vscode', template: '' }"`
    );
    expect(groupNames(appHost)).toEqual(['Components', 'Recording', 'Editor']);
    await stop(true);
  });

  it('closes on Back and on Escape, and keeps Escape from the rest of the panel', async () => {
    const { appHost, onClose, stop } = await render();
    page(appHost)!.querySelector('button')!.click();
    expect(onClose).toHaveBeenCalledTimes(1);
    const outer = mock();
    appHost.addEventListener('keydown', outer);
    const kept = page(appHost)!.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(kept).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(outer).not.toHaveBeenCalled();
    await stop(true);
  });

  it('opens the Keyboard shortcuts view from its link, one table with a heading per area, and Back returns to Settings', async () => {
    const { appHost, onClose, stop } = await render();
    shortcutsLink(appHost)!.click();
    await tasksSettled();
    const heading = page(appHost)!.querySelector('h2')!;
    expect([heading.textContent!.trim(), heading.getAttribute('tabindex'), document.activeElement?.id]).toEqual(['Keyboard shortcuts', '-1', heading.id]);
    expect(page(appHost)!.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(groupNames(appHost)).toEqual([]);
    expect([...page(appHost)!.querySelectorAll('th[scope="col"]')].map((th) => th.textContent!.trim())).toEqual(['Keys', 'Action']);
    const groups = [...page(appHost)!.querySelectorAll('tbody')];
    const where = (group: Element) => group.querySelector('tr:first-child > th[scope="rowgroup"][colspan="2"]')?.textContent!.trim();
    expect(groups.map(where)).toEqual([...new Set(SHORTCUTS.map((s) => s.where))]);
    const inspector = groups.find((group) => where(group) === 'Any details with the button')!;
    const row = [...inspector.querySelectorAll('tr')].find((tr) => tr.querySelector('kbd')?.textContent === 'Alt+Shift+O')!;
    expect(row.querySelectorAll('td')[1].textContent!.trim()).toBe('Open in editor');
    const back = page(appHost)!.querySelector<HTMLButtonElement>('button[aria-label="Back to Settings"]')!;
    back.click();
    await tasksSettled();
    expect(onClose).not.toHaveBeenCalled();
    expect(page(appHost)!.querySelector('h2')!.textContent!.trim()).toBe('Settings');
    expect(document.activeElement?.textContent!.trim()).toBe('Keyboard shortcuts');
    await stop(true);
  });

  it('opens focused on a field, or straight on the Keyboard shortcuts view whose Back returns to the tab', async () => {
    const field = await render(mock(), 'buffer-size.bind="500" focus-target="timeline-buffer-size"');
    expect(document.activeElement?.id).toBe('timeline-buffer-size');
    await field.stop(true);
    const shortcuts = await render(mock(), 'focus-target="shortcuts"');
    expect(document.activeElement?.textContent!.trim()).toBe('Keyboard shortcuts');
    const back = page(shortcuts.appHost)!.querySelector('button')!;
    expect(back.getAttribute('aria-label')).toBe('Back to Components');
    back.click();
    expect(shortcuts.onClose).toHaveBeenCalledTimes(1);
    await shortcuts.stop(true);
  });

  it('reports every change immediately', async () => {
    const { appHost, onChange, stop } = await render();
    const inputs = [...page(appHost)!.querySelectorAll('input')] as HTMLInputElement[];
    inputs[1].click();
    inputs[2].click();
    inputs[4].click();
    expect(onChange.mock.calls).toEqual([
      ['highlight', false],
      ['updateHighlight', true],
      ['performanceTrack', true],
    ]);
    await stop(true);
  });
});

function stubHost() {
  return {
    attach: mock(),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getThemeName: mock().mockReturnValue('default'),
    onThemeChange: mock().mockReturnValue(mock()),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue(null),
    getExtensionVersion: mock().mockReturnValue('2.0.0'),
    getPackageVersions: mock().mockResolvedValue({}),
    listFrames: mock().mockResolvedValue([]),
    onFrameDocumentAdded: mock().mockReturnValue(mock()),
    detectWorkspaceRoot: mock().mockResolvedValue(null),
    viteBase: mock().mockResolvedValue(null),
    getPageUrl: mock().mockResolvedValue('http://localhost:5173/'),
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

  const questionMark = (target: EventTarget, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: '?', code: 'Minus', shiftKey: true, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  it('the gear opens the page over the open tab and closes it with focus back on the gear', () => {
    const app = create(PanelApp);
    app.attaching();
    const gearButton = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'gear' }));
    app.settingsButton = gearButton;
    app.performanceTrackError = 'boom';
    app.toggleSettings();
    expect([app.settingsOpen, app.settingsFocus, app.announcer.message]).toEqual([true, null, 'Settings']);
    expect(app.settingsBackLabel).toBe('Back to Overview');
    app.toggleSettings();
    expect([app.settingsOpen, app.announcer.message, app.performanceTrackError]).toEqual([false, 'Overview', null]);
    expect(document.activeElement?.id).toBe('gear');
    gearButton.remove();
    app.detaching();
  });

  it('names the inspector in the Elements pane', () => {
    const app = create(SidebarApp);
    app.attaching();
    app.toggleSettings();
    expect(app.settingsBackLabel).toBe('Back to inspector');
    app.closeSettings();
    expect(app.announcer.message).toBe('Inspector');
    app.detaching();
  });

  it('opens on a field, or moves focus there while already open', () => {
    const app = create(PanelApp);
    app.openSettings('timeline-buffer-size');
    expect([app.settingsOpen, app.settingsFocus]).toEqual([true, 'timeline-buffer-size']);
    app.settings = { focus: mock() };
    app.openSettings('editor-root');
    expect(app.settings.focus).toHaveBeenCalledWith('editor-root');
  });

  it('? (Shift+ß on de-DE) opens the keyboard shortcuts outside text fields', () => {
    const app = create(SidebarApp);
    app.attaching();
    const event = questionMark(document.body);
    expect([app.settingsOpen, app.settingsFocus, event.defaultPrevented]).toEqual([true, 'shortcuts', true]);
    app.closeSettings();
    expect(questionMark(document.body, { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(app.settingsOpen).toBe(false);
    app.detaching();
  });

  it('? typed in a filter stays in the filter', () => {
    const app = create(PanelApp);
    app.attaching();
    const input = document.body.appendChild(document.createElement('input'));
    expect(questionMark(input).defaultPrevented).toBe(false);
    expect(app.settingsOpen).toBe(false);
    input.remove();
    app.detaching();
  });

  it('pauses the polling tabs and tab switching while open', () => {
    const app = create(PanelApp);
    app.attaching();
    app.servicesTab = { onTabActive: mock() };
    app.messagingTab = { onTabActive: mock() };
    app.pluginsTab = { onTabActive: mock(), onTabShown: mock() };
    app.toggleSettings();
    expect([app.servicesTab, app.messagingTab, app.pluginsTab].map((tab: any) => tab.onTabActive.mock.calls.length)).toEqual([1, 1, 1]);
    window.dispatchEvent(new KeyboardEvent('keydown', { altKey: true, code: 'BracketRight', bubbles: true }));
    expect(app.activeTab).toBe('overview');
    app.toggleSettings();
    expect(app.servicesTab.onTabActive.mock.calls.length).toBe(2);
    app.detaching();
  });

  it('reads the extension version for the about line', () => {
    const app = create(PanelApp);
    app.attaching();
    expect(app.extensionVersion).toBe('2.0.0');
    app.detaching();
  });

  it('stores the tree hide setting, announces it and syncs it to the other surface', () => {
    const panel = create(PanelApp);
    const sidebar = create(SidebarApp);
    panel.attaching();
    sidebar.attaching();
    expect(panel.treeHide).toEqual(SHOW_ALL_ROWS);
    const hide = { ...SHOW_ALL_ROWS, templateControllers: true, framework: true };
    panel.applySetting('treeHide', hide);
    expect(panel.treeHide).toEqual(hide);
    expect(JSON.parse(localStorage.getItem('au-devtools.tree.hide')!)).toEqual(hide);
    expect(panel.announcer.message).toBe('Tree rows hidden: template controllers, framework elements');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.tree.hide' }));
    expect(sidebar.treeHide).toEqual(hide);
    panel.applySetting('treeHide', { ...SHOW_ALL_ROWS, names: '^ux-', namesOn: true });
    expect(panel.announcer.message).toBe('Tree rows hidden: components matching ^ux-');
    panel.applySetting('treeHide', { ...SHOW_ALL_ROWS, names: '^ux-' });
    expect(panel.announcer.message).toBe('All tree rows shown');
    panel.detaching();
    sidebar.detaching();
  });

  it('Default and stored: Show hidden (cached) components is off, then kept under its own key and the tree is read again', () => {
    const app = create(PanelApp);
    app.attaching();
    const reload = mock();
    (app as any).componentsTab = { loadComponentTree: reload };
    expect(app.treeCached).toBe(false);
    app.applySetting('treeCached', true);
    expect(app.treeCached).toBe(true);
    expect(localStorage.getItem('au-devtools.tree.cached')).toBe('true');
    expect(app.announcer.message).toBe('Hidden (cached) components shown');
    expect(reload).toHaveBeenCalledTimes(1);
    app.detaching();
    const again = create(PanelApp);
    again.attaching();
    expect(again.treeCached).toBe(true);
    again.detaching();
  });

  it('ignores an invalid stored tree hide setting', () => {
    localStorage.setItem('au-devtools.tree.hide', '{"templateControllers":"yes"');
    const app = create(PanelApp);
    app.attaching();
    expect(app.treeHide).toEqual(SHOW_ALL_ROWS);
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

  it('restores stored settings and ignores a theme stored by older versions', () => {
    localStorage.setItem('au-devtools.theme', 'dark');
    localStorage.setItem('au-devtools.hoverHighlight', 'false');
    const app = create(SidebarApp);
    app.attaching();
    expect(document.documentElement.className).toBe('light');
    expect(app.hoverHighlight).toBe(false);
    app.detaching();
  });


  it('keeps follow selection in sync between the sidebar and the panel', () => {
    const sidebar = create(SidebarApp);
    const panel = create(PanelApp);
    sidebar.attaching();
    panel.attaching();
    sidebar.applySetting('follow', false);
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.followChromeSelection', newValue: 'false' }));
    expect(panel.followChromeSelection).toBe(false);
    sidebar.detaching();
    panel.detaching();
  });
  it('starts with the default hide pattern, saves a new one and syncs it to the other surface', () => {
    const sidebar = create(SidebarApp);
    const panel = create(PanelApp);
    sidebar.attaching();
    panel.attaching();
    expect(panel.hideKeys).toBe(DEFAULT_HIDE_KEYS);
    sidebar.applySetting('hideKeys', 'secret');
    expect([localStorage.getItem('au-devtools.hideKeys'), sidebar.announcer.message]).toEqual(['secret', 'Hiding values of keys matching secret']);
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.hideKeys', newValue: 'secret' }));
    expect(panel.hideKeys).toBe('secret');
    panel.applySetting('hideKeys', '');
    expect([localStorage.getItem('au-devtools.hideKeys'), panel.announcer.message]).toEqual(['', 'Exports keep every value']);
    sidebar.detaching();
    panel.detaching();
  });

  it('keeps Let AI agents change the app off on a fresh profile, persists, says so and syncs to the other surface', () => {
    const sidebar = create(SidebarApp);
    const panel = create(PanelApp);
    sidebar.attaching();
    panel.attaching();
    expect([panel.agentActions, sidebar.agentActions]).toEqual([false, false]);
    sidebar.applySetting('agentActions', true);
    expect([localStorage.getItem('au-devtools.agentActions'), sidebar.announcer.message]).toEqual(['true', 'Let AI agents change the app on']);
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.agentActions', newValue: 'true' }));
    expect(panel.agentActions).toBe(true);
    panel.applySetting('agentActions', false);
    expect([localStorage.getItem('au-devtools.agentActions'), panel.announcer.message]).toEqual(['false', 'Let AI agents change the app off']);
    sidebar.detaching();
    panel.detaching();
  });
});

describe('Let AI agents change the app', () => {
  it('is the last checkbox of Privacy, unchecked, says that it is no security boundary and emits the flag', async () => {
    const onChange = mock();
    const { appHost, startPromise, stop } = createFixture(
      '<settings-page hide-keys.bind="hideKeys" agent-actions.bind="agentActions" on-change.bind="onChange"></settings-page>',
      class { hideKeys = DEFAULT_HIDE_KEYS; agentActions = false; onChange = onChange; },
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await startPromise;
    const box = appHost.querySelector<HTMLInputElement>('#' + AGENT_ACTIONS_FIELD_ID)!;
    expect(box.checked).toBe(false);
    const privacy = box.closest('fieldset')!;
    expect(privacy.querySelector('legend')!.textContent).toBe('Privacy');
    expect([...privacy.querySelectorAll('label')].pop()!.textContent!.trim()).toBe('Let AI agents change the app');
    expect(appHost.querySelector('#' + box.getAttribute('aria-describedby'))!.textContent).toContain('an agent that controls Chrome can run any script anyway');
    box.click();
    expect(onChange.mock.calls).toEqual([['agentActions', true]]);
    await stop(true);
  });
});

describe('settings-page hide values field', () => {
  async function renderHide(onChange = mock()) {
    const App = class {
      hideKeys = DEFAULT_HIDE_KEYS;
      onChange = onChange;
    };
    const fixture = createFixture(
      '<settings-page hide-keys.bind="hideKeys" on-change.bind="onChange"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const field = (root: Element) => root.querySelector<HTMLInputElement>('#' + HIDE_KEYS_FIELD_ID);
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('is absent unless bound', async () => {
    const { appHost, stop } = await render();
    expect(field(appHost)).toBeNull();
    await stop(true);
  });

  it('shows the pattern in Privacy with its hint and emits a valid new pattern', async () => {
    const { appHost, onChange, stop } = await renderHide();
    const input = field(appHost)!;
    expect(input.closest('label')!.textContent!.trim()).toBe('Hide values of keys matching');
    expect(input.closest('fieldset')!.querySelector('legend')!.textContent).toBe('Privacy');
    expect(input.value).toBe(DEFAULT_HIDE_KEYS);
    const hint = appHost.querySelector('#' + input.getAttribute('aria-describedby'))!;
    expect(hint.textContent!.trim()).toBe('Values of these keys are replaced with [hidden] in exported files, copied JSON and agent tools. Leave empty to keep every value.');
    type(input, ' secret ');
    expect(onChange.mock.calls).toEqual([['hideKeys', 'secret']]);
    type(input, '');
    expect(onChange.mock.calls.at(-1)).toEqual(['hideKeys', '']);
    await stop(true);
  });

  it('shows a message for an invalid pattern and does not emit it', async () => {
    const { appHost, onChange, stop } = await renderHide();
    const input = field(appHost)!;
    type(input, 'token(');
    await tasksSettled();
    expect(onChange).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('Not a valid pattern; still using the last one.');
    type(input, 'token');
    await tasksSettled();
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(appHost.querySelector('[role="alert"]')).toBeNull();
    await stop(true);
  });
});

describe('settings-page timeline limit', () => {
  async function renderWithBuffer(onChange = mock()) {
    const App = class {
      bufferSize = 500;
      onChange = onChange;
      page: SettingsPage | null = null;
    };
    const fixture = createFixture(
      '<settings-page component.ref="page" buffer-size.bind="bufferSize" on-change.bind="onChange"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const field = (root: Element) => root.querySelector('input[type="number"]') as HTMLInputElement | null;

  it('is absent unless a limit is bound', async () => {
    const { appHost, stop } = await render();
    expect(field(appHost)).toBeNull();
    await stop(true);
  });

  it('shows a labelled 50-5000 step 50 field and emits the number on change', async () => {
    const { appHost, onChange, stop } = await renderWithBuffer();
    const input = field(appHost)!;
    expect(input.closest('label')!.textContent!.split(' ').filter(Boolean).join(' ').trim()).toBe('Keep the last Timeline events');
    expect(input.closest('fieldset')!.querySelector('legend')!.textContent).toBe('Recording');
    expect(input.closest('label')!.title).toBe('Each kept event uses memory in the page and in DevTools.');
    expect([input.min, input.max, input.step, input.value]).toEqual(['50', '5000', '50', '500']);
    input.value = '1000';
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith('bufferSize', 1000);
    await stop(true);
  });

  it('shows the limit in use after each corrected value, and an emptied field changes nothing', async () => {
    const onChange = mock();
    const { appHost, component, stop } = await renderWithBuffer(onChange);
    onChange.mockImplementation((_key: string, value: number) => (component.bufferSize = Math.max(50, value)));
    const input = field(appHost)!;
    const enter = async (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await tasksSettled();
      return input.value;
    };
    expect([await enter(''), await enter('9'), await enter('7'), await enter('')]).toEqual(['500', '50', '50', '50']);
    expect(onChange.mock.calls).toEqual([['bufferSize', 9], ['bufferSize', 7]]);
    await stop(true);
  });

  it('moves focus to a given field while open', async () => {
    const { appHost, component, stop } = await renderWithBuffer();
    component.page!.focus('timeline-buffer-size');
    await tasksSettled();
    expect(document.activeElement?.id).toBe(field(appHost)!.id);
    await stop(true);
  });
});

describe('settings-page performance track row', () => {
  async function renderTrack(state: { error?: string | null; version?: number | null } = {}) {
    const onChange = mock();
    const onClose = mock();
    const App = class {
      performanceTrack = false;
      error = state.error ?? null;
      version = state.version ?? 2;
      onChange = onChange;
      onClose = onClose;
    };
    const fixture = createFixture(
      '<settings-page performance-track.bind="performanceTrack" performance-track-error.bind="error" aurelia-version.bind="version" on-change.bind="onChange" on-close.bind="onClose"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange, onClose });
  }

  const checkbox = (root: Element) =>
    [...page(root)!.querySelectorAll('label')].find((l) => l.textContent!.includes('Performance panel'))!.querySelector('input') as HTMLInputElement;
  const description = (root: Element) => {
    const ids = checkbox(root).getAttribute('aria-describedby')!.split(' ');
    return ids.map((id) => root.querySelector(`#${id}`)!.textContent!.trim()).join(' ');
  };
  const HELP = 'Adds an Aurelia track to Performance recordings. Turn on "Show custom tracks" in the Performance capture settings.';

  it('is unchecked by default and described by the custom tracks help', async () => {
    const { appHost, stop } = await renderTrack();
    const input = checkbox(appHost);
    expect(input.checked).toBe(false);
    expect(input.hasAttribute('aria-disabled')).toBe(false);
    expect(description(appHost)).toBe(HELP);
    expect(page(appHost)!.querySelector('#performance-track-help.setting-hint')!.textContent!.trim()).toBe(HELP);
    expect(page(appHost)!.querySelector('.setting-help')).toBeNull();
    await stop(true);
  });

  it('comes after the Track updates rows', async () => {
    const { appHost, stop } = await renderTrack();
    const inputs = [...page(appHost)!.querySelectorAll('input')];
    expect(inputs.indexOf(checkbox(appHost))).toBe(4);
    await stop(true);
  });

  it('emits the flag on toggle', async () => {
    const { appHost, onChange, stop } = await renderTrack();
    checkbox(appHost).click();
    expect(onChange).toHaveBeenCalledWith('performanceTrack', true);
    await stop(true);
  });

  it('shows the same help line on Aurelia 1 and stays usable', async () => {
    const { appHost, stop } = await renderTrack({ version: 1 });
    expect(description(appHost)).toBe(HELP);
    expect(checkbox(appHost).hasAttribute('aria-disabled')).toBe(false);
    await stop(true);
  });

  it('replaces the help line with an alert on error', async () => {
    const { appHost, stop } = await renderTrack({ error: 'The page did not answer. Reload the page.' });
    const alert = page(appHost)!.querySelector('[role="alert"]')!;
    expect(alert.textContent!.trim()).toBe('The page did not answer. Reload the page.');
    expect(description(appHost)).toBe('The page did not answer. Reload the page.');
    expect(page(appHost)!.textContent).not.toContain('Show custom tracks');
    await stop(true);
  });

  it('calls onClose on Escape', async () => {
    const { appHost, onClose, stop } = await renderTrack();
    checkbox(appHost).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tasksSettled();
    expect(onClose).toHaveBeenCalledTimes(1);
    await stop(true);
  });
});

describe('settings-page update highlight row', () => {
  async function renderUpdate(state: { error?: string | null; version?: number | null } = {}) {
    const onChange = mock();
    const onRetry = mock();
    const App = class {
      updateHighlight = !!state.error;
      error = state.error ?? null;
      version = state.version ?? 2;
      onChange = onChange;
      onRetry = onRetry;
    };
    const fixture = createFixture(
      '<settings-page update-highlight.bind="updateHighlight" update-highlight-error.bind="error" aurelia-version.bind="version" on-change.bind="onChange" on-update-highlight-retry.bind="onRetry"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange, onRetry });
  }

  const checkbox = (root: Element) =>
    [...page(root)!.querySelectorAll('label')].find((l) => l.textContent!.includes('Track updates'))!.querySelector('input') as HTMLInputElement;
  const description = (root: Element) => root.querySelector('#' + checkbox(root).getAttribute('aria-describedby'))!.textContent!.trim();

  it('follows the hover row, is unchecked, has its shortcut and hint', async () => {
    const { appHost, stop } = await renderUpdate();
    const inputs = [...page(appHost)!.querySelectorAll('input')];
    const hover = [...page(appHost)!.querySelectorAll('label')].find((l) => l.textContent!.includes('Highlight on hover'))!.querySelector('input');
    expect(inputs.indexOf(checkbox(appHost))).toBe(inputs.indexOf(hover!) + 1);
    expect(checkbox(appHost).checked).toBe(false);
    expect(checkbox(appHost).getAttribute('aria-keyshortcuts')).toBe('Alt+U');
    expect(description(appHost)).toBe('Counts updates in the tree and lists them under Updates. (Alt+U)');
    expect(checkbox(appHost).hasAttribute('aria-disabled')).toBe(false);
    await stop(true);
  });

  it('emits the flag on toggle', async () => {
    const { appHost, onChange, stop } = await renderUpdate();
    checkbox(appHost).click();
    expect(onChange).toHaveBeenCalledWith('updateHighlight', true);
    await stop(true);
  });

  const outlineBox = (root: Element) =>
    [...page(root)!.querySelectorAll('label')].find((l) => l.textContent!.trim() === 'Outline updates on the page')!.querySelector('input') as HTMLInputElement;

  it('shows Outline updates unchecked under Track updates, disabled until Track updates is on, with its hint', async () => {
    const { appHost, component, onChange, stop } = await renderUpdate();
    const inputs = [...page(appHost)!.querySelectorAll('input')];
    const outline = outlineBox(appHost);
    expect(inputs.indexOf(outline)).toBe(inputs.indexOf(checkbox(appHost)) + 1);
    expect(outline.checked).toBe(false);
    expect(outline.disabled).toBe(true);
    expect(appHost.querySelector('#' + outline.getAttribute('aria-describedby'))!.textContent!.trim()).toBe('Outlines a component on the page when it updates.');
    component.updateHighlight = true;
    await tasksSettled();
    expect(outline.disabled).toBe(false);
    outline.click();
    expect(onChange).toHaveBeenLastCalledWith('updateOutline', true);
    await stop(true);
  });

  it('is rendered on Aurelia 1', async () => {
    const fixture = await renderUpdate({ version: 1 });
    const labels = [...page(fixture.appHost)!.querySelectorAll('label')].map((l) => l.textContent!.trim());
    expect(labels).toContain('Track updates');
    expect(page(fixture.appHost)!.querySelector('.notice-error')).toBeNull();
    await fixture.stop(true);
  });

  it('keeps the box checked and shows the error with Retry', async () => {
    const { appHost, onRetry, stop } = await renderUpdate({ error: 'Could not attach to bindings: boom' });
    expect(checkbox(appHost).checked).toBe(true);
    const alert = page(appHost)!.querySelector('.notice-error[role="alert"]')!;
    expect(alert.textContent).toContain('Could not attach to bindings: boom');
    const retry = [...alert.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Retry')!;
    retry.click();
    expect(onRetry).toHaveBeenCalledTimes(1);
    await stop(true);
  });
});

describe('settings-page components tree group', () => {
  async function renderTree(onChange = mock()) {
    const App = class {
      treeHide = { templateControllers: false, attributes: true, framework: false, names: '', namesOn: false };
      treeCached = false;
      onChange = onChange;
    };
    const fixture = createFixture(
      '<settings-page tree-hide.bind="treeHide" tree-cached.bind="treeCached" on-change.bind="onChange"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const group = (root: Element) => root.querySelector('[role="group"][aria-label="Hide in the tree"]') ?? undefined;

  it('is absent unless the tree settings are bound', async () => {
    const { appHost, stop } = await render();
    expect(group(appHost)).toBeUndefined();
    await stop(true);
  });

  it('lists the hide checkboxes with their state and emits the whole setting on change', async () => {
    const { appHost, onChange, stop } = await renderTree();
    const boxes = [...group(appHost)!.querySelectorAll('label'), group(appHost)!.parentElement!.querySelector('.setting-hide-list ~ label')!];
    expect(group(appHost)!.closest('fieldset')!.querySelector('legend')!.textContent).toBe('Components');
    expect(boxes.map((l) => l.textContent!.trim())).toEqual([
      'Hide template controllers (if, repeat, with…)',
      'Hide custom attributes',
      'Hide framework elements (router-view, au-viewport, au-compose, au-slot)',
      'Hide components whose name matches',
      'Show hidden (cached) components',
    ]);
    expect(boxes.map((l) => l.querySelector('input')!.checked)).toEqual([false, true, false, false, false]);
    boxes[0].querySelector('input')!.click();
    expect(onChange).toHaveBeenLastCalledWith('treeHide', { templateControllers: true, attributes: true, framework: false, names: '', namesOn: false });
    boxes[3].querySelector('input')!.click();
    expect(onChange).toHaveBeenLastCalledWith('treeHide', expect.objectContaining({ namesOn: true }));
    boxes[4].querySelector('input')!.click();
    expect(onChange).toHaveBeenLastCalledWith('treeCached', true);
    await stop(true);
  });

  it('Field and error: an invalid pattern shows the error at once, and the field is emitted 300 ms after the last key', async () => {
    jest.useFakeTimers();
    try {
      const { appHost, onChange, stop } = await renderTree();
      const field = group(appHost)!.querySelector<HTMLInputElement>('input[aria-label="Name pattern"]')!;
      expect([field.type, field.placeholder, field.getAttribute('aria-describedby')]).toEqual(['text', '^ux-', null]);
      field.value = 'ux-(';
      field.dispatchEvent(new Event('input'));
      await tasksSettled();
      const error = group(appHost)!.querySelector('[role=alert]')!;
      expect(error.textContent!.trim()).toBe('Not a valid regular expression');
      expect([field.getAttribute('aria-describedby'), field.getAttribute('aria-invalid')]).toEqual([error.id, 'true']);
      jest.advanceTimersByTime(300);
      expect(onChange).toHaveBeenLastCalledWith('treeHide', expect.objectContaining({ names: 'ux-(' }));
      onChange.mockClear();
      field.value = 'ux-';
      field.dispatchEvent(new Event('input'));
      jest.advanceTimersByTime(299);
      expect(onChange).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(onChange).toHaveBeenLastCalledWith('treeHide', { templateControllers: false, attributes: true, framework: false, names: 'ux-', namesOn: false });
      await tasksSettled();
      expect(group(appHost)!.querySelector('[role=alert]')).toBeNull();
      await stop(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('settings-page about line', () => {
  const lines = (about: Element) => [...about.querySelectorAll(':scope > span')].map((s) => s.textContent!.replace(/\s+/g, ' ').trim());

  async function renderAbout(version: number | null, versions: Record<string, { version: string; url: string }> | null = null) {
    const App = class {
      extensionVersion = '2.0.0';
      aureliaVersion = version;
      packageVersions = versions;
    };
    const fixture = createFixture(
      '<settings-page extension-version.bind="extensionVersion" aurelia-version.bind="aureliaVersion" package-versions.bind="packageVersions"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return fixture;
  }

  it('ends with the extension version and the detected Aurelia version and the docs link', async () => {
    const { appHost, stop } = await renderAbout(2);
    const about = page(appHost)!.lastElementChild as HTMLElement;
    expect(about.classList.contains('settings-about')).toBe(true);
    expect(lines(about)).toEqual(['Aurelia DevTools 2.0.0', 'Unofficial fork - original by Aurelia Team', 'Aurelia 2 on this page', 'User guide · Aurelia home page · Aurelia docs']);
    await stop(true);
  });

  it('links the original project, the user guide, the Aurelia home page and the docs in a new tab', async () => {
    const { appHost, stop } = await renderAbout(2);
    const about = page(appHost)!.querySelector('.settings-about')!;
    expect([...about.querySelectorAll('a')].map((a) => [a.textContent!.trim(), a.getAttribute('href'), a.getAttribute('target'), a.getAttribute('rel')])).toEqual([
      ['original by Aurelia Team', 'https://github.com/aurelia/devtools', '_blank', 'noopener noreferrer'],
      ['User guide', 'https://rar91279.github.io/devtools/', '_blank', 'noopener noreferrer'],
      ['Aurelia home page', 'https://aurelia.io', '_blank', 'noopener noreferrer'],
      ['Aurelia docs', 'https://docs.aurelia.io', '_blank', 'noopener noreferrer'],
    ]);
    expect([...about.querySelectorAll('.settings-links > span')].map((s) => s.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
    expect(about.querySelectorAll('button').length).toBe(0);
    await stop(true);
  });

  it('shows the exact Aurelia version a script URL proves, naming the package and the URL', async () => {
    const url = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs';
    const { appHost, stop } = await renderAbout(2, { aurelia: { version: '2.0.0-rc.2', url } });
    const line = page(appHost)!.querySelectorAll('.settings-about > span')[2];
    expect(line.textContent!.trim()).toBe('Aurelia 2.0.0-rc.2 on this page');
    expect(line.getAttribute('title')).toBe(`From aurelia in ${url}`);
    await stop(true);
  });

  it('keeps the major version without proof or when the proven major differs', async () => {
    for (const versions of [{}, { aurelia: { version: '2.0.0-rc.2', url: 'https://unpkg.com/aurelia@2.0.0-rc.2/x.js' } }]) {
      const { appHost, stop } = await renderAbout(1, versions);
      const line = page(appHost)!.querySelectorAll('.settings-about > span')[2];
      expect(line.textContent!.trim()).toBe('Aurelia 1 on this page');
      expect(line.hasAttribute('title')).toBe(false);
      await stop(true);
    }
  });

  it('leaves out the page line while no Aurelia version is detected', async () => {
    const { appHost, stop } = await renderAbout(null);
    const about = page(appHost)!.querySelector('.settings-about')!;
    expect(lines(about)).toEqual(['Aurelia DevTools 2.0.0', 'Unofficial fork - original by Aurelia Team', 'User guide · Aurelia home page · Aurelia docs']);
    await stop(true);
  });
});

describe('settings-page editor group', () => {
  async function renderEditor(editor: Record<string, string>, onChange = mock()) {
    const App = class {
      editor = editor;
      onChange = onChange;
    };
    const fixture = createFixture(
      '<settings-page editor.bind="editor" on-change.bind="onChange"></settings-page>',
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const group = (root: Element) => [...root.querySelectorAll('fieldset')].find((f) => f.querySelector('legend')!.textContent === 'Editor')!;
  const field = (root: Element, label: string) => [...group(root).querySelectorAll('label')].find((l) => l.textContent!.trim().startsWith(label))?.querySelector('input, select') as HTMLInputElement | undefined;
  const change = (element: HTMLInputElement, value: string) => {
    element.value = value;
    element.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('is absent unless the editor settings are bound', async () => {
    const { appHost, stop } = await render();
    expect([...appHost.querySelectorAll('legend')].map((l) => l.textContent)).not.toContain('Editor');
    await stop(true);
  });

  it('names the origin the root belongs to', async () => {
    const App = class {
      editor = { root: '', preset: 'vscode', template: '' };
      origin: string | null = 'http://localhost:5173';
    };
    const fixture = createFixture('<settings-page editor.bind="editor" editor-origin.bind="origin"></settings-page>', App, [PageElement, Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    const label = () => field(fixture.appHost, 'Project root')!.closest('label')!.textContent!.trim();
    expect(label()).toBe('Project root for localhost:5173');
    fixture.component.origin = null;
    await tasksSettled();
    expect(label()).toBe('Project root');
    await fixture.stop(true);
  });

  it('shows the root and preset, the JetBrains hint, and no template field', async () => {
    const { appHost, stop } = await renderEditor({ root: '', preset: 'jetbrains', template: '' });
    expect(field(appHost, 'Project root')!.getAttribute('placeholder')).toBe('C:\\dev\\my-app');
    const select = field(appHost, 'Open with') as unknown as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent!.trim())).toEqual(['JetBrains IDEs', 'VS Code', 'Cursor', 'Windsurf', 'Zed', 'Dev server (Vite)', 'Custom URL']);
    expect(select.value).toBe('jetbrains');
    expect(field(appHost, 'URL template')).toBeUndefined();
    const hints = [...group(appHost).querySelectorAll('.setting-hint')].map((p) => p.textContent!.trim());
    expect(hints).toEqual(['Turn on "Allow unsigned requests" in the IDE\'s Settings (search for it). IDEs from 2026 also need the "IDE Remote Control" plugin to open files directly. Each running JetBrains IDE uses its own port from 63342.']);
    await stop(true);
  });

  it('shows no IDE, port or template with the Vite dev server', async () => {
    const { appHost, stop } = await renderEditor({ root: '', preset: 'vite', template: '' });
    expect((field(appHost, 'Open with') as unknown as HTMLSelectElement).selectedOptions[0].textContent!.trim()).toBe('Dev server (Vite)');
    expect(field(appHost, 'IDE')).toBeUndefined();
    expect(field(appHost, 'URL template')).toBeUndefined();
    await stop(true);
  });

  it('shows the placeholder line only for Custom URL and no Link handling sentence', async () => {
    const hintsFor = async (preset: string) => {
      const { appHost, stop } = await renderEditor({ root: '', preset, template: '' });
      const hints = [...group(appHost).querySelectorAll('.setting-hint')].map((p) => p.textContent!.trim());
      await stop(true);
      return hints;
    };
    expect(await hintsFor('vscode')).toEqual([]);
    expect(await hintsFor('zed')).toEqual([]);
    expect(await hintsFor('vite')).toEqual([]);
    expect(await hintsFor('custom')).toEqual(['Placeholders: {path}, {relativePath}, {line}, {column}']);
    expect((await hintsFor('jetbrains')).join(' ')).not.toContain('Link handling');
  });

  describe('detected project root', () => {
    const DETECTED = 'C:\\dev\\my-app';
    async function renderDetected(root: string, detectedRoot: string | null, onChange = mock()) {
      const App = class {
        editor = { root, preset: 'vscode', template: '' };
        detectedRoot = detectedRoot;
        onChange = onChange;
      };
      const fixture = createFixture(
        '<settings-page editor.bind="editor" detected-root.bind="detectedRoot" on-change.bind="onChange"></settings-page>',
        App,
        [PageElement, Registration.instance(IPlatform, PLATFORM)]
      );
      await fixture.startPromise;
      return Object.assign(fixture, { onChange });
    }
    const rootHint = (root: Element) => root.querySelector('#editor-root-hint')?.textContent!.replace(/\s+/g, ' ').trim() ?? null;
    const useButton = (root: Element) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Use this folder');
    const workspaceLine = (root: Element) => [...group(root).querySelectorAll('.setting-hint')].find((p) => p.textContent!.includes('Sources > Workspace'))?.textContent!.trim();

    it('shows the detected folder as the value while no root is saved', async () => {
      const { appHost, onChange, stop } = await renderDetected('', DETECTED);
      const input = field(appHost, 'Project root') as HTMLInputElement;
      expect(input.value).toBe(DETECTED);
      expect(input.getAttribute('aria-describedby')).toBe('editor-root-hint');
      expect(rootHint(appHost)).toBe('Detected from your dev server.');
      expect(useButton(appHost)).toBeUndefined();
      expect(workspaceLine(appHost)).toBe('To edit files on disk from Sources, connect this folder in Sources > Workspace.');
      expect(onChange).not.toHaveBeenCalled();
      await stop(true);
    });

    it('shows the detected folder again after the saved root is cleared', async () => {
      const { appHost, component, onChange, stop } = await renderDetected('C:\\dev\\other', DETECTED);
      onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
      const input = field(appHost, 'Project root') as HTMLInputElement;
      input.value = '';
      input.dispatchEvent(new Event('change'));
      await tasksSettled();
      expect(onChange.mock.calls).toEqual([['editor', { root: '', preset: 'vscode', template: '' }]]);
      expect(input.value).toBe(DETECTED);
      expect(rootHint(appHost)).toBe('Detected from your dev server.');
      await stop(true);
    });

    it('puts the detected folder back when the shown folder is cleared', async () => {
      const { appHost, component, onChange, stop } = await renderDetected('', DETECTED);
      onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
      const input = field(appHost, 'Project root') as HTMLInputElement;
      input.value = '';
      input.dispatchEvent(new Event('change'));
      await tasksSettled();
      expect(input.value).toBe(DETECTED);
      await stop(true);
    });

    it('saves the detected folder through the editor prefs and focuses the root field', async () => {
      const { appHost, component, onChange, stop } = await renderDetected('C:\\dev\\other', DETECTED);
      onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
      useButton(appHost)!.click();
      await tasksSettled();
      expect(onChange.mock.calls).toEqual([['editor', { root: DETECTED, preset: 'vscode', template: '' }]]);
      expect(rootHint(appHost)).toBeNull();
      expect(document.activeElement?.id).toBe('editor-root');
      await stop(true);
    });

    it('points out a different folder from the dev server', async () => {
      const { appHost, stop } = await renderDetected('C:\\dev\\other', DETECTED);
      expect(rootHint(appHost)).toBe('Your dev server reports a different folder: C:\\dev\\my-app. Use this folder');
      expect(field(appHost, 'Project root')!.getAttribute('placeholder')).toBe('C:\\dev\\my-app');
      await stop(true);
    });

    it('adds no row when the saved root matches or nothing is detected', async () => {
      const same = await renderDetected('C:\\dev\\my-app', DETECTED);
      expect(rootHint(same.appHost)).toBeNull();
      expect(useButton(same.appHost)).toBeUndefined();
      expect(workspaceLine(same.appHost)).toBe('To edit files on disk from Sources, connect this folder in Sources > Workspace.');
      await same.stop(true);
      const none = await renderDetected('', null);
      expect(rootHint(none.appHost)).toBeNull();
      expect(workspaceLine(none.appHost)).toBeUndefined();
      expect(field(none.appHost, 'Project root')!.getAttribute('aria-describedby')).toBeNull();
      await none.stop(true);
    });
  });

  describe('JetBrains IDE choice', () => {
    const realFetch = globalThis.fetch;
    let answering: Record<number, string>;
    let fetchMock: ReturnType<typeof mock>;

    beforeEach(() => {
      answering = {};
      fetchMock = mock(async (url: string) => {
        const product = answering[Number(new URL(url).port)];
        if (!product) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify({ productName: product }));
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;
    });

    afterEach(() => {
      globalThis.fetch = realFetch;
    });

    const ideSelect = (root: Element) => field(root, 'IDE') as unknown as HTMLSelectElement | undefined;
    const options = (root: Element) => [...ideSelect(root)!.options].map((o) => o.textContent!.trim());
    const selected = (root: Element) => ideSelect(root)!.selectedOptions[0]?.textContent!.trim();
    const searchAgain = (root: Element) => [...group(root).querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Search again') as HTMLButtonElement | undefined;
    const settle = async () => {
      for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        await tasksSettled();
      }
    };
    const scannedPorts = () => fetchMock.mock.calls.map(([url]) => Number(new URL(String(url)).port));

    const renderScanned = async (editor: object) => {
      const fixture = await renderEditor(editor as any);
      await settle();
      searchAgain(fixture.appHost)!.click();
      return fixture;
    };

    it('sends no request when Settings opens and shows the stored IDE by name', async () => {
      const { appHost, stop } = await renderEditor({ root: 'C:/a', preset: 'jetbrains', template: '', port: 63343, product: 'RustRover' } as any);
      await settle();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(options(appHost)).toEqual(['RustRover (port 63343)']);
      expect(selected(appHost)).toBe('RustRover (port 63343)');
      expect(searchAgain(appHost)).toBeDefined();
      await stop(true);
    });

    it('shows a stored port without a name as Port <p>', async () => {
      const { appHost, stop } = await renderEditor({ root: 'C:/a', preset: 'jetbrains', template: '', port: 63342 } as any);
      await settle();
      expect(fetchMock).not.toHaveBeenCalled();
      expect(options(appHost)).toEqual(['Port 63342']);
      await stop(true);
    });

    it('lists the IDEs found on 63342 to 63352 in port order and stores the chosen port and name', async () => {
      answering = { 63343: 'RustRover', 63342: 'WebStorm' };
      const { appHost, onChange, stop } = await renderScanned({ root: 'C:/a', preset: 'jetbrains', template: '' });
      await tasksSettled();
      expect(options(appHost)).toEqual(['Searching for JetBrains IDEs…']);
      expect(ideSelect(appHost)!.disabled).toBe(true);
      await settle();
      expect(options(appHost)).toEqual(['WebStorm (port 63342)', 'RustRover (port 63343)']);
      expect(selected(appHost)).toBe('WebStorm (port 63342)');
      expect(ideSelect(appHost)!.disabled).toBe(false);
      expect([...new Set(scannedPorts())].sort()).toEqual(Array.from({ length: 11 }, (_, i) => 63342 + i));
      change(ideSelect(appHost) as unknown as HTMLInputElement, '63343');
      expect(onChange).toHaveBeenLastCalledWith('editor', { root: 'C:/a', preset: 'jetbrains', template: '', port: 63343, product: 'RustRover' });
      expect(searchAgain(appHost)!.getAttribute('title')).toBe('Look for running JetBrains IDEs on ports 63342 to 63352');
      await stop(true);
    });

    it('scans once more on Search again', async () => {
      const { appHost, stop } = await renderScanned({ root: 'C:/a', preset: 'jetbrains', template: '' });
      await settle();
      expect(options(appHost)).toEqual(['Port 63342 (no IDE found)']);
      answering = { 63345: 'PyCharm' };
      const calls = fetchMock.mock.calls.length;
      searchAgain(appHost)!.click();
      await settle();
      expect(fetchMock.mock.calls.length - calls).toBe(11);
      expect(options(appHost)).toEqual(['Port 63342 (not answering)', 'PyCharm (port 63345)']);
      await stop(true);
    });

    it('keeps a stored port that does not answer selected', async () => {
      answering = { 63342: 'WebStorm' };
      const { appHost, stop } = await renderScanned({ root: 'C:/a', preset: 'jetbrains', template: '', port: 63343 });
      await settle();
      expect(options(appHost)).toEqual(['WebStorm (port 63342)', 'Port 63343 (not answering)']);
      expect(selected(appHost)).toBe('Port 63343 (not answering)');
      await stop(true);
    });

    it('shows no IDE select and scans nothing for other presets, and scans when JetBrains is chosen', async () => {
      const { appHost, component, onChange, stop } = await renderEditor({ root: 'C:/a', preset: 'vscode', template: '' });
      onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
      await settle();
      expect(ideSelect(appHost)).toBeUndefined();
      expect(searchAgain(appHost)).toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();
      change(field(appHost, 'Open with')!, 'jetbrains');
      await settle();
      expect(options(appHost)).toEqual(['Port 63342 (no IDE found)']);
      expect(fetchMock).toHaveBeenCalledTimes(11);
      change(field(appHost, 'Open with')!, 'vscode');
      change(field(appHost, 'Open with')!, 'jetbrains');
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(22);
      await stop(true);
    });
  });

  it.each([
    ['zed', 'Zed'],
    ['vscode', 'VS Code'],
    ['custom', 'Custom URL'],
  ])('shows the stored %s preset when Settings opens', async (preset, label) => {
    const { appHost, stop } = await renderEditor({ root: 'C:/dev/app', preset, template: '' });
    const select = field(appHost, 'Open with') as unknown as HTMLSelectElement;
    expect([select.value, select.selectedOptions[0]?.textContent!.trim()]).toEqual([preset, label]);
    await stop(true);
  });

  it('keeps showing a chosen preset after Settings closes and opens again', async () => {
    const first = await renderEditor({ root: 'C:/a', preset: 'jetbrains', template: '' });
    first.onChange.mockImplementation((_key: string, value: any) => (first.component.editor = value));
    change(field(first.appHost, 'Open with')!, 'vscode');
    const stored = first.component.editor;
    await first.stop(true);
    const again = await renderEditor(stored as any);
    const select = field(again.appHost, 'Open with') as unknown as HTMLSelectElement;
    expect([stored.preset, select.value, select.selectedOptions[0]?.textContent!.trim()]).toEqual(['vscode', 'vscode', 'VS Code']);
    await again.stop(true);
  });

  it('leaves the default editor at JetBrains when a first-time user picks another preset', async () => {
    localStorage.removeItem('au-devtools.editor');
    const opener = DI.createContainer().register(Registration.instance(SidebarDebugHost, {})).get(IEditorOpener);
    opener.load();
    const { appHost, stop } = await renderEditor(opener.prefs as any);
    change(field(appHost, 'Open with')!, 'zed');
    expect(DEFAULT_EDITOR.preset).toBe('jetbrains');
    await stop(true);
  });

  it('emits the root and the preset with the other values kept', async () => {
    const { appHost, onChange, stop } = await renderEditor({ root: '', preset: 'jetbrains', template: 'x://{path}' });
    change(field(appHost, 'Project root')!, 'C:\\dev\\app');
    expect(onChange).toHaveBeenLastCalledWith('editor', { root: 'C:\\dev\\app', preset: 'jetbrains', template: 'x://{path}' });
    change(field(appHost, 'Open with')!, 'vscode');
    expect(onChange).toHaveBeenLastCalledWith('editor', { root: '', preset: 'vscode', template: 'x://{path}' });
    await stop(true);
  });

  it('shows and focuses the URL template for Custom URL and hides it for VS Code', async () => {
    const { appHost, stop, component, onChange } = await renderEditor({ root: 'C:/a', preset: 'vscode', template: '' });
    onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
    change(field(appHost, 'Open with')!, 'custom');
    await tasksSettled();
    const template = field(appHost, 'URL template')!;
    expect(template).toBeDefined();
    expect(document.activeElement?.id).toBe(template.id);
    expect(group(appHost).querySelector('.setting-hint')!.textContent).not.toContain('Allow unsigned requests');
    component.editor = { root: 'C:/a', preset: 'vscode', template: '' };
    await tasksSettled();
    expect(field(appHost, 'URL template')).toBeUndefined();
    await stop(true);
  });

  it('marks a template without {path} or {relativePath} invalid and does not emit it', async () => {
    const { appHost, onChange, stop } = await renderEditor({ root: 'C:/a', preset: 'custom', template: '' });
    const template = field(appHost, 'URL template')!;
    change(template, 'myeditor://open');
    await tasksSettled();
    expect(template.getAttribute('aria-invalid')).toBe('true');
    const message = () => group(appHost).querySelector('.notice-error[role="alert"]')?.textContent ?? null;
    expect(message()).toBe('The template needs {path} or {relativePath}');
    expect(onChange).not.toHaveBeenCalled();
    change(template, 'myeditor://open?f={path}');
    await tasksSettled();
    expect([template.getAttribute('aria-invalid'), message()]).toEqual([null, null]);
    expect(onChange).toHaveBeenLastCalledWith('editor', { root: 'C:/a', preset: 'custom', template: 'myeditor://open?f={path}' });
    await stop(true);
  });
});

describe('shell editor settings', () => {
  beforeEach(() => localStorage.clear());

  const ORIGIN = 'http://localhost:4173';
  const ROOT_KEY = `au-devtools.editor-root.${ORIGIN}`;
  const create = <T>(type: new (...args: any[]) => T, container = DI.createContainer(), url = `${ORIGIN}/`) =>
    container.register(Registration.instance(SidebarDebugHost, { ...stubHost(), getPageUrl: mock().mockResolvedValue(url) })).get(type) as any;
  const attach = async (...shells: any[]) => {
    shells.forEach((shell) => shell.attaching());
    await new Promise((resolve) => setTimeout(resolve, 0));
  };

  it('defaults to JetBrains with no root, stores changes and syncs them to the other surface', async () => {
    const panel = create(PanelApp);
    const sidebar = create(SidebarApp);
    await attach(panel, sidebar);
    expect(panel.editor.prefs).toEqual({ root: '', preset: 'jetbrains', template: '' });
    panel.applySetting('editor', { root: 'C:\\dev\\app', preset: 'vscode', template: '' });
    expect(JSON.parse(localStorage.getItem('au-devtools.editor')!)).toEqual({ preset: 'vscode', template: '' });
    expect(localStorage.getItem(ROOT_KEY)).toBe('C:\\dev\\app');
    expect(panel.announcer.message).toBe('Project root set to C:\\dev\\app');
    panel.applySetting('editor', { root: 'C:\\dev\\app', preset: 'zed', template: '' });
    expect(panel.announcer.message).toBe('Editor settings saved');
    window.dispatchEvent(new StorageEvent('storage', { key: ROOT_KEY }));
    expect(sidebar.editor.prefs.root).toBe('C:\\dev\\app');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.editor' }));
    expect(sidebar.editor.prefs.preset).toBe('zed');
    panel.detaching();
    sidebar.detaching();
  });

  it('leaves the root alone when another origin saves its own', async () => {
    const panel = create(PanelApp);
    const other = create(SidebarApp, DI.createContainer(), 'http://localhost:4181/');
    await attach(panel, other);
    expect(panel.editor.origin).toBe(ORIGIN);
    panel.applySetting('editor', { ...panel.editor.prefs, root: 'C:/dev/app-a' });
    other.applySetting('editor', { ...other.editor.prefs, root: 'C:/dev/app-b' });
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.editor-root.http://localhost:4181' }));
    expect(panel.editor.prefs.root).toBe('C:/dev/app-a');
    expect(other.editor.prefs.root).toBe('C:/dev/app-b');
    panel.detaching();
    other.detaching();
  });

  it('moves an old global root to the origin only once Aurelia is detected there', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/dev/app', preset: 'vscode', template: '' }));
    const sidebar = create(SidebarApp);
    await attach(sidebar);
    expect(sidebar.editor.prefs.root).toBe('');
    expect(localStorage.getItem(ROOT_KEY)).toBeNull();
    sidebar.debugHost.getDetectionState.mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
    await sidebar.refreshDetectionState();
    expect(sidebar.editor.prefs.root).toBe('C:/dev/app');
    expect(localStorage.getItem(ROOT_KEY)).toBe('C:/dev/app');
    sidebar.detaching();
  });

  it('keeps the preset one surface stored when the other then changes only the root', async () => {
    const panel = create(PanelApp);
    const sidebar = create(SidebarApp);
    await attach(panel, sidebar);
    panel.applySetting('editor', { ...panel.editor.prefs, preset: 'zed' });
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.editor' }));
    sidebar.applySetting('editor', { ...sidebar.editor.prefs, root: 'C:/dev/app' });
    expect(JSON.parse(localStorage.getItem('au-devtools.editor')!)).toEqual({ preset: 'zed', template: '' });
    expect(localStorage.getItem(ROOT_KEY)).toBe('C:/dev/app');
    panel.detaching();
    sidebar.detaching();
  });

  it('reads the dev server folder on attach, navigation and frame change', async () => {
    const host = stubHost();
    host.detectWorkspaceRoot.mockResolvedValue('C:\\dev\\my-app');
    const panel = DI.createContainer().register(Registration.instance(SidebarDebugHost, host)).get(PanelApp) as any;
    panel.attaching();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(panel.editor.detectedRoot).toBe('C:\\dev\\my-app');
    host.detectWorkspaceRoot.mockResolvedValue(null);
    panel.onInspectedPageNavigated();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(panel.editor.detectedRoot).toBeNull();
    host.detectWorkspaceRoot.mockResolvedValue('/srv/app');
    panel.onFrameChanged();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(panel.editor.detectedRoot).toBe('/srv/app');
    expect(JSON.parse(localStorage.getItem('au-devtools.editor') ?? '{"root":""}').root).toBe('');
    panel.detaching();
  });
});

describe('settings-page record origins row', () => {
  async function renderOrigins(bound: boolean, focus = '') {
    const onChange = mock();
    const App = class {
      recordOrigins = false;
      onChange = onChange;
    };
    const fixture = createFixture(
      `<settings-page ${bound ? 'record-origins.bind="recordOrigins"' : ''} ${focus} on-change.bind="onChange"></settings-page>`,
      App,
      [PageElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const label = 'Record where actions and messages come from';
  const checkbox = (root: Element) =>
    [...page(root)!.querySelectorAll('label')].find((l) => l.textContent!.includes(label))?.querySelector('input') as HTMLInputElement | undefined;

  it('is shown only where bound (the panel), unchecked, last in Recording, with its hint', async () => {
    const { appHost, stop } = await renderOrigins(true);
    const box = checkbox(appHost)!;
    expect(box.checked).toBe(false);
    const recording = box.closest('fieldset')!;
    expect(recording.querySelector('legend')!.textContent).toBe('Recording');
    expect([...recording.querySelectorAll('label')].pop()!.textContent!.trim()).toBe(label);
    expect(appHost.querySelector('#' + box.getAttribute('aria-describedby'))!.textContent!.trim()).toBe(
      'Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower.'
    );
    await stop(true);
    const hidden = await renderOrigins(false);
    expect(checkbox(hidden.appHost)).toBeUndefined();
    await hidden.stop(true);
  });

  it('emits the flag on toggle', async () => {
    const { appHost, onChange, stop } = await renderOrigins(true);
    checkbox(appHost)!.click();
    expect(onChange).toHaveBeenCalledWith('recordOrigins', true);
    await stop(true);
  });

  it('opens focused on the checkbox for Open Settings', async () => {
    const { appHost, stop } = await renderOrigins(true, `focus-target="${RECORD_ORIGINS_FIELD_ID}"`);
    expect(document.activeElement?.id).toBe(checkbox(appHost)!.id);
    expect(checkbox(appHost)!.id).toBe(RECORD_ORIGINS_FIELD_ID);
    await stop(true);
  });
});

describe('shell record origins', () => {
  beforeEach(() => localStorage.clear());

  it('stores the pref, pushes it to the hook and announces it', () => {
    const host = { ...stubHost(), setOriginCapture: mock().mockResolvedValue(true) };
    const app = DI.createContainer().register(Registration.instance(SidebarDebugHost, host)).get(PanelApp) as any;
    const matchMedia = spyOn(window, 'matchMedia').mockReturnValue({ matches: false, addEventListener: mock(), removeEventListener: mock() } as any);
    app.attaching();
    expect([app.recordOrigins, localStorage.getItem('au-devtools.recordOrigins')]).toEqual([true, null]);
    app.applySetting('recordOrigins', false);
    expect([app.recordOrigins, localStorage.getItem('au-devtools.recordOrigins')]).toEqual([false, 'false']);
    expect(host.setOriginCapture).toHaveBeenLastCalledWith(false);
    expect(app.announcer.message).toBe('Record where actions and messages come from off');
    app.detaching();
    const again = DI.createContainer().register(Registration.instance(SidebarDebugHost, host)).get(PanelApp) as any;
    again.attaching();
    expect(again.recordOrigins).toBe(false);
    again.applySetting('recordOrigins', true);
    expect([again.recordOrigins, localStorage.getItem('au-devtools.recordOrigins')]).toEqual([true, 'true']);
    expect(host.setOriginCapture).toHaveBeenLastCalledWith(true);
    expect(again.announcer.message).toBe('Record where actions and messages come from on');
    again.detaching();
    matchMedia.mockRestore();
  });
});
