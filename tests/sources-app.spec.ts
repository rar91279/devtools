import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { SourcesApp } from '@/sources/sources-app';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { defineElement } from './helpers';
import { LAST_SELECTION_EVENT, LAST_SELECTION_KEY, PANEL_VISIBILITY_EVENT } from '@/shared/types';

function stubDebugHost() {
  let sourcesListener: () => void = () => {};
  return {
    frameURL: null as string | null,
    attach: mock(),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getExtensionVersion: mock().mockReturnValue('2.0.0'),
    detectWorkspaceRoot: mock().mockResolvedValue(null),
    viteBase: mock().mockResolvedValue(null),
    getThemeName: mock().mockReturnValue('default'),
    onThemeChange: mock().mockReturnValue(mock()),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    onSourcesSelectionChanged: mock((listener: () => void) => {
      sourcesListener = listener;
      return mock();
    }),
    firePause: () => sourcesListener(),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue({ state: 'detected', version: 2 }),
    getPageUrl: mock().mockResolvedValue(''),
    selectFrame: mock().mockResolvedValue(true),
    selectComponentByKey: mock(),
    stopPicker: mock(),
    readShownValues: mock().mockResolvedValue(null),
    selectConsoleReference: mock().mockResolvedValue([]),
    getConsoleReferences: mock().mockResolvedValue([]),
    watchComponent: mock().mockResolvedValue(true),
    unwatchComponent: mock().mockResolvedValue(true),
    revealHostElement: mock().mockResolvedValue(true),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SourcesApp', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;

  beforeEach(() => {
    localStorage.clear();
    delete (window as any)[LAST_SELECTION_KEY];
    debugHost = stubDebugHost();
    app = DI.createContainer().get(SourcesApp);
    app.debugHost = debugHost;
  });

  afterEach(() => {
    app.detaching();
    delete (window as any)[LAST_SELECTION_KEY];
  });

  it('shows the empty state with no selection', async () => {
    app.attaching();
    await flush();
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    expect(app.showEmpty).toBe(true);
    expect(app.emptyText).toBe('Shows the component last selected in the Aurelia panel or the Elements pane.');
  });

  it('never follows the Elements selection, whatever the setting says', () => {
    localStorage.setItem('au-devtools.followSelection', 'true');
    app.attaching();
    expect(app.followChromeSelection).toBe(false);
  });

  it('No keys for what the pane lacks: ? and Alt+P do nothing, Alt+H still works', () => {
    app.attaching();
    const togglePicker = spyOn(app, 'togglePicker').mockResolvedValue(undefined);
    const toggleHover = spyOn(app, 'toggleHoverHighlight').mockImplementation(() => {});
    const press = (init: KeyboardEventInit) => !document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    expect([press({ key: '?', code: 'Minus', shiftKey: true }), press({ key: 'p', code: 'KeyP', altKey: true })]).toEqual([false, false]);
    expect(app.settingsOpen).toBe(false);
    expect(togglePicker).not.toHaveBeenCalled();
    expect(press({ key: 'h', code: 'KeyH', altKey: true })).toBe(true);
    expect(toggleHover).toHaveBeenCalledTimes(1);
  });

  it('reads the selection handed over before it started', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    expect(debugHost.selectFrame).not.toHaveBeenCalled();
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('aui-4', { paused: true });
  });

  it('reads the selection handed over on show, in its frame', async () => {
    app.attaching();
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-7', frameUrl: 'http://localhost:4173/frame.html' };
    window.dispatchEvent(new Event(LAST_SELECTION_EVENT));
    await flush();
    expect(debugHost.selectFrame).toHaveBeenCalledWith('http://localhost:4173/frame.html', 'sources');
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('aui-7', { paused: true });
  });

  it('reads again at each pause and on Refresh', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.firePause();
    app.refresh();
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(3);
  });

  it('a component link shows that component in the pane and keeps it at the next pause', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.selectComponentByKey = mock().mockResolvedValue(true);
    await app.selectInPane('aui-1');
    debugHost.firePause();
    expect(debugHost.selectComponentByKey.mock.calls).toEqual([['aui-1'], ['aui-1', { paused: true }]]);
    expect(debugHost.revealHostElement).not.toHaveBeenCalled();
    expect(readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8')).toContain('select-component.bind="selectInPane"');
  });

  it('Paused outside a component: a pause read asks for the paused this and, without it, notes the last selection', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.firePause();
    expect(debugHost.selectComponentByKey.mock.calls.at(-1)).toEqual(['aui-4', { paused: true }]);
    app.onElementPicked({ customElementInfo: { name: 'user-card', key: 'aui-4', instanceId: 'aui-4' }, customAttributesInfo: [] });
    expect([app.noteText, app.noteTitle]).toEqual(['Last selected', 'The component last selected in the Aurelia panel or the Elements pane. Read only: edit values there.']);
  });

  it('Called by: paused in a value converter, names the calling component with the converter, expression and target', async () => {
    const announce = spyOn(app.announcer, 'announce');
    const converter = { name: 'dateFormat', componentId: 'aui-7', componentName: 'user-card', expression: 'born | dateFormat', target: 'text', mode: 'toView' as const, count: 2 };
    app.onElementPicked({ paused: true, converter, customElementInfo: { name: 'user-card', key: 'aui-7', instanceId: 'aui-7' }, customAttributesInfo: [] });
    expect([app.noteText, app.noteTitle]).toEqual(['Called by user-card', 'The page is paused in the value converter dateFormat, called by born | dateFormat on text of user-card. Read only: edit values in the Aurelia panel or the Elements pane.']);
    expect(announce).toHaveBeenCalledWith('Called by user-card');
    const { target: _target, ...v1 } = converter;
    app.onElementPicked({ paused: true, converter: v1, customElementInfo: { name: 'user-card', key: 'aui-7', instanceId: 'aui-7' }, customAttributesInfo: [] });
    expect(app.noteTitle).toBe('The page is paused in the value converter dateFormat, called by born | dateFormat of user-card. Read only: edit values in the Aurelia panel or the Elements pane.');
  });

  it('Paused in: names the paused component, announces it, and keeps the last selection for the next read', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    const announce = spyOn(app.announcer, 'announce');
    app.onElementPicked({ paused: true, customElementInfo: { name: 'app', key: 'aui-1', instanceId: 'aui-1' }, customAttributesInfo: [] });
    expect([app.noteText, app.noteTitle]).toEqual(['Paused in app', 'The page is paused in a method of app. Read only: edit values in the Aurelia panel or the Elements pane.']);
    expect(announce).toHaveBeenCalledWith('Paused in app');
    app.onElementPicked({ paused: true, customElementInfo: { name: 'app', key: 'aui-1', instanceId: 'aui-1' }, customAttributesInfo: [] });
    expect(announce).toHaveBeenCalledTimes(1);
    app.refresh();
    expect(debugHost.selectComponentByKey.mock.calls.at(-1)).toEqual(['aui-4', { paused: true }]);
    app.onElementPicked({ customElementInfo: { name: 'user-card', key: 'aui-4', instanceId: 'aui-4' }, customAttributesInfo: [] });
    expect(app.noteText).toBe('Last selected');
    expect(announce).toHaveBeenLastCalledWith('Last selected');
  });

  it('announces a linked component that is gone', async () => {
    debugHost.selectComponentByKey = mock().mockResolvedValue(false);
    const announce = spyOn(app.announcer, 'announce');
    await app.selectInPane('aui-9');
    expect(announce).toHaveBeenCalledWith('This component is no longer on the page.');
  });

  it('forgets its component when the page navigates or reloads', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-3', frameUrl: null };
    app.attaching();
    await flush();
    app.selectedElement = { name: 'user-card', key: 'aui-3' };
    debugHost.selectComponentByKey.mockClear();
    app.onInspectedPageNavigated();
    debugHost.firePause();
    app.refresh();
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    expect(app.selectedElement).toBeNull();
    expect(app.showEmpty).toBe(true);
  });

  it('skips pauses while hidden and reads once when shown again', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.selectComponentByKey.mockClear();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    debugHost.firePause();
    debugHost.firePause();
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
  });

  it('reads the paused component once on the first show, for a pause that came before the pane existed', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.selectComponentByKey.mockClear();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    expect(debugHost.selectComponentByKey.mock.calls).toEqual([['aui-4', { paused: true }]]);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
  });

  it('stops listening for pauses when detached', () => {
    app.attaching();
    const stop = debugHost.onSourcesSelectionChanged.mock.results[0].value;
    app.detaching();
    expect(stop).toHaveBeenCalled();
  });

  it('shows the inspector without edit controls, with the note under the header', () => {
    const html = readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8');
    expect(html).toContain('editable.bind="false"');
    expect(html).not.toContain('readonly.bind');
    expect(html).not.toContain('Read only<');
    expect(html).not.toContain('toolbar-version');
    expect(html).not.toContain('inspector-note');
    expect(html).toContain('surface="sources"');
    expect(html).not.toContain('<settings-page');
  });

  it('binds the Updates section to the shared Track updates state, and Turn on sets it on', async () => {
    const html = readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8');
    expect(html).toContain('update-highlight.bind="updateHighlight"');
    expect(html).toContain('turn-on-updates.bind="() => turnOnUpdateHighlight()"');
    expect(html).toContain('turn-off-updates.bind="() => turnOffUpdateHighlight()"');
    (debugHost as any).enableUpdateHighlight = mock().mockResolvedValue({ enabled: true, status: 'ok' });
    app.turnOnUpdateHighlight();
    await flush();
    expect(app.updateHighlight).toBe(true);
    expect(localStorage.getItem('au-devtools.updateHighlight')).toBe('true');
    expect((debugHost as any).enableUpdateHighlight).toHaveBeenCalledWith(true, false);
  });
});

describe('Sources pane toolbar', () => {
  const toolbarHtml = readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8').match(/<div class="toolbar"[\s\S]*?<\/div>/)![0];

  async function renderToolbar(selectedElement: unknown, noteText = 'Last selected') {
    const refresh = mock();
    const deps = [await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html')];
    const fixture = createFixture(toolbarHtml, class { selectedElement = selectedElement; versionLabel = 'v2'; refresh = refresh; noteText = noteText; noteTitle = 'The page is paused in a method of app.'; }, [...deps, Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    await tasksSettled();
    return { root: fixture.appHost as HTMLElement, refresh, stop: () => fixture.stop(true) };
  }

  it('Refresh button: the first button is Refresh values with its word, then only the note', async () => {
    const { root, refresh, stop } = await renderToolbar({ name: 'user-list' });
    const button = root.querySelector('.toolbar button') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Refresh values');
    expect(button.getAttribute('title')).toBe('Read values again from the page');
    expect(button.textContent?.trim()).toBe('Refresh');
    expect(button.disabled).toBe(false);
    const order = Array.from(root.querySelectorAll('.toolbar .refresh-btn, .toolbar .toolbar-note')).map(el => el.className);
    expect(order).toEqual(['text-btn refresh-btn', 'toolbar-note']);
    expect(Array.from(root.querySelectorAll('.toolbar-note')).map((el) => el.textContent?.trim())).toEqual(['Last selected']);
    expect(root.querySelector('.toolbar-version')).toBeNull();
    button.click();
    expect(refresh).toHaveBeenCalledTimes(1);
    await stop();
  });

  it('Paused in: the note names the component, with its title', async () => {
    const { root, stop } = await renderToolbar({ name: 'app' }, 'Paused in app');
    const note = root.querySelector('.toolbar-note')!;
    expect([note.textContent?.trim(), note.getAttribute('title')]).toEqual(['Paused in app', 'The page is paused in a method of app.']);
    await stop();
  });

  it('No selection: the Refresh values button is disabled and no paused note shows', async () => {
    const { root, stop } = await renderToolbar(null);
    expect(Array.from(root.querySelectorAll('.toolbar-note')).length).toBe(0);
    expect((root.querySelector('[aria-label="Refresh values"]') as HTMLButtonElement).disabled).toBe(true);
    await stop();
  });
});
