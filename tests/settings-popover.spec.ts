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
    expect(labels).toEqual(['Follow Elements selection', 'Highlight on hover', 'Flash components on update', 'Show Aurelia in the Performance panel', 'Auto', 'Light', 'Dark']);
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
    inputs[2].click();
    inputs[3].click();
    inputs[6].click();
    expect(onChange.mock.calls).toEqual([
      ['highlight', false],
      ['updateHighlight', true],
      ['performanceTrack', true],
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
    onThemeChange: mock().mockReturnValue(mock()),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue(null),
    getExtensionVersion: mock().mockReturnValue('2.0.0'),
    listFrames: mock().mockResolvedValue([]),
    onFrameDocumentAdded: mock().mockReturnValue(mock()),
    detectWorkspaceRoot: mock().mockResolvedValue(null),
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
    expect(panel.treeHide).toEqual({ templateControllers: false, attributes: false, framework: false });
    panel.applySetting('treeHide', { templateControllers: true, attributes: false, framework: true });
    expect(panel.treeHide).toEqual({ templateControllers: true, attributes: false, framework: true });
    expect(JSON.parse(localStorage.getItem('au-devtools.tree.hide')!)).toEqual({ templateControllers: true, attributes: false, framework: true });
    expect(panel.announcer.message).toBe('Tree rows hidden: template controllers, framework elements');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.tree.hide' }));
    expect(sidebar.treeHide).toEqual({ templateControllers: true, attributes: false, framework: true });
    panel.applySetting('treeHide', { templateControllers: false, attributes: false, framework: false });
    expect(panel.announcer.message).toBe('All tree rows shown');
    panel.detaching();
    sidebar.detaching();
  });

  it('ignores an invalid stored tree hide setting', () => {
    localStorage.setItem('au-devtools.tree.hide', '{"templateControllers":"yes"');
    const app = create(PanelApp);
    app.attaching();
    expect(app.treeHide).toEqual({ templateControllers: false, attributes: false, framework: false });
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

describe('settings-popover performance track row', () => {
  async function renderTrack(state: { supported?: boolean; error?: string | null; version?: number | null } = {}) {
    const onChange = mock();
    const onClose = mock();
    const App = class {
      performanceTrack = false;
      supported = state.supported ?? true;
      error = state.error ?? null;
      version = state.version ?? 2;
      onChange = onChange;
      onClose = onClose;
    };
    const fixture = createFixture(
      '<settings-popover performance-track.bind="performanceTrack" performance-track-supported.bind="supported" performance-track-error.bind="error" aurelia-version.bind="version" on-change.bind="onChange" on-close.bind="onClose"></settings-popover>',
      App,
      [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    gear(fixture.appHost).click();
    await tasksSettled();
    return Object.assign(fixture, { onChange, onClose });
  }

  const checkbox = (root: Element) =>
    [...dialog(root)!.querySelectorAll('label')].find((l) => l.textContent!.includes('Performance panel'))!.querySelector('input') as HTMLInputElement;
  const description = (root: Element) => {
    const ids = checkbox(root).getAttribute('aria-describedby')!.split(' ');
    return ids.map((id) => root.querySelector(`#${id}`)!.textContent!.trim()).join(' ');
  };
  const HELP = 'Adds an Aurelia track to Performance recordings. Turn on "Show custom tracks" in the Performance capture settings.';

  it('is unchecked by default and described by the custom tracks help', async () => {
    const { appHost, tearDown } = await renderTrack();
    const input = checkbox(appHost);
    expect(input.checked).toBe(false);
    expect(input.hasAttribute('aria-disabled')).toBe(false);
    expect(description(appHost)).toBe(HELP);
    expect(dialog(appHost)!.querySelector('#performance-track-help.setting-hint')!.textContent!.trim()).toBe(HELP);
    expect(dialog(appHost)!.querySelector('.setting-help')).toBeNull();
    await tearDown();
  });

  it('comes after the hover row and before the Theme group', async () => {
    const { appHost, tearDown } = await renderTrack();
    const inputs = [...dialog(appHost)!.querySelectorAll('input')];
    expect(inputs.indexOf(checkbox(appHost))).toBe(3);
    expect(checkbox(appHost).compareDocumentPosition(dialog(appHost)!.querySelector('fieldset')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await tearDown();
  });

  it('emits the flag on toggle', async () => {
    const { appHost, onChange, tearDown } = await renderTrack();
    checkbox(appHost).click();
    expect(onChange).toHaveBeenCalledWith('performanceTrack', true);
    await tearDown();
  });

  it('stays focusable but ignores activation in Chrome older than 128', async () => {
    const { appHost, onChange, tearDown } = await renderTrack({ supported: false });
    const input = checkbox(appHost);
    expect(input.getAttribute('aria-disabled')).toBe('true');
    expect(input.disabled).toBe(false);
    expect(input.tabIndex).not.toBe(-1);
    input.click();
    await tasksSettled();
    expect(input.checked).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(description(appHost)).toBe('Needs Chrome 128 or later.');
    await tearDown();
  });

  it('adds the Aurelia 1 note and stays usable', async () => {
    const { appHost, tearDown } = await renderTrack({ version: 1 });
    expect(description(appHost)).toBe(`${HELP} Aurelia 1: only navigation and messages are shown.`);
    expect(checkbox(appHost).hasAttribute('aria-disabled')).toBe(false);
    await tearDown();
  });

  it('replaces the help line with an alert on error', async () => {
    const { appHost, tearDown } = await renderTrack({ error: 'Could not reach the page: DevTools hook not available' });
    const alert = dialog(appHost)!.querySelector('[role="alert"]')!;
    expect(alert.textContent!.trim()).toBe('Could not reach the page: DevTools hook not available');
    expect(description(appHost)).toBe('Could not reach the page: DevTools hook not available');
    expect(dialog(appHost)!.textContent).not.toContain('Show custom tracks');
    await tearDown();
  });

  it('calls onClose when the dialog closes', async () => {
    const { appHost, onClose, tearDown } = await renderTrack();
    checkbox(appHost).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tasksSettled();
    expect(onClose).toHaveBeenCalledTimes(1);
    await tearDown();
  });
});

describe('settings-popover update highlight row', () => {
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
      '<settings-popover update-highlight.bind="updateHighlight" update-highlight-error.bind="error" aurelia-version.bind="version" on-change.bind="onChange" on-update-highlight-retry.bind="onRetry"></settings-popover>',
      App,
      [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    gear(fixture.appHost).click();
    await tasksSettled();
    return Object.assign(fixture, { onChange, onRetry });
  }

  const checkbox = (root: Element) =>
    [...dialog(root)!.querySelectorAll('label')].find((l) => l.textContent!.includes('Flash components on update'))!.querySelector('input') as HTMLInputElement;
  const description = (root: Element) => root.querySelector('#' + checkbox(root).getAttribute('aria-describedby'))!.textContent!.trim();

  it('follows the hover row, is unchecked, has its shortcut and hint', async () => {
    const { appHost, tearDown } = await renderUpdate();
    const inputs = [...dialog(appHost)!.querySelectorAll('input')];
    const hover = [...dialog(appHost)!.querySelectorAll('label')].find((l) => l.textContent!.includes('Highlight on hover'))!.querySelector('input');
    expect(inputs.indexOf(checkbox(appHost))).toBe(inputs.indexOf(hover!) + 1);
    expect(checkbox(appHost).checked).toBe(false);
    expect(checkbox(appHost).getAttribute('aria-keyshortcuts')).toBe('Alt+U');
    expect(description(appHost)).toBe('Outlines a component when a binding in its template updates the DOM. (Alt+U)');
    expect(checkbox(appHost).hasAttribute('aria-disabled')).toBe(false);
    await tearDown();
  });

  it('emits the flag on toggle', async () => {
    const { appHost, onChange, tearDown } = await renderUpdate();
    checkbox(appHost).click();
    expect(onChange).toHaveBeenCalledWith('updateHighlight', true);
    await tearDown();
  });

  it('is aria-disabled with the reason on Aurelia 1 and ignores activation', async () => {
    const { appHost, onChange, tearDown } = await renderUpdate({ version: 1 });
    const input = checkbox(appHost);
    expect(input.getAttribute('aria-disabled')).toBe('true');
    expect(description(appHost)).toBe('Not available for Aurelia 1.');
    input.click();
    await tasksSettled();
    expect(input.checked).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    await tearDown();
  });

  it('keeps the box checked and shows the error with Retry', async () => {
    const { appHost, onRetry, tearDown } = await renderUpdate({ error: 'Could not attach to bindings: boom' });
    expect(checkbox(appHost).checked).toBe(true);
    const alert = dialog(appHost)!.querySelector('.notice-error[role="alert"]')!;
    expect(alert.textContent).toContain('Could not attach to bindings: boom');
    const retry = [...alert.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Retry')!;
    retry.click();
    expect(onRetry).toHaveBeenCalledTimes(1);
    await tearDown();
  });
});

describe('settings-popover components tree group', () => {
  async function renderTree(onChange = mock()) {
    const App = class {
      treeHide = { templateControllers: false, attributes: true, framework: false };
      onChange = onChange;
    };
    const fixture = createFixture(
      '<settings-popover tree-hide.bind="treeHide" on-change.bind="onChange"></settings-popover>',
      App,
      [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return Object.assign(fixture, { onChange });
  }

  const group = (root: Element) => [...root.querySelectorAll('fieldset')].find((f) => f.querySelector('legend')!.textContent === 'Components tree');

  it('is absent unless the tree settings are bound', async () => {
    const { appHost, tearDown } = await render();
    gear(appHost).click();
    await tasksSettled();
    expect(group(appHost)).toBeUndefined();
    await tearDown();
  });

  it('lists the hide checkboxes with their state and emits the whole setting on change', async () => {
    const { appHost, onChange, tearDown } = await renderTree();
    gear(appHost).click();
    await tasksSettled();
    const boxes = [...group(appHost)!.querySelectorAll('label')];
    expect(boxes.map((l) => l.textContent!.trim())).toEqual([
      'Hide template controllers (if, repeat, with…)',
      'Hide custom attributes',
      'Hide framework elements (au-viewport, au-compose, au-slot)',
    ]);
    expect(boxes.map((l) => l.querySelector('input')!.checked)).toEqual([false, true, false]);
    boxes[0].querySelector('input')!.click();
    expect(onChange).toHaveBeenLastCalledWith('treeHide', { templateControllers: true, attributes: true, framework: false });
    await tearDown();
  });
});

describe('settings-popover about line', () => {
  async function renderAbout(version: number | null) {
    const App = class {
      extensionVersion = '2.0.0';
      aureliaVersion = version;
    };
    const fixture = createFixture(
      '<settings-popover extension-version.bind="extensionVersion" aurelia-version.bind="aureliaVersion"></settings-popover>',
      App,
      [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    return fixture;
  }

  it('ends with the extension version and the detected Aurelia version, without links', async () => {
    const { appHost, tearDown } = await renderAbout(2);
    gear(appHost).click();
    await tasksSettled();
    const about = dialog(appHost)!.lastElementChild as HTMLElement;
    expect(about.classList.contains('settings-about')).toBe(true);
    expect([...about.querySelectorAll('span')].map((s) => s.textContent!.trim())).toEqual(['Aurelia DevTools 2.0.0', 'Aurelia 2 on this page']);
    expect(about.querySelector('a')).toBeNull();
    await tearDown();
  });

  it('leaves out the page line while no Aurelia version is detected', async () => {
    const { appHost, tearDown } = await renderAbout(null);
    gear(appHost).click();
    await tasksSettled();
    const about = dialog(appHost)!.querySelector('.settings-about')!;
    expect([...about.querySelectorAll('span')].map((s) => s.textContent!.trim())).toEqual(['Aurelia DevTools 2.0.0']);
    await tearDown();
  });
});

describe('settings-popover editor group', () => {
  async function renderEditor(editor: Record<string, string>, onChange = mock()) {
    const App = class {
      editor = editor;
      onChange = onChange;
    };
    const fixture = createFixture(
      '<settings-popover editor.bind="editor" on-change.bind="onChange"></settings-popover>',
      App,
      [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
    );
    await fixture.startPromise;
    fixture.appHost.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')!.click();
    await tasksSettled();
    return Object.assign(fixture, { onChange });
  }

  const group = (root: Element) => [...root.querySelectorAll('fieldset')].find((f) => f.querySelector('legend')!.textContent === 'Editor')!;
  const field = (root: Element, label: string) => [...group(root).querySelectorAll('label')].find((l) => l.textContent!.trim().startsWith(label))?.querySelector('input, select') as HTMLInputElement | undefined;
  const change = (element: HTMLInputElement, value: string) => {
    element.value = value;
    element.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('is absent unless the editor settings are bound', async () => {
    const { appHost, tearDown } = await render();
    gear(appHost).click();
    await tasksSettled();
    expect([...appHost.querySelectorAll('legend')].map((l) => l.textContent)).not.toContain('Editor');
    await tearDown();
  });

  it('shows the root and preset, the JetBrains hint, and no template field', async () => {
    const { appHost, tearDown } = await renderEditor({ root: '', preset: 'jetbrains', template: '' });
    expect(field(appHost, 'Project root')!.getAttribute('placeholder')).toBe('C:\\dev\\my-app');
    const select = field(appHost, 'Open with') as unknown as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent!.trim())).toEqual(['JetBrains IDEs', 'VS Code', 'Zed', 'Custom URL']);
    expect(select.value).toBe('jetbrains');
    expect(field(appHost, 'URL template')).toBeUndefined();
    const hint = group(appHost).querySelector('.setting-hint')!.textContent!;
    expect(hint).toContain('Placeholders: {path}, {relativePath}, {line}, {column}');
    expect(hint).toContain('Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests"');
    await tearDown();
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
        '<settings-popover editor.bind="editor" detected-root.bind="detectedRoot" on-change.bind="onChange"></settings-popover>',
        App,
        [PopoverElement, Registration.instance(IPlatform, PLATFORM)]
      );
      await fixture.startPromise;
      fixture.appHost.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')!.click();
      await tasksSettled();
      return Object.assign(fixture, { onChange });
    }
    const rootHint = (root: Element) => root.querySelector('#editor-root-hint')?.textContent!.replace(/\s+/g, ' ').trim() ?? null;
    const useButton = (root: Element) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Use this folder');
    const workspaceLine = (root: Element) => [...group(root).querySelectorAll('.setting-hint')].find((p) => p.textContent!.includes('Sources > Workspace'))?.textContent!.trim();

    it('offers the detected folder while no root is saved', async () => {
      const { appHost, onChange, tearDown } = await renderDetected('', DETECTED);
      const input = field(appHost, 'Project root')!;
      expect(input.getAttribute('placeholder')).toBe(DETECTED);
      expect(input.getAttribute('aria-describedby')).toBe('editor-root-hint');
      expect(rootHint(appHost)).toBe('Detected from your dev server: C:\\dev\\my-app. Use this folder');
      expect(workspaceLine(appHost)).toBe('To edit files on disk from Sources, connect this folder in Sources > Workspace.');
      expect(onChange).not.toHaveBeenCalled();
      await tearDown();
    });

    it('saves the detected folder through the editor prefs and focuses the root field', async () => {
      const { appHost, component, onChange, tearDown } = await renderDetected('', DETECTED);
      onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
      useButton(appHost)!.click();
      await tasksSettled();
      expect(onChange.mock.calls).toEqual([['editor', { root: DETECTED, preset: 'vscode', template: '' }]]);
      expect(rootHint(appHost)).toBeNull();
      expect(document.activeElement?.id).toBe('editor-root');
      await tearDown();
    });

    it('points out a different folder from the dev server', async () => {
      const { appHost, tearDown } = await renderDetected('C:\\dev\\other', DETECTED);
      expect(rootHint(appHost)).toBe('Your dev server reports a different folder: C:\\dev\\my-app. Use this folder');
      expect(field(appHost, 'Project root')!.getAttribute('placeholder')).toBe('C:\\dev\\my-app');
      await tearDown();
    });

    it('adds no row when the saved root matches or nothing is detected', async () => {
      const same = await renderDetected('C:\\dev\\my-app', DETECTED);
      expect(rootHint(same.appHost)).toBeNull();
      expect(useButton(same.appHost)).toBeUndefined();
      expect(workspaceLine(same.appHost)).toBe('To edit files on disk from Sources, connect this folder in Sources > Workspace.');
      await same.tearDown();
      const none = await renderDetected('', null);
      expect(rootHint(none.appHost)).toBeNull();
      expect(workspaceLine(none.appHost)).toBeUndefined();
      expect(field(none.appHost, 'Project root')!.getAttribute('aria-describedby')).toBeNull();
      await none.tearDown();
    });
  });

  it('emits the root and the preset with the other values kept', async () => {
    const { appHost, onChange, tearDown } = await renderEditor({ root: '', preset: 'jetbrains', template: 'x://{path}' });
    change(field(appHost, 'Project root')!, 'C:\\dev\\app');
    expect(onChange).toHaveBeenLastCalledWith('editor', { root: 'C:\\dev\\app', preset: 'jetbrains', template: 'x://{path}' });
    change(field(appHost, 'Open with')!, 'vscode');
    expect(onChange).toHaveBeenLastCalledWith('editor', { root: '', preset: 'vscode', template: 'x://{path}' });
    await tearDown();
  });

  it('shows and focuses the URL template for Custom URL and hides it for VS Code', async () => {
    const { appHost, tearDown, component, onChange } = await renderEditor({ root: 'C:/a', preset: 'vscode', template: '' });
    onChange.mockImplementation((_key: string, value: any) => (component.editor = value));
    change(field(appHost, 'Open with')!, 'custom');
    await tasksSettled();
    const template = field(appHost, 'URL template')!;
    expect(template).toBeDefined();
    expect(document.activeElement).toBe(template);
    expect(group(appHost).querySelector('.setting-hint')!.textContent).not.toContain('Allow unsigned requests');
    component.editor = { root: 'C:/a', preset: 'vscode', template: '' };
    await tasksSettled();
    expect(field(appHost, 'URL template')).toBeUndefined();
    await tearDown();
  });

  it('marks a template without {path} or {relativePath} invalid and does not emit it', async () => {
    const { appHost, onChange, tearDown } = await renderEditor({ root: 'C:/a', preset: 'custom', template: '' });
    const template = field(appHost, 'URL template')!;
    change(template, 'myeditor://open');
    await tasksSettled();
    expect(template.getAttribute('aria-invalid')).toBe('true');
    expect(template.getAttribute('title')).toBe('The template needs {path} or {relativePath}');
    expect(onChange).not.toHaveBeenCalled();
    change(template, 'myeditor://open?f={path}');
    await tasksSettled();
    expect(template.getAttribute('aria-invalid')).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith('editor', { root: 'C:/a', preset: 'custom', template: 'myeditor://open?f={path}' });
    await tearDown();
  });
});

describe('shell editor settings', () => {
  beforeEach(() => localStorage.clear());

  const create = <T>(type: new (...args: any[]) => T, container = DI.createContainer()) =>
    container.register(Registration.instance(SidebarDebugHost, stubHost())).get(type) as any;

  it('defaults to JetBrains with no root, stores changes and syncs them to the other surface', () => {
    const panel = create(PanelApp);
    const sidebar = create(SidebarApp);
    panel.attaching();
    sidebar.attaching();
    expect(panel.editor.prefs).toEqual({ root: '', preset: 'jetbrains', template: '' });
    panel.applySetting('editor', { root: 'C:\\dev\\app', preset: 'vscode', template: '' });
    expect(JSON.parse(localStorage.getItem('au-devtools.editor')!)).toEqual({ root: 'C:\\dev\\app', preset: 'vscode', template: '' });
    expect(panel.announcer.message).toBe('Project root set to C:\\dev\\app');
    panel.applySetting('editor', { root: 'C:\\dev\\app', preset: 'zed', template: '' });
    expect(panel.announcer.message).toBe('Editor settings saved');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.editor' }));
    expect(sidebar.editor.prefs.root).toBe('C:\\dev\\app');
    panel.detaching();
    sidebar.detaching();
  });

  it('reads the dev server folder on attach, navigation and frame change', async () => {
    const host = stubHost();
    host.detectWorkspaceRoot.mockResolvedValue('C:\\dev\\my-app');
    const panel = DI.createContainer().register(Registration.instance(SidebarDebugHost, host)).get(PanelApp) as any;
    panel.attaching();
    await Promise.resolve();
    expect(panel.editor.detectedRoot).toBe('C:\\dev\\my-app');
    host.detectWorkspaceRoot.mockResolvedValue(null);
    panel.onInspectedPageNavigated();
    await Promise.resolve();
    expect(panel.editor.detectedRoot).toBeNull();
    host.detectWorkspaceRoot.mockResolvedValue('/srv/app');
    panel.onFrameChanged();
    await Promise.resolve();
    expect(panel.editor.detectedRoot).toBe('/srv/app');
    expect(JSON.parse(localStorage.getItem('au-devtools.editor') ?? '{"root":""}').root).toBe('');
    panel.detaching();
  });
});
